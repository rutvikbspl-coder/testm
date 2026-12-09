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
  if (existingAptCount < 4) {
    await ApartmentModel.deleteMany({ hostUserId: hostUser._id });
    await ApartmentModel.create([
      {
        hostProfileId: hostProfile._id,
        hostUserId: hostUser._id,
        title: 'The Cedar Canopy Loft',
        subtitle: 'Sunlit 2BHK serviced loft overlooking tree-lined Indiranagar',
        category: 'Serviced Loft',
        city: 'Bengaluru',
        neighborhood: 'Indiranagar, 12th Main',
        address: '42, 12th Main Rd, HAL 2nd Stage, Indiranagar, Bengaluru',
        location: { lat: 12.9718, lng: 77.6412 },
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
        rating: 4.92,
        reviewCount: 34,
        cancellationPolicy: 'Flexible',
        amenities: ['300 Mbps Fiber Wi-Fi', 'Dedicated Workspace', 'Full Kitchen', 'Air Conditioning', 'Smart Keyless Lock', 'Covered Parking'],
        galleryImages: [
          'https://images.unsplash.com/photo-1502672260266-1c1ef2d93688?auto=format&fit=crop&w=1000&q=80',
          'https://images.unsplash.com/photo-1560448204-e02f11c3d0e2?auto=format&fit=crop&w=1000&q=80',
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
        subtitle: 'Quiet architect-designed studio minutes from Carter Road',
        category: 'Boutique Studio',
        city: 'Mumbai',
        neighborhood: 'Bandra West',
        address: '19, Pali Mala Rd, Bandra West, Mumbai',
        location: { lat: 19.0607, lng: 72.8295 },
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
        rating: 4.86,
        reviewCount: 22,
        cancellationPolicy: 'Moderate',
        amenities: ['200 Mbps Wi-Fi', 'Espresso Maker', 'Kitchenette', 'Air Conditioning'],
        galleryImages: [
          'https://images.unsplash.com/photo-1554995207-c18c203602cb?auto=format&fit=crop&w=1000&q=80',
          'https://images.unsplash.com/photo-1598928506311-c55ded91a20c?auto=format&fit=crop&w=1000&q=80',
        ],
        featured: true,
        offerBadge: 'Use ROAM500',
        status: 'published',
        units: [{ unitCode: 'Pali Terrace • 204', floor: '2nd Floor', status: 'active' }],
      },
      {
        hostProfileId: hostProfile._id,
        hostUserId: hostUser._id,
        title: 'Assagao Palm Courtyard Suite',
        subtitle: '2-bedroom tropical apartment with shared plunge pool',
        category: 'Family Suite',
        city: 'Goa',
        neighborhood: 'Assagao, North Goa',
        address: 'Plot 14, Bairo Alto, Assagao, Goa',
        location: { lat: 15.5961, lng: 73.7795 },
        buildingName: 'Palm Courtyard',
        unitCategoryLabel: '2BHK Garden Suite',
        nightlyRatePaise: 620000,
        weekendRatePaise: 700000,
        cleaningFeePaise: 80000,
        longStayDiscountPct: 15,
        minNights: 2,
        instantBook: true,
        maxGuests: 5,
        bedrooms: 2,
        bathrooms: 2,
        rooms: 3,
        rating: 4.88,
        reviewCount: 41,
        cancellationPolicy: 'Moderate',
        amenities: ['Plunge Pool', 'Full Kitchen', 'Air Conditioning', 'Free Parking', 'Wi-Fi'],
        galleryImages: [
          'https://images.unsplash.com/photo-1600585154340-be6161a56a0c?auto=format&fit=crop&w=1000&q=80',
          'https://images.unsplash.com/photo-1600607687939-ce8a6c25118c?auto=format&fit=crop&w=1000&q=80',
        ],
        featured: true,
        offerBadge: 'Weekend Escape',
        status: 'published',
        units: [
          { unitCode: 'Palm Wing • G02', floor: 'Ground', status: 'active' },
          { unitCode: 'Palm Wing • 102', floor: '1st Floor', status: 'active' },
        ],
      },
      {
        hostProfileId: hostProfile._id,
        hostUserId: hostUser._id,
        title: 'Hawa Terrace Skyline Penthouse',
        subtitle: '3BHK private terrace residence with panoramic Pink City views',
        category: 'Skyline Penthouse',
        city: 'Jaipur',
        neighborhood: 'C-Scheme',
        address: '88, Bhagwan Das Rd, C-Scheme, Jaipur',
        location: { lat: 26.9062, lng: 75.7995 },
        buildingName: 'Amber Crest Towers',
        unitCategoryLabel: '3BHK Penthouse',
        nightlyRatePaise: 820000,
        weekendRatePaise: 920000,
        cleaningFeePaise: 90000,
        longStayDiscountPct: 10,
        instantBook: true,
        maxGuests: 6,
        bedrooms: 3,
        bathrooms: 3,
        rooms: 4,
        rating: 4.96,
        reviewCount: 19,
        cancellationPolicy: 'Strict',
        amenities: ['Private Terrace', '300 Mbps Wi-Fi', 'Full Kitchen', 'Air Conditioning', 'Parking'],
        galleryImages: [
          'https://images.unsplash.com/photo-1600566753376-12c8ab7fb75b?auto=format&fit=crop&w=1000&q=80',
          'https://images.unsplash.com/photo-1600210492486-724fe5c67fb0?auto=format&fit=crop&w=1000&q=80',
        ],
        featured: true,
        status: 'published',
        units: [{ unitCode: 'Penthouse • PH1', floor: '9th Floor', status: 'active' }],
      },
      {
        hostProfileId: hostProfile._id,
        hostUserId: hostUser._id,
        title: 'Koregaon Park Workation Flat',
        subtitle: 'Ergonomic 1BHK with dual monitors & café street access',
        category: 'Workation Flat',
        city: 'Pune',
        neighborhood: 'Koregaon Park, Lane 7',
        address: '304, Oakridge Suites, Lane 7, Koregaon Park, Pune',
        location: { lat: 18.5362, lng: 73.894 },
        buildingName: 'Oakridge Suites',
        unitCategoryLabel: '1BHK Work Suite',
        nightlyRatePaise: 340000,
        weekendRatePaise: 380000,
        cleaningFeePaise: 35000,
        longStayDiscountPct: 18,
        minNights: 2,
        instantBook: true,
        maxGuests: 2,
        bedrooms: 1,
        bathrooms: 1,
        rooms: 2,
        rating: 4.85,
        reviewCount: 16,
        cancellationPolicy: 'Flexible',
        amenities: ['500 Mbps Dual-ISP Wi-Fi', 'Dedicated Workspace', 'Full Kitchen', 'Air Conditioning', 'Smart Keyless Lock'],
        galleryImages: [
          'https://images.unsplash.com/photo-1484154218962-a197022b5858?auto=format&fit=crop&w=1000&q=80',
          'https://images.unsplash.com/photo-1505693416388-ac5ce068fe85?auto=format&fit=crop&w=1000&q=80',
        ],
        featured: false,
        offerBadge: '18% off monthly',
        status: 'published',
        units: [{ unitCode: 'Oakridge • 304', floor: '3rd Floor', status: 'active' }],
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

