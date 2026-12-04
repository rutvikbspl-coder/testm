import bcrypt from 'bcryptjs';
import mongoose from 'mongoose';
import { env } from '../config/env';
import { ApartmentModel } from '../models/Apartment';
import { HostProfileModel } from '../models/HostProfile';
import { UserModel } from '../models/User';

export async function seedDatabase() {
  const adminHash = await bcrypt.hash(env.provisionedAdminPassword, 10);

  await UserModel.findOneAndUpdate(
    { email: env.provisionedAdminEmail },
    {
      $setOnInsert: {
        email: env.provisionedAdminEmail,
        passwordHash: adminHash,
        name: 'Roamverly Finance Viewer',
        city: 'Bengaluru',
        roles: ['admin'],
        isDemo: true,
      },
    },
    { upsert: true, new: true }
  );

  const guest = await UserModel.findOneAndUpdate(
    { email: 'guest.demo@roamverly.example' },
    {
      $setOnInsert: {
        email: 'guest.demo@roamverly.example',
        name: 'Aarav Kulkarni',
        phone: '+91 98450 11223',
        city: 'Bengaluru',
        roles: ['guest'],
        isDemo: true,
      },
    },
    { upsert: true, new: true }
  );

  const hostUser = await UserModel.findOneAndUpdate(
    { email: 'host.demo@roamverly.example' },
    {
      $setOnInsert: {
        email: 'host.demo@roamverly.example',
        name: 'Meera Nair',
        phone: '+91 98201 44556',
        city: 'Bengaluru',
        roles: ['guest', 'host'],
        isDemo: true,
      },
    },
    { upsert: true, new: true }
  );

  const hostProfile = await HostProfileModel.findOneAndUpdate(
    { userId: hostUser._id },
    {
      $setOnInsert: {
        userId: hostUser._id,
        businessName: 'Veranda Living Residences',
        bio: 'Curated serviced apartments across Indiranagar and Bandra.',
        address: '100 Feet Road, Indiranagar, Bengaluru 560038',
        contactPhone: '+91 98201 44556',
        verificationStatus: 'verified',
        routeAccountId: 'acc_route_demo_4821',
        payoutBankLabel: 'HDFC Bank •••• 4821',
        payoutReady: true,
      },
    },
    { upsert: true, new: true }
  );

  const existingAptCount = await ApartmentModel.countDocuments({ hostUserId: hostUser._id });
  if (existingAptCount === 0) {
    await ApartmentModel.create([
      {
        hostProfileId: hostProfile._id,
        hostUserId: hostUser._id,
        title: 'The Cedar Canopy Loft',
        subtitle: 'Sunlit 2BHK serviced loft overlooking tree-lined Indiranagar',
        category: 'Serviced Loft',
        city: 'Bengaluru',
        neighborhood: 'Indiranagar, 12th Main',
        address: '42, 12th Main Rd, Indiranagar, Bengaluru',
        buildingName: 'Veranda Cedar Court',
        unitCategoryLabel: '2BHK Balcony Loft',
        nightlyRatePaise: 500000,
        weekendRatePaise: 580000,
        cleaningFeePaise: 60000,
        longStayDiscountPct: 12,
        instantBook: true,
        maxGuests: 4,
        bedrooms: 2,
        bathrooms: 2,
        rooms: 3,
        cancellationPolicy: 'Flexible',
        amenities: ['300 Mbps Fiber Wi-Fi', 'Full Kitchen', 'Air Conditioning', 'Smart Lock'],
        galleryImages: [
          'https://images.unsplash.com/photo-1502672260266-1c1ef2d93688?auto=format&fit=crop&w=1000&q=80',
        ],
        featured: true,
        offerBadge: '12% off 7+ nights',
        status: 'published',
        units: [
          { unitCode: 'Cedar Court • 301', floor: '3rd Floor', status: 'active' },
          { unitCode: 'Cedar Court • 302', floor: '3rd Floor', status: 'active' },
        ],
      },
      {
        hostProfileId: hostProfile._id,
        hostUserId: hostUser._id,
        title: 'Bandra Pali Boutique Studio',
        subtitle: 'Quiet studio minutes from Carter Road',
        category: 'Boutique Studio',
        city: 'Mumbai',
        neighborhood: 'Bandra West',
        address: '19, Pali Mala Rd, Bandra West, Mumbai',
        buildingName: 'Pali Terrace',
        unitCategoryLabel: 'Executive Studio',
        nightlyRatePaise: 460000,
        weekendRatePaise: 520000,
        cleaningFeePaise: 50000,
        instantBook: false,
        maxGuests: 2,
        bedrooms: 1,
        bathrooms: 1,
        rooms: 1,
        cancellationPolicy: 'Moderate',
        amenities: ['200 Mbps Wi-Fi', 'Kitchenette', 'Air Conditioning'],
        galleryImages: [
          'https://images.unsplash.com/photo-1554995207-c18c203602cb?auto=format&fit=crop&w=1000&q=80',
        ],
        featured: true,
        status: 'published',
        units: [{ unitCode: 'Pali Terrace • 204', floor: '2nd Floor', status: 'active' }],
      },
    ]);
  }

  return { guest, hostUser, hostProfile };
}

if (require.main === module) {
  mongoose
    .connect(env.mongoUri)
    .then(async () => {
      await seedDatabase();
      console.log('[Roamverly Seed] Seeded Admin, Guest, Host & Apartments');
      await mongoose.disconnect();
    })
    .catch((err) => {
      console.error('[Roamverly Seed] Error:', err);
      process.exit(1);
    });
}

