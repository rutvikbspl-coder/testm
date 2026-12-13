import { Router } from 'express';
import { z } from 'zod';
import { AppError, requireAuth } from '../middleware/auth';
import { NotificationModel, SupportTicketModel } from '../models/Social';
import { AuditLogModel } from '../models/Booking';
import { sendActivityEmailToUser } from '../services/emailService';

export const supportRouter = Router();

supportRouter.use(requireAuth);

supportRouter.get('/tickets', async (req, res) => {
  const roleFilter = req.query.role ? String(req.query.role) : undefined;
  const query: Record<string, unknown> = { userId: req.auth!.userId };
  if (roleFilter === 'guest' || roleFilter === 'host') {
    query.role = roleFilter;
  }

  const items = await SupportTicketModel.find(query).sort({ createdAt: -1 }).limit(50).lean();
  res.json({ items });
});

supportRouter.post('/tickets', async (req, res) => {
  const schema = z.object({
    role: z.enum(['guest', 'host']),
    category: z
      .enum(['payment_refund', 'booking_issue', 'payout_escrow', 'property_safety', 'account_general'])
      .default('account_general'),
    bookingReference: z.string().trim().max(40).optional(),
    subject: z.string().trim().min(4).max(140),
    message: z.string().trim().min(8).max(1500),
  });

  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    throw new AppError(
      400,
      'VALIDATION_ERROR',
      'Provide a clear subject (4+ chars) and message (8+ chars)'
    );
  }

  const reference = `SUP-${new Date().getUTCFullYear()}-${Math.floor(1000 + Math.random() * 8999)}`;
  const ticket = await SupportTicketModel.create({
    reference,
    userId: req.auth!.userId,
    role: parsed.data.role,
    category: parsed.data.category,
    bookingReference: parsed.data.bookingReference || undefined,
    subject: parsed.data.subject,
    message: parsed.data.message,
    status: 'open',
    supportReply:
      'Ticket logged with Bistro & Bed Care. Escrow, refund, and stay specialists respond within 2 hours.',
  });

  await NotificationModel.create({
    userId: req.auth!.userId,
    recipientRole: parsed.data.role,
    category: 'system',
    title: `Support Ticket Opened • ${reference}`,
    body: `${parsed.data.subject} — Our concierge team has received your request.`,
    deepLink: parsed.data.role === 'host' ? '/(host)/(tabs)/more' : '/(guest)/(tabs)/profile',
  });

  await AuditLogModel.create({
    actorUserId: req.auth!.userId,
    actorRole: parsed.data.role,
    action: 'SUPPORT_TICKET_CREATED',
    entityType: 'SupportTicket',
    entityId: String(ticket._id),
    metadata: {
      reference,
      category: parsed.data.category,
      bookingReference: parsed.data.bookingReference,
    },
  });

  void sendActivityEmailToUser({
    userId: req.auth!.userId,
    roleLabel: 'Support',
    title: `Support Ticket Opened • ${reference}`,
    body: `[${parsed.data.role.toUpperCase()} • ${parsed.data.category}] ${parsed.data.subject} — ${parsed.data.message}`,
    deepLink: parsed.data.role === 'host' ? '/(host)/(tabs)/more' : '/(guest)/(tabs)/profile',
  }).catch(() => undefined);

  res.status(201).json({ ticket });
});
