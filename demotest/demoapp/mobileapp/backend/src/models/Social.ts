import mongoose, { Schema, Document } from 'mongoose';

export interface IWishlist extends Document {
  userId: mongoose.Types.ObjectId;
  savedApartmentIds: mongoose.Types.ObjectId[];
  collections: Array<{
    name: string;
    apartmentIds: mongoose.Types.ObjectId[];
  }>;
}

const WishlistSchema = new Schema<IWishlist>(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, unique: true },
    savedApartmentIds: [{ type: Schema.Types.ObjectId, ref: 'Apartment' }],
    collections: [
      {
        name: { type: String, required: true },
        apartmentIds: [{ type: Schema.Types.ObjectId, ref: 'Apartment' }],
      },
    ],
  },
  { timestamps: true }
);

export const WishlistModel = mongoose.model<IWishlist>('Wishlist', WishlistSchema);

export interface IReview extends Document {
  apartmentId: mongoose.Types.ObjectId;
  bookingId: mongoose.Types.ObjectId;
  guestUserId: mongoose.Types.ObjectId;
  guestName: string;
  rating: number;
  categories?: {
    cleanliness: number;
    checkIn: number;
    communication: number;
    wifiAndAccuracy: number;
  };
  comment: string;
  photos?: string[];
  hostReply?: string;
  hostReplyUpdatedAt?: Date;
  reported: boolean;
  reportReason?: string;
  hiddenByAdmin?: boolean;
  adminNote?: string;
  createdAt: Date;
}

const ReviewSchema = new Schema<IReview>(
  {
    apartmentId: { type: Schema.Types.ObjectId, ref: 'Apartment', required: true, index: true },
    bookingId: { type: Schema.Types.ObjectId, ref: 'Booking', required: true, unique: true },
    guestUserId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    guestName: { type: String, required: true },
    rating: { type: Number, required: true, min: 1, max: 5 },
    categories: {
      cleanliness: { type: Number, min: 1, max: 5 },
      checkIn: { type: Number, min: 1, max: 5 },
      communication: { type: Number, min: 1, max: 5 },
      wifiAndAccuracy: { type: Number, min: 1, max: 5 },
    },
    comment: { type: String, required: true },
    photos: { type: [String], default: undefined },
    hostReply: { type: String },
    hostReplyUpdatedAt: { type: Date },
    reported: { type: Boolean, default: false },
    reportReason: { type: String },
    hiddenByAdmin: { type: Boolean, default: false },
    adminNote: { type: String },
  },
  { timestamps: true }
);

export const ReviewModel = mongoose.model<IReview>('Review', ReviewSchema);

export interface IConversation extends Document {
  apartmentId: mongoose.Types.ObjectId;
  bookingReference?: string;
  guestUserId: mongoose.Types.ObjectId;
  hostUserId: mongoose.Types.ObjectId;
  unreadForGuest: number;
  unreadForHost: number;
  lastMessageAt: Date;
}

const ConversationSchema = new Schema<IConversation>(
  {
    apartmentId: { type: Schema.Types.ObjectId, ref: 'Apartment', required: true },
    bookingReference: { type: String },
    guestUserId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    hostUserId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    unreadForGuest: { type: Number, default: 0 },
    unreadForHost: { type: Number, default: 0 },
    lastMessageAt: { type: Date, default: Date.now },
  },
  { timestamps: true }
);

ConversationSchema.index({ apartmentId: 1, guestUserId: 1, hostUserId: 1 }, { unique: true });

export const ConversationModel = mongoose.model<IConversation>(
  'Conversation',
  ConversationSchema
);

export interface IMessage extends Document {
  conversationId: mongoose.Types.ObjectId;
  senderUserId: mongoose.Types.ObjectId;
  senderRole: 'guest' | 'host';
  text: string;
  attachmentUrl?: string;
  read: boolean;
  createdAt: Date;
}

const MessageSchema = new Schema<IMessage>(
  {
    conversationId: {
      type: Schema.Types.ObjectId,
      ref: 'Conversation',
      required: true,
      index: true,
    },
    senderUserId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    senderRole: { type: String, enum: ['guest', 'host'], required: true },
    text: { type: String, required: true },
    attachmentUrl: { type: String },
    read: { type: Boolean, default: false },
  },
  { timestamps: true }
);

export const MessageModel = mongoose.model<IMessage>('Message', MessageSchema);

export interface INotification extends Document {
  userId: mongoose.Types.ObjectId;
  recipientRole: 'guest' | 'host';
  category: 'booking' | 'payment' | 'message' | 'payout' | 'offer' | 'system';
  title: string;
  body: string;
  deepLink: string;
  read: boolean;
  createdAt: Date;
}

const NotificationSchema = new Schema<INotification>(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    recipientRole: { type: String, enum: ['guest', 'host'], required: true },
    category: {
      type: String,
      enum: ['booking', 'payment', 'message', 'payout', 'offer', 'system'],
      required: true,
    },
    title: { type: String, required: true },
    body: { type: String, required: true },
    deepLink: { type: String, required: true },
    read: { type: Boolean, default: false },
  },
  { timestamps: true }
);

export const NotificationModel = mongoose.model<INotification>(
  'Notification',
  NotificationSchema
);

export interface IDeviceToken extends Document {
  userId: mongoose.Types.ObjectId;
  expoPushToken: string;
  platform: 'ios' | 'android' | 'web';
}

const DeviceTokenSchema = new Schema<IDeviceToken>(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    expoPushToken: { type: String, required: true, unique: true },
    platform: { type: String, enum: ['ios', 'android', 'web'], required: true },
  },
  { timestamps: true }
);

export const DeviceTokenModel = mongoose.model<IDeviceToken>(
  'DeviceToken',
  DeviceTokenSchema
);

export type SupportTicketCategory =
  | 'payment_refund'
  | 'booking_issue'
  | 'payout_escrow'
  | 'property_safety'
  | 'account_general';

export interface ISupportTicket extends Document {
  reference: string;
  userId: mongoose.Types.ObjectId;
  role: 'guest' | 'host';
  category: SupportTicketCategory;
  bookingReference?: string;
  subject: string;
  message: string;
  status: 'open' | 'in_review' | 'resolved';
  supportReply?: string;
  createdAt: Date;
  updatedAt: Date;
}

const SupportTicketSchema = new Schema<ISupportTicket>(
  {
    reference: { type: String, required: true, unique: true },
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    role: { type: String, enum: ['guest', 'host'], required: true, index: true },
    category: {
      type: String,
      enum: ['payment_refund', 'booking_issue', 'payout_escrow', 'property_safety', 'account_general'],
      default: 'account_general',
    },
    bookingReference: { type: String, trim: true },
    subject: { type: String, required: true, trim: true },
    message: { type: String, required: true, trim: true },
    status: { type: String, enum: ['open', 'in_review', 'resolved'], default: 'open' },
    supportReply: { type: String },
  },
  { timestamps: true }
);

export const SupportTicketModel = mongoose.model<ISupportTicket>(
  'SupportTicket',
  SupportTicketSchema
);

