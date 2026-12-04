import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { MongoMemoryReplSet } from 'mongodb-memory-server';
import mongoose from 'mongoose';
import request from 'supertest';
import { createRoamverlyServer } from '../app';
import { env } from '../config/env';
import { ApartmentModel } from '../models/Apartment';
import { BookingModel } from '../models/Booking';
import { CommissionLedgerModel, SettlementJobModel } from '../models/Finance';
import { OtpChallengeModel, UserModel } from '../models/User';
import { seedDatabase } from '../scripts/seed';
import { runSettlementRecoveryPass } from '../services/settlementWorker';

let replset: MongoMemoryReplSet;
const { app } = createRoamverlyServer();

beforeAll(async () => {
  replset = await MongoMemoryReplSet.create({ replSet: { count: 1 } });
  const uri = replset.getUri();
  await mongoose.connect(uri);
  await seedDatabase();
});

afterAll(async () => {
  await mongoose.disconnect();
  if (replset) await replset.stop();
});

describe('Roamverly Option 1 MVP Acceptance Suite', () => {
  let guestToken = '';
  let hostToken = '';
  let adminToken = '';
  let singleUnitAptId = '';
  let cedarAptId = '';

  it('rejects expired OTP and issues JWT for valid OTP login', async () => {
    const email = 'otp.test@roamverly.example';
    const reqRes = await request(app).post('/api/v1/auth/otp/request').send({ email });
    expect(reqRes.status).toBe(200);

    // Expire the OTP challenge manually
    await OtpChallengeModel.updateMany({ email }, { $set: { expiresAt: new Date(Date.now() - 1000) } });
    const expiredRes = await request(app)
      .post('/api/v1/auth/otp/verify')
      .send({ email, code: '123456' });
    expect(expiredRes.status).toBe(400);
    expect(expiredRes.body.error.code).toBe('OTP_EXPIRED');

    // Request fresh OTP and verify
    await request(app).post('/api/v1/auth/otp/request').send({ email });
    const okRes = await request(app)
      .post('/api/v1/auth/otp/verify')
      .send({ email, code: '123456', name: 'Test Traveler' });
    expect(okRes.status).toBe(200);
    expect(okRes.body.accessToken).toBeTruthy();
    guestToken = okRes.body.accessToken;

    // Log in seeded host
    await request(app)
      .post('/api/v1/auth/otp/request')
      .send({ email: 'host.demo@roamverly.example' });
    const hostRes = await request(app)
      .post('/api/v1/auth/otp/verify')
      .send({ email: 'host.demo@roamverly.example', code: '123456' });
    expect(hostRes.status).toBe(200);
    hostToken = hostRes.body.accessToken;
  });

  it('enforces guest and host role isolation', async () => {
    // Guest cannot hit host dashboard
    const guestOnHost = await request(app)
      .get('/api/v1/host/dashboard')
      .set('Authorization', `Bearer ${guestToken}`);
    expect(guestOnHost.status).toBe(403);

    // Second host cannot edit first host apartment
    await request(app)
      .post('/api/v1/auth/otp/request')
      .send({ email: 'other.host@roamverly.example' });
    const otherLogin = await request(app)
      .post('/api/v1/auth/otp/verify')
      .send({ email: 'other.host@roamverly.example', code: '123456', name: 'Other Host' });
    const otherToken = otherLogin.body.accessToken;

    await request(app)
      .post('/api/v1/host/onboarding')
      .set('Authorization', `Bearer ${otherToken}`)
      .send({
        businessName: 'Other Suites',
        address: 'Pune',
        routeAccountId: 'acc_route_other',
        payoutBankLabel: 'SBI •••• 0011',
      });

    // Re-login to include 'host' role in JWT
    await request(app)
      .post('/api/v1/auth/otp/request')
      .send({ email: 'other.host@roamverly.example' });
    const otherHostAuth = await request(app)
      .post('/api/v1/auth/otp/verify')
      .send({ email: 'other.host@roamverly.example', code: '123456' });
    const otherHostToken = otherHostAuth.body.accessToken;

    const cedar = await ApartmentModel.findOne({ title: 'The Cedar Canopy Loft' });
    cedarAptId = String(cedar!._id);

    const crossEdit = await request(app)
      .patch(`/api/v1/host/apartments/${cedarAptId}`)
      .set('Authorization', `Bearer ${otherHostToken}`)
      .send({ title: 'Hijacked Title' });
    expect(crossEdit.status).toBe(403);

    // Create a single-unit ₹5,000/night published apartment for concurrency & settlement tests
    const createAptRes = await request(app)
      .post('/api/v1/host/apartments')
      .set('Authorization', `Bearer ${hostToken}`)
      .send({
        title: 'Concurrency Test Studio',
        city: 'Bengaluru',
        neighborhood: 'HSR Layout',
        address: '27th Main, HSR Layout, Bengaluru',
        nightlyRatePaise: 500000,
        cleaningFeePaise: 0,
        maxGuests: 2,
        instantBook: true,
        cancellationPolicy: 'Flexible',
        galleryImages: ['https://example.com/studio.jpg'],
        unitCodes: ['HSR • 101'],
      });
    expect(createAptRes.status).toBe(201);
    singleUnitAptId = createAptRes.body.apartment._id;

    const pubRes = await request(app)
      .patch(`/api/v1/host/apartments/${singleUnitAptId}/status`)
      .set('Authorization', `Bearer ${hostToken}`)
      .send({ status: 'published' });
    expect(pubRes.status).toBe(200);
  });

  it('prevents double booking on concurrent attempts and treats check-out as exclusive', async () => {
    const payload = {
      apartmentId: singleUnitAptId,
      checkInDate: '2026-12-20',
      checkOutDate: '2026-12-22', // 2 nights = ₹10,000
      adults: 2,
      children: 0,
    };

    const [res1, res2] = await Promise.all([
      request(app)
        .post('/api/v1/bookings')
        .set('Authorization', `Bearer ${guestToken}`)
        .send(payload),
      request(app)
        .post('/api/v1/bookings')
        .set('Authorization', `Bearer ${guestToken}`)
        .send(payload),
    ]);

    const statuses = [res1.status, res2.status].sort();
    expect(statuses).toEqual([201, 409]);

    // Check-out is exclusive: booking starting on 2026-12-22 must succeed
    const adjacentRes = await request(app)
      .post('/api/v1/bookings')
      .set('Authorization', `Bearer ${guestToken}`)
      .send({
        apartmentId: singleUnitAptId,
        checkInDate: '2026-12-22',
        checkOutDate: '2026-12-24',
        adults: 2,
        children: 0,
      });
    expect(adjacentRes.status).toBe(201);
  });

  it('handles payment failure, retry, duplicate Razorpay webhooks, and Flexible cancellation refund', async () => {
    const bkgRes = await request(app)
      .post('/api/v1/bookings')
      .set('Authorization', `Bearer ${guestToken}`)
      .send({
        apartmentId: singleUnitAptId,
        checkInDate: '2027-01-05',
        checkOutDate: '2027-01-07',
        adults: 1,
        children: 0,
      });
    expect(bkgRes.status).toBe(201);
    const bookingId = bkgRes.body.booking._id;

    // Attempt 1: fail
    const ord1 = await request(app)
      .post('/api/v1/payments/orders')
      .set('Authorization', `Bearer ${guestToken}`)
      .send({ bookingId, method: 'UPI' });
    expect(ord1.status).toBe(201);

    const failRes = await request(app)
      .post('/api/v1/payments/verify')
      .set('Authorization', `Bearer ${guestToken}`)
      .send({
        orderId: ord1.body.orderId,
        paymentId: 'pay_fail_01',
        signature: 'mock_sig_fail',
        outcome: 'failed',
      });
    expect(failRes.status).toBe(200);
    expect(failRes.body.booking.paymentStatus).toBe('failed');

    // Attempt 2: retry via webhook + test duplicate webhook idempotency
    const ord2 = await request(app)
      .post('/api/v1/payments/orders')
      .set('Authorization', `Bearer ${guestToken}`)
      .send({ bookingId, method: 'Card' });
    expect(ord2.status).toBe(201);

    const webhookBody = {
      eventId: 'evt_rzp_unique_1001',
      eventType: 'payment.captured',
      orderId: ord2.body.orderId,
      paymentId: 'pay_ok_02',
    };

    const wh1 = await request(app)
      .post('/api/v1/payments/webhooks/razorpay')
      .set('x-razorpay-signature', 'mock_webhook_sig')
      .send(webhookBody);
    expect(wh1.status).toBe(200);
    expect(wh1.body.duplicate).toBe(false);
    expect(wh1.body.booking.status).toBe('confirmed');

    const wh2 = await request(app)
      .post('/api/v1/payments/webhooks/razorpay')
      .set('x-razorpay-signature', 'mock_webhook_sig')
      .send(webhookBody);
    expect(wh2.status).toBe(200);
    expect(wh2.body.duplicate).toBe(true);

    const captureEntries = await CommissionLedgerModel.countDocuments({
      bookingId,
      entryType: 'capture',
    });
    expect(captureEntries).toBe(1);

    // Cancel under Flexible policy -> 100% refund
    const cancelRes = await request(app)
      .post(`/api/v1/bookings/${bookingId}/cancel`)
      .set('Authorization', `Bearer ${guestToken}`);
    expect(cancelRes.status).toBe(200);
    expect(cancelRes.body.booking.status).toBe('cancelled_by_guest');
    expect(cancelRes.body.booking.paymentStatus).toBe('refunded');
    expect(cancelRes.body.booking.refundAmountPaise).toBe(1000000);
  });

  it('enforces ₹1,000 commission, Checkout + 8h payout, dispute hold, and worker restart recovery', async () => {
    const bkgRes = await request(app)
      .post('/api/v1/bookings')
      .set('Authorization', `Bearer ${guestToken}`)
      .send({
        apartmentId: singleUnitAptId,
        checkInDate: '2027-02-10',
        checkOutDate: '2027-02-12', // 2 nights * ₹5,000 = ₹10,000 (1000000 paise)
        adults: 2,
        children: 0,
      });
    expect(bkgRes.status).toBe(201);
    const bkg = bkgRes.body.booking;
    expect(bkg.grossAmountPaise).toBe(1000000);
    expect(bkg.commissionPaise).toBe(100000); // ₹1,000
    expect(bkg.hostPayablePaise).toBe(900000); // ₹9,000

    const ord = await request(app)
      .post('/api/v1/payments/orders')
      .set('Authorization', `Bearer ${guestToken}`)
      .send({ bookingId: bkg._id, method: 'UPI' });
    const verifyRes = await request(app)
      .post('/api/v1/payments/verify')
      .set('Authorization', `Bearer ${guestToken}`)
      .send({
        orderId: ord.body.orderId,
        paymentId: 'pay_settle_01',
        signature: 'mock_sig_ok',
        outcome: 'captured',
      });
    expect(verifyRes.status).toBe(200);

    // Host verifies check-in & check-out
    const inRes = await request(app)
      .post(`/api/v1/host/bookings/${bkg._id}/check-in`)
      .set('Authorization', `Bearer ${hostToken}`);
    expect(inRes.status).toBe(200);

    const outRes = await request(app)
      .post(`/api/v1/host/bookings/${bkg._id}/check-out`)
      .set('Authorization', `Bearer ${hostToken}`);
    expect(outRes.status).toBe(200);
    const checkOutAt = new Date(outRes.body.booking.checkOutVerifiedAt);
    const eligibleAt = new Date(outRes.body.booking.settlementEligibleAt);
    expect(eligibleAt.getTime() - checkOutAt.getTime()).toBe(8 * 60 * 60 * 1000);

    // Before 8 hours (Checkout + 4h) -> must NOT settle
    const earlyPass = await runSettlementRecoveryPass(
      new Date(checkOutAt.getTime() + 4 * 60 * 60 * 1000)
    );
    expect(earlyPass.settledCount).toBe(0);

    // Blocking dispute holds settlement even after 8 hours
    await BookingModel.updateOne({ _id: bkg._id }, { $set: { hasBlockingDispute: true } });
    const disputePass = await runSettlementRecoveryPass(
      new Date(checkOutAt.getTime() + 8 * 60 * 60 * 1000 + 1000)
    );
    expect(disputePass.heldDisputeCount).toBe(1);
    expect(disputePass.settledCount).toBe(0);

    // Clear dispute and simulate worker crash leaving job stuck in 'processing'
    await BookingModel.updateOne({ _id: bkg._id }, { $set: { hasBlockingDispute: false } });
    await SettlementJobModel.updateOne(
      { bookingId: bkg._id },
      { $set: { status: 'processing' } }
    );

    // Startup recovery pass after worker restart completes settlement atomically
    const recoveryPass = await runSettlementRecoveryPass(
      new Date(checkOutAt.getTime() + 8 * 60 * 60 * 1000 + 2000)
    );
    expect(recoveryPass.settledCount).toBe(1);

    const settledBkg = await BookingModel.findById(bkg._id).lean();
    expect(settledBkg?.settlementStatus).toBe('settled');
    expect(settledBkg?.status).toBe('completed');
  });

  it('keeps Admin strictly read-only in Option 1', async () => {
    const adminLogin = await request(app).post('/api/v1/auth/admin/login').send({
      email: env.provisionedAdminEmail,
      password: env.provisionedAdminPassword,
    });
    expect(adminLogin.status).toBe(200);
    adminToken = adminLogin.body.accessToken;

    const overview = await request(app)
      .get('/api/v1/admin/payments/overview')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(overview.status).toBe(200);
    expect(overview.body.readOnlyOption1).toBe(true);
    expect(overview.body.overview.totalCollectionsPaise).toBeGreaterThan(0);

    const list = await request(app)
      .get('/api/v1/admin/payments')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(list.status).toBe(200);
    expect(list.body.items.length).toBeGreaterThan(0);

    // Non-admin cannot access admin overview
    const guestDenied = await request(app)
      .get('/api/v1/admin/payments/overview')
      .set('Authorization', `Bearer ${guestToken}`);
    expect(guestDenied.status).toBe(403);

    // Admin has no mutation endpoints in Option 1
    const mutateRes = await request(app)
      .post('/api/v1/admin/payments/release')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({});
    expect(mutateRes.status).toBe(404);
  });
});

