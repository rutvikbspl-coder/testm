import { Request, Response, Router } from 'express';
import { Server as SocketIOServer } from 'socket.io';
import { AppError, requireAuth } from '../middleware/auth';
import { ApartmentModel } from '../models/Apartment';
import { BookingModel } from '../models/Booking';
import { HostProfileModel } from '../models/HostProfile';
import { UserModel } from '../models/User';
import { resolveStayChatPhase, validateServerChatMessage } from '../services/chatPrivacy';
import {
  ConversationModel,
  DeviceTokenModel,
  MessageModel,
  NotificationModel,
} from '../models/Social';
import {
  createCloudinaryUploadSignature,
  getLocalUploadedMedia,
  sendExpoPushToUser,
  uploadImageAsset,
} from '../services/mediaPushService';

export function createSocialRouter(getIO: () => SocketIOServer | null) {
  const router = Router();

  // Public read route for uploaded test media files (matches Cloudinary public CDN image behavior)
  router.get('/media/files/:id', (req, res) => {
    const file = getLocalUploadedMedia(String(req.params.id || ''));
    if (!file) {
      throw new AppError(404, 'MEDIA_NOT_FOUND', 'Uploaded image not found');
    }
    res.setHeader('Content-Type', file.mimeType);
    res.setHeader('Cache-Control', 'public, max-age=86400');
    res.send(file.buffer);
  });

  router.use(requireAuth);

  router.get('/conversations', async (req, res) => {
    const uid = req.auth!.userId;
    const list = await ConversationModel.find({
      $or: [{ guestUserId: uid }, { hostUserId: uid }],
    })
      .populate('apartmentId', 'title city galleryImages hostProfileId')
      .populate('guestUserId', 'name')
      .populate('hostUserId', 'name')
      .sort({ lastMessageAt: -1 })
      .lean();

    const convIds = list.map((c) => c._id);
    const msgs =
      convIds.length > 0
        ? await MessageModel.find({ conversationId: { $in: convIds } })
            .sort({ createdAt: 1 })
            .lean()
        : [];
    const byConv = new Map<string, typeof msgs>();
    for (const m of msgs) {
      const k = String(m.conversationId);
      const arr = byConv.get(k) || [];
      arr.push(m);
      byConv.set(k, arr);
    }

    const enriched = list.map((c) => {
      const aptObj = c.apartmentId as unknown as { hostProfileId?: unknown } | null;
      return {
        ...c,
        hostProfileId: aptObj?.hostProfileId ? String(aptObj.hostProfileId) : undefined,
        messages: byConv.get(String(c._id)) || [],
      };
    });
    res.json({ items: enriched });
  });

  router.post('/conversations', async (req, res) => {
    const apartmentId = String(req.body?.apartmentId || '');
    const bookingReference = req.body?.bookingReference
      ? String(req.body.bookingReference)
      : undefined;
    const bookingId = req.body?.bookingId ? String(req.body.bookingId) : undefined;
    const explicitGuestId = req.body?.guestUserId ? String(req.body.guestUserId) : undefined;
    const apartment = await ApartmentModel.findById(apartmentId);
    if (!apartment) throw new AppError(404, 'NOT_FOUND', 'Apartment not found');

    let targetGuestUserId = req.auth!.userId;
    if (String(apartment.hostUserId) === req.auth!.userId) {
      if (explicitGuestId) {
        targetGuestUserId = explicitGuestId;
      } else if (bookingId || bookingReference) {
        const bkg = bookingId
          ? await BookingModel.findById(bookingId).select('guestUserId').lean()
          : await BookingModel.findOne({ reference: bookingReference }).select('guestUserId').lean();
        if (bkg?.guestUserId) {
          targetGuestUserId = String(bkg.guestUserId);
        }
      }
    }

    const conv = await ConversationModel.findOneAndUpdate(
      {
        apartmentId: apartment._id,
        guestUserId: targetGuestUserId,
        hostUserId: apartment.hostUserId,
      },
      {
        $setOnInsert: {
          apartmentId: apartment._id,
          guestUserId: targetGuestUserId,
          hostUserId: apartment.hostUserId,
        },
        ...(bookingReference ? { $set: { bookingReference } } : {}),
      },
      { upsert: true, new: true }
    )
      .populate('apartmentId', 'title city galleryImages hostProfileId')
      .populate('guestUserId', 'name')
      .populate('hostUserId', 'name')
      .lean();

    const messages = await MessageModel.find({ conversationId: conv._id })
      .sort({ createdAt: 1 })
      .lean();
    const hostProf = await HostProfileModel.findOne({ userId: apartment.hostUserId })
      .select('_id')
      .lean();
    res.status(201).json({
      conversation: {
        ...conv,
        hostProfileId: hostProf?._id ? String(hostProf._id) : String(apartment.hostProfileId),
        messages,
      },
    });
  });

  router.get('/conversations/:id/messages', async (req, res) => {
    const conv = await ConversationModel.findById(req.params.id)
      .populate('apartmentId', 'title city galleryImages hostProfileId')
      .populate('guestUserId', 'name')
      .populate('hostUserId', 'name');
    if (!conv) throw new AppError(404, 'NOT_FOUND', 'Conversation not found');
    const uid = req.auth!.userId;
    const guestIdStr = String(
      (conv.guestUserId as unknown as { _id?: unknown })?._id || conv.guestUserId
    );
    const hostIdStr = String(
      (conv.hostUserId as unknown as { _id?: unknown })?._id || conv.hostUserId
    );
    if (guestIdStr !== uid && hostIdStr !== uid) {
      throw new AppError(403, 'FORBIDDEN', 'Not a participant in this conversation');
    }

    const messages = await MessageModel.find({ conversationId: conv._id })
      .sort({ createdAt: 1 })
      .limit(100)
      .lean();

    if (guestIdStr === uid) conv.unreadForGuest = 0;
    else conv.unreadForHost = 0;
    await conv.save();
    await MessageModel.updateMany(
      { conversationId: conv._id, senderUserId: { $ne: uid }, read: false },
      { $set: { read: true } }
    );

    const aptIdRaw =
      (conv.apartmentId as unknown as { _id?: unknown; hostProfileId?: unknown })?._id ||
      conv.apartmentId;
    const aptHostProfId = (conv.apartmentId as unknown as { hostProfileId?: unknown })
      ?.hostProfileId;

    const latestBooking = await BookingModel.findOne({
      apartmentId: aptIdRaw,
      guestUserId: guestIdStr,
    })
      .sort({ createdAt: -1 })
      .lean();
    const phase = resolveStayChatPhase(latestBooking?.status);
    let counterpartyPhone: string | undefined;
    if (phase === 'checked_in') {
      const otherUserId = guestIdStr === uid ? hostIdStr : guestIdStr;
      const otherUser = await UserModel.findById(otherUserId).select('phone').lean();
      counterpartyPhone = otherUser?.phone || undefined;
    }

    const convObj = conv.toObject();
    res.json({
      conversation: {
        ...convObj,
        hostProfileId: aptHostProfId ? String(aptHostProfId) : undefined,
      },
      messages,
      privacy: {
        phase,
        canViewPhone: phase === 'checked_in',
        counterpartyPhone,
      },
    });
  });

  const markReadHandler = async (req: Request, res: Response) => {
    const conv = await ConversationModel.findById(req.params.id);
    if (!conv) throw new AppError(404, 'NOT_FOUND', 'Conversation not found');
    const uid = req.auth!.userId;
    if (String(conv.guestUserId) !== uid && String(conv.hostUserId) !== uid) {
      throw new AppError(403, 'FORBIDDEN', 'Not a participant in this conversation');
    }
    if (String(conv.guestUserId) === uid) conv.unreadForGuest = 0;
    else conv.unreadForHost = 0;
    await conv.save();
    await MessageModel.updateMany(
      { conversationId: conv._id, senderUserId: { $ne: uid }, read: false },
      { $set: { read: true } }
    );
    res.json({ ok: true, conversation: conv });
  };
  router.post('/conversations/:id/read', markReadHandler);
  router.patch('/conversations/:id/read', markReadHandler);

  router.post('/conversations/:id/messages', async (req, res) => {
    const conv = await ConversationModel.findById(req.params.id);
    if (!conv) throw new AppError(404, 'NOT_FOUND', 'Conversation not found');
    const uid = req.auth!.userId;
    const isGuest = String(conv.guestUserId) === uid;
    const isHost = String(conv.hostUserId) === uid;
    if (!isGuest && !isHost) {
      throw new AppError(403, 'FORBIDDEN', 'Not a participant in this conversation');
    }

    const text = String(req.body?.text || '').trim();
    const attachmentUrl = req.body?.attachmentUrl ? String(req.body.attachmentUrl) : undefined;
    if (!text && !attachmentUrl) {
      throw new AppError(400, 'VALIDATION_ERROR', 'Message text or attachment required');
    }

    const latestBooking = await BookingModel.findOne({
      apartmentId: conv.apartmentId,
      guestUserId: conv.guestUserId,
    })
      .sort({ createdAt: -1 })
      .lean();
    const check = validateServerChatMessage(text, attachmentUrl, latestBooking?.status);
    if (!check.allowed) {
      throw new AppError(400, 'CHAT_PRIVACY_RESTRICTION', check.reason || 'Restricted chat content');
    }

    const senderRole = isHost ? 'host' : 'guest';
    const message = await MessageModel.create({
      conversationId: conv._id,
      senderUserId: uid,
      senderRole,
      text: text || 'Attachment',
      attachmentUrl,
    });

    conv.lastMessageAt = new Date();
    if (senderRole === 'guest') conv.unreadForHost += 1;
    else conv.unreadForGuest += 1;
    await conv.save();

    const recipientUserId = senderRole === 'guest' ? conv.hostUserId : conv.guestUserId;
    const recipientRole = senderRole === 'guest' ? 'host' : 'guest';
    const notif = await NotificationModel.create({
      userId: recipientUserId,
      recipientRole,
      category: 'message',
      title: 'New Bistro & Bed Message',
      body: text.slice(0, 120) || 'Sent an attachment',
      deepLink: `/(${recipientRole})/chat/${conv._id}`,
    });

    void sendExpoPushToUser({
      userId: String(recipientUserId),
      title: 'New Bistro & Bed Message',
      body: text.slice(0, 120) || 'Sent an attachment',
      deepLink: `/(${recipientRole})/chat/${conv._id}`,
      channelId: 'messages',
    }).catch(() => undefined);

    const io = getIO();
    io?.to(`conv:${conv._id}`).emit('chat:message', message);
    io?.to(`user:${recipientUserId}`).emit('chat:message', message);
    io?.to(`user:${recipientUserId}`).emit('notification:new', notif);

    res.status(201).json({ message });
  });

  router.post('/apartments/:id/track-interest', async (req, res) => {
    const apartment = await ApartmentModel.findById(req.params.id).lean();
    if (!apartment) throw new AppError(404, 'NOT_FOUND', 'Apartment not found');

    const uid = req.auth!.userId;
    if (String(apartment.hostUserId) === uid) {
      return res.json({ notified: false, reason: 'self_view' });
    }

    const action = req.body?.action === 'search' ? 'search' : 'view';
    const searchQuery = String(req.body?.query || '').trim().slice(0, 60);
    const guest = await UserModel.findById(uid).select('name city').lean();
    const guestName = guest?.name || 'A guest';
    const guestCity = guest?.city ? ` (${guest.city})` : '';

    const title =
      action === 'search' && searchQuery
        ? `Guest Searched "${searchQuery}" • ${apartment.title}`
        : `Guest Viewing Your Stay • ${apartment.title}`;
    const body =
      action === 'search' && searchQuery
        ? `${guestName}${guestCity} searched "${searchQuery}" and saw your property ${apartment.title} in ${apartment.city}.`
        : `${guestName}${guestCity} just opened your property ${apartment.title} (${apartment.city}).`;

    const notif = await NotificationModel.create({
      userId: apartment.hostUserId,
      recipientRole: 'host',
      category: 'booking',
      title,
      body,
      deepLink: '/(host)/(tabs)/listings',
    });

    void sendExpoPushToUser({
      userId: String(apartment.hostUserId),
      title,
      body,
      deepLink: '/(host)/(tabs)/listings',
      channelId: 'bookings',
    }).catch(() => undefined);

    const io = getIO();
    io?.to(`user:${apartment.hostUserId}`).emit('owner:notification', notif);
    io?.to(`user:${apartment.hostUserId}`).emit('notification:new', notif);

    res.status(201).json({ notified: true, notification: notif });
  });

  router.get('/notifications', async (req, res) => {
    const items = await NotificationModel.find({ userId: req.auth!.userId })
      .sort({ createdAt: -1 })
      .limit(50)
      .lean();
    res.json({ items });
  });

  router.patch('/notifications/read-all', async (req, res) => {
    await NotificationModel.updateMany(
      { userId: req.auth!.userId, read: false },
      { $set: { read: true } }
    );
    res.json({ ok: true });
  });

  router.patch('/notifications/:id/read', async (req, res) => {
    const updated = await NotificationModel.findOneAndUpdate(
      { _id: req.params.id, userId: req.auth!.userId },
      { $set: { read: true } },
      { new: true }
    );
    if (!updated) throw new AppError(404, 'NOT_FOUND', 'Notification not found');
    res.json({ notification: updated });
  });

  router.delete('/notifications/:id', async (req, res) => {
    const deleted = await NotificationModel.findOneAndDelete({
      _id: req.params.id,
      userId: req.auth!.userId,
    });
    if (!deleted) throw new AppError(404, 'NOT_FOUND', 'Notification not found');
    res.json({ ok: true, deletedId: String(deleted._id) });
  });

  router.delete('/notifications', async (req, res) => {
    const role = req.query.role;
    const filter: Record<string, unknown> = { userId: req.auth!.userId };
    if (role === 'guest' || role === 'host') {
      filter.recipientRole = role;
    }
    const result = await NotificationModel.deleteMany(filter);
    res.json({ ok: true, deletedCount: result.deletedCount || 0 });
  });

  router.post('/devices/push-token', async (req, res) => {
    const expoPushToken = String(req.body?.expoPushToken || '');
    const platform = (req.body?.platform || 'android') as 'ios' | 'android' | 'web';
    if (!expoPushToken) throw new AppError(400, 'VALIDATION_ERROR', 'expoPushToken required');

    const record = await DeviceTokenModel.findOneAndUpdate(
      { expoPushToken },
      { $set: { userId: req.auth!.userId, platform } },
      { upsert: true, new: true }
    );
    res.status(201).json({ deviceToken: record });
  });

  router.delete('/devices/push-token', async (req, res) => {
    const expoPushToken = String(req.body?.expoPushToken || req.query.expoPushToken || '');
    if (expoPushToken) {
      await DeviceTokenModel.deleteOne({ userId: req.auth!.userId, expoPushToken });
    } else {
      await DeviceTokenModel.deleteMany({ userId: req.auth!.userId });
    }
    res.json({ ok: true });
  });

  router.post('/media/upload-signature', async (req, res) => {
    const folder = String(req.body?.folder || 'roamverly/properties');
    const signed = createCloudinaryUploadSignature(folder);
    res.json(signed);
  });

  router.post('/media/upload', async (req, res) => {
    const dataUri = String(req.body?.dataUri || '').trim();
    const folder = String(req.body?.folder || 'roamverly/uploads');
    const fileName = String(req.body?.fileName || `upload_${Date.now()}.jpg`);
    if (!dataUri) {
      throw new AppError(400, 'VALIDATION_ERROR', 'dataUri image payload is required');
    }
    const protocol = req.headers['x-forwarded-proto'] || req.protocol || 'http';
    const host = req.get('host') || 'localhost:4000';
    const publicBaseUrl = `${protocol}://${host}`;
    const uploaded = await uploadImageAsset({ dataUri, folder, fileName, publicBaseUrl });
    res.status(201).json(uploaded);
  });

  return router;
}

