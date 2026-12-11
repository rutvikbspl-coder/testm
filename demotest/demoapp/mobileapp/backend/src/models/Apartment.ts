import mongoose, { Schema, Document } from 'mongoose';

export type CancellationPolicy = 'Flexible' | 'Moderate' | 'Strict';

export interface IApartmentUnit {
  _id: mongoose.Types.ObjectId;
  unitCode: string;
  floor: string;
  unitLabel?: string;
  nightlyRatePaise?: number;
  photos?: string[];
  checkInGuide?: {
    accessMethod?: string;
    accessCode?: string;
    wifiName?: string;
    wifiPassword?: string;
    arrivalNotes?: string;
  };
  status: 'active' | 'maintenance';
}

export interface IApartment extends Document {
  hostProfileId: mongoose.Types.ObjectId;
  hostUserId: mongoose.Types.ObjectId;
  title: string;
  subtitle: string;
  category: string;
  city: string;
  neighborhood: string;
  address: string;
  location: {
    lat: number;
    lng: number;
  };
  buildingName: string;
  unitCategoryLabel: string;
  nightlyRatePaise: number;
  weekendRatePaise: number;
  cleaningFeePaise: number;
  securityDepositPaise: number;
  longStayDiscountPct: number;
  minNights: number;
  maxNights: number;
  advanceNoticeDays: number;
  instantBook: boolean;
  maxGuests: number;
  bedrooms: number;
  bathrooms: number;
  rooms: number;
  rating: number;
  reviewCount: number;
  cancellationPolicy: CancellationPolicy;
  checkInTime: string;
  checkOutTime: string;
  autoCheckInOut?: boolean;
  description: string;
  amenities: string[];
  houseRules: string[];
  checkInGuide: {
    accessMethod?: string;
    accessCode: string;
    wifiName: string;
    wifiPassword: string;
    arrivalNotes: string;
  };
  galleryImages: string[];
  featured: boolean;
  offerBadge?: string;
  status: 'draft' | 'published' | 'paused';
  units: IApartmentUnit[];
  createdAt: Date;
  updatedAt: Date;
}

const UnitSchema = new Schema<IApartmentUnit>(
  {
    unitCode: { type: String, required: true, trim: true },
    floor: { type: String, default: '1st Floor' },
    unitLabel: { type: String },
    nightlyRatePaise: { type: Number, min: 0 },
    photos: { type: [String], default: undefined },
    checkInGuide: {
      accessMethod: { type: String },
      accessCode: { type: String },
      wifiName: { type: String },
      wifiPassword: { type: String },
      arrivalNotes: { type: String },
    },
    status: { type: String, enum: ['active', 'maintenance'], default: 'active' },
  },
  { _id: true }
);

const ApartmentSchema = new Schema<IApartment>(
  {
    hostProfileId: { type: Schema.Types.ObjectId, ref: 'HostProfile', required: true, index: true },
    hostUserId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    title: { type: String, required: true, trim: true },
    subtitle: { type: String, default: '' },
    category: { type: String, required: true, index: true },
    city: { type: String, required: true, index: true },
    neighborhood: { type: String, required: true },
    address: { type: String, required: true },
    location: {
      lat: { type: Number, default: 12.9716 },
      lng: { type: Number, default: 77.5946 },
    },
    buildingName: { type: String, default: '' },
    unitCategoryLabel: { type: String, default: 'Apartment' },
    nightlyRatePaise: { type: Number, required: true, min: 0 },
    weekendRatePaise: { type: Number, required: true, min: 0 },
    cleaningFeePaise: { type: Number, default: 0, min: 0 },
    securityDepositPaise: { type: Number, default: 0, min: 0 },
    longStayDiscountPct: { type: Number, default: 0, min: 0, max: 50 },
    minNights: { type: Number, default: 1, min: 1 },
    maxNights: { type: Number, default: 30, min: 1 },
    advanceNoticeDays: { type: Number, default: 0, min: 0 },
    instantBook: { type: Boolean, default: true },
    maxGuests: { type: Number, required: true, min: 1 },
    bedrooms: { type: Number, required: true, min: 1 },
    bathrooms: { type: Number, required: true, min: 1 },
    rooms: { type: Number, required: true, min: 1 },
    rating: { type: Number, default: 5.0 },
    reviewCount: { type: Number, default: 0 },
    cancellationPolicy: {
      type: String,
      enum: ['Flexible', 'Moderate', 'Strict'],
      default: 'Flexible',
    },
    checkInTime: { type: String, default: '14:00' },
    checkOutTime: { type: String, default: '11:00' },
    autoCheckInOut: { type: Boolean, default: true },
    description: { type: String, default: '' },
    amenities: { type: [String], default: [] },
    houseRules: { type: [String], default: [] },
    checkInGuide: {
      accessMethod: { type: String, default: 'Smart Keyless Lock' },
      accessCode: { type: String, default: '1234#' },
      wifiName: { type: String, default: 'Roamverly_WiFi' },
      wifiPassword: { type: String, default: 'Welcome2026' },
      arrivalNotes: { type: String, default: 'Check-in instructions provided by host.' },
    },
    galleryImages: { type: [String], default: [] },
    featured: { type: Boolean, default: false, index: true },
    offerBadge: { type: String },
    status: {
      type: String,
      enum: ['draft', 'published', 'paused'],
      default: 'draft',
      index: true,
    },
    units: { type: [UnitSchema], default: [] },
  },
  { timestamps: true }
);

ApartmentSchema.index({ status: 1, city: 1, nightlyRatePaise: 1 });
ApartmentSchema.index({ title: 'text', city: 'text', neighborhood: 'text' });

export const ApartmentModel = mongoose.model<IApartment>('Apartment', ApartmentSchema);

export interface IAvailabilityDay extends Document {
  apartmentId: mongoose.Types.ObjectId;
  unitId: mongoose.Types.ObjectId;
  date: string; // YYYY-MM-DD (check-in night)
  state: 'held' | 'booked' | 'blocked' | 'price_override';
  bookingId?: mongoose.Types.ObjectId;
  holdExpiresAt?: Date;
  customNightlyPaise?: number;
  note?: string;
  createdAt: Date;
  updatedAt: Date;
}

const AvailabilityDaySchema = new Schema<IAvailabilityDay>(
  {
    apartmentId: { type: Schema.Types.ObjectId, ref: 'Apartment', required: true, index: true },
    unitId: { type: Schema.Types.ObjectId, required: true },
    date: { type: String, required: true },
    state: { type: String, enum: ['held', 'booked', 'blocked', 'price_override'], required: true },
    bookingId: { type: Schema.Types.ObjectId, ref: 'Booking', index: true },
    holdExpiresAt: { type: Date, index: true },
    customNightlyPaise: { type: Number, min: 0 },
    note: { type: String },
  },
  { timestamps: true }
);

// Atomic uniqueness constraint prevents double-booking a unit on the same night
AvailabilityDaySchema.index({ unitId: 1, date: 1 }, { unique: true });

export const AvailabilityDayModel = mongoose.model<IAvailabilityDay>(
  'AvailabilityDay',
  AvailabilityDaySchema
);

