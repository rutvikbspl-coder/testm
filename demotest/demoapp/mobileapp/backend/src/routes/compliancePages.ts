import crypto from 'crypto';
import express, { Router } from 'express';
import { env } from '../config/env';
import { OtpChallengeModel, UserModel } from '../models/User';
import {
  buildBrandedEmailHtml,
  buildBrandedTextSummary,
  EMAIL_HERO_IMAGES,
  sendEmailViaBrevo,
} from '../services/emailService';
import { performAccountDeletion } from './authRoutes';

function escapeHtml(raw: string): string {
  return raw
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function hashToken(val: string): string {
  return crypto.createHash('sha256').update(val).digest('hex');
}

function wrapPage(title: string, bodyHtml: string): string {
  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${escapeHtml(title)} • Bistro &amp; Bed</title>
  <style>
    body { margin: 0; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; background: #FAF7F5; color: #0B0D11; line-height: 1.6; }
    .header { background: #0B0D11; color: #fff; padding: 20px 24px; border-bottom: 3px solid #E91E5A; }
    .header h1 { margin: 0; font-size: 20px; }
    .header p { margin: 4px 0 0; color: #CBD5E1; font-size: 13px; }
    .wrap { max-width: 760px; margin: 24px auto; padding: 0 16px 40px; }
    .card { background: #fff; border: 1px solid #E5E7EB; border-radius: 14px; padding: 22px; margin-bottom: 16px; }
    h2 { margin-top: 0; font-size: 18px; color: #0B0D11; }
    h3 { font-size: 15px; margin-bottom: 6px; color: #0B0D11; }
    .badge { display: inline-block; padding: 3px 10px; border-radius: 999px; background: #FDE7EE; color: #B81345; font-size: 12px; font-weight: 700; }
    label { display: block; font-size: 13px; font-weight: 700; margin: 12px 0 6px; }
    input { width: 100%; box-sizing: border-box; padding: 10px 12px; border: 1px solid #D1D5DB; border-radius: 10px; font-size: 14px; }
    button { margin-top: 14px; padding: 11px 18px; border-radius: 10px; border: none; background: #E91E5A; color: #fff; font-weight: 700; font-size: 14px; cursor: pointer; }
    button.dark { background: #0B0D11; }
    .alert { padding: 12px 14px; border-radius: 10px; margin-bottom: 14px; font-size: 14px; }
    .alert.ok { background: #DCFCE7; color: #166534; }
    .alert.err { background: #FEE2E2; color: #991B1B; }
    .nav { display: flex; gap: 16px; margin-top: 10px; font-size: 13px; }
    .nav a { color: #F9A8C2; text-decoration: none; font-weight: 600; }
  </style>
</head>
<body>
  <div class="header">
    <h1>Bistro &amp; Bed — ${escapeHtml(title)}</h1>
    <p>Boutique Serviced Stays &amp; Direct Owner Hospitality</p>
    <div class="nav">
      <a href="/privacy-policy">Privacy Policy</a>
      <a href="/terms">Terms of Service</a>
      <a href="/account-deletion">Account Deletion</a>
    </div>
  </div>
  <div class="wrap">${bodyHtml}</div>
</body>
</html>`;
}

export const complianceRouter = Router();
complianceRouter.use(express.urlencoded({ extended: false }));

complianceRouter.get('/privacy-policy', (_req, res) => {
  res.type('html').send(
    wrapPage(
      'Privacy Policy',
      `
      <div class="card">
        <span class="badge">Effective December 2026</span>
        <h2>1. Data We Collect</h2>
        <p>Bistro &amp; Bed collects only the information needed to operate stay discovery, bookings, verified owner payouts, live guest-owner chat, and notifications:</p>
        <ul>
          <li><strong>Account &amp; Profile:</strong> Name, email address, phone number, city, and optional profile photo.</li>
          <li><strong>Identity Verification (KYC):</strong> Masked government ID numbers and optional document uploads via Cloudinary when you book or onboard as an Owner.</li>
          <li><strong>Location Data:</strong> Approximate/device coordinates when you tap <em>Near Me</em> or <em>My GPS</em> to measure distance to listed properties.</li>
          <li><strong>Payments:</strong> Order &amp; payment verification IDs processed via Razorpay (we never store raw card numbers).</li>
          <li><strong>Device Push Tokens:</strong> Expo Push Tokens used solely to deliver booking alerts and chat messages when opted in.</li>
        </ul>
      </div>
      <div class="card">
        <h2>2. Data Usage, Retention &amp; Deletion</h2>
        <p>We never sell personal data. You can delete your account anytime inside the app under <strong>Profile &rarr; Delete Account</strong> (or <strong>Owner Settings &rarr; Delete Account</strong>) or publicly at <a href="/account-deletion">/account-deletion</a>.</p>
        <p>Upon deletion, your profile PII (name, email, phone, city, avatar, KYC documents), active sessions, push tokens, wishlists, and notifications are permanently removed/anonymized and owner listings are paused. Statutory booking/financial ledger records required for tax and dispute resolution are retained in anonymized form.</p>
        <h3>Contact Support</h3>
        <p>Email: <strong>support@bistroandbed.example</strong></p>
      </div>`
    )
  );
});

complianceRouter.get('/terms', (_req, res) => {
  res.type('html').send(
    wrapPage(
      'Terms of Service',
      `
      <div class="card">
        <h2>Bistro &amp; Bed Terms of Service</h2>
        <p>By creating an account or booking a stay on Bistro &amp; Bed, you agree to provide accurate guest/owner identity details, respect house rules, and adhere to our in-app chat safety policies (no sharing external phone numbers, emails, or off-platform payment links prior to check-in).</p>
        <p>Payments are held in platform escrow and settled to verified Property Owners following checkout per the listing's cancellation policy.</p>
      </div>`
    )
  );
});

complianceRouter.get('/account-deletion', (_req, res) => {
  res.type('html').send(
    wrapPage(
      'Account Deletion',
      `
      <div class="card">
        <span class="badge">Google Play Data Safety &amp; Account Deletion</span>
        <h2>Request Permanent Account Deletion</h2>
        <p>Enter the email address registered with your Bistro &amp; Bed account to receive a 6-digit verification code and permanently delete your personal data.</p>
        <form method="post" action="/account-deletion/request">
          <label for="email">Registered Email Address</label>
          <input id="email" name="email" type="email" required placeholder="you@example.com" />
          <button type="submit" class="dark">Send Deletion Verification Code</button>
        </form>
      </div>
      <div class="card">
        <h3>What Gets Deleted vs Retained</h3>
        <ul>
          <li><strong>Deleted / Anonymized Immediately:</strong> Account name, email, phone, city, profile photo, KYC documents, active JWT sessions, push notification tokens, wishlists, and notifications.</li>
          <li><strong>Retained for Compliance:</strong> Anonymized payment &amp; GST ledger entries required by financial regulations.</li>
        </ul>
      </div>`
    )
  );
});

complianceRouter.post('/account-deletion/request', async (req, res) => {
  const email = String(req.body?.email || '').toLowerCase().trim();
  if (!email) {
    res.type('html').send(wrapPage('Account Deletion', '<div class="alert err">Please provide a valid email address.</div>'));
    return;
  }
  const user = await UserModel.findOne({ email, status: 'active' }).select('_id').lean();
  if (!user) {
    res.type('html').send(
      wrapPage(
        'Account Deletion',
        `<div class="alert err">No active account found for <strong>${escapeHtml(email)}</strong>.</div><a href="/account-deletion">Try again</a>`
      )
    );
    return;
  }
  const code =
    env.nodeEnv === 'production'
      ? String(Math.floor(100000 + Math.random() * 899999))
      : '123456';
  await OtpChallengeModel.create({
    email,
    codeHash: hashToken(code),
    expiresAt: new Date(Date.now() + 10 * 60 * 1000),
  });
  const delTemplate = {
    badgeLabel: 'Account Security',
    title: 'Confirm Account Deletion',
    body: 'Enter the 6-digit verification code below on the Bistro & Bed deletion portal to erase your account and profile records.',
    heroImageUrl: EMAIL_HERO_IMAGES.otp,
    otpCode: code,
    facts: [{ label: 'Account Email', value: email }, { label: 'Code Expiry', value: '10 Minutes' }],
  };
  await sendEmailViaBrevo({
    toEmail: email,
    subject: 'Confirm Bistro & Bed Account Deletion',
    htmlContent: buildBrandedEmailHtml(delTemplate),
    textContent: buildBrandedTextSummary(delTemplate),
  });

  res.type('html').send(
    wrapPage(
      'Confirm Account Deletion',
      `<div class="card">
        <div class="alert ok">Verification code sent to <strong>${escapeHtml(email)}</strong>.${
          env.nodeEnv !== 'production' ? ` (Test code: <strong>${code}</strong>)` : ''
        }</div>
        <form method="post" action="/account-deletion/confirm">
          <input type="hidden" name="email" value="${escapeHtml(email)}" />
          <label for="code">6-Digit Verification Code</label>
          <input id="code" name="code" type="text" maxlength="6" required placeholder="123456" />
          <button type="submit">Permanently Delete My Account &amp; Data</button>
        </form>
      </div>`
    )
  );
});

complianceRouter.post('/account-deletion/confirm', async (req, res) => {
  const email = String(req.body?.email || '').toLowerCase().trim();
  const code = String(req.body?.code || '').trim();
  const challenge = await OtpChallengeModel.findOne({
    email,
    consumedAt: { $exists: false },
  }).sort({ createdAt: -1 });
  const user = await UserModel.findOne({ email, status: 'active' });

  if (!challenge || challenge.expiresAt.getTime() <= Date.now() || challenge.codeHash !== hashToken(code) || !user) {
    res.type('html').send(
      wrapPage(
        'Account Deletion',
        '<div class="alert err">Invalid or expired verification code. Please restart from <a href="/account-deletion">/account-deletion</a>.</div>'
      )
    );
    return;
  }

  challenge.consumedAt = new Date();
  await challenge.save();
  await performAccountDeletion(String(user._id), user.roles.join(','));

  res.type('html').send(
    wrapPage(
      'Account Deleted',
      `<div class="card"><div class="alert ok">Your Bistro &amp; Bed account and personal data have been permanently deleted/anonymized.</div></div>`
    )
  );
});
