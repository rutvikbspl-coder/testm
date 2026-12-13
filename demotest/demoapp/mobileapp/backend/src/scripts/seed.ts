import bcrypt from 'bcryptjs';
import mongoose from 'mongoose';
import { env } from '../config/env';
import { ApartmentModel, AvailabilityDayModel } from '../models/Apartment';
import { BookingModel } from '../models/Booking';
import {
  CommissionLedgerModel,
  PaymentAttemptModel,
  RefundRecordModel,
  SettlementJobModel,
} from '../models/Finance';
import { HostProfileModel } from '../models/HostProfile';
import {
  ConversationModel,
  MessageModel,
  NotificationModel,
  ReviewModel,
  WishlistModel,
} from '../models/Social';
import { UserModel } from '../models/User';

export async function seedDatabase() {
  const adminHash = await bcrypt.hash(env.provisionedAdminPassword, 10);

  await UserModel.findOneAndUpdate(
    { email: env.provisionedAdminEmail },
    {
      $setOnInsert: {
        email: env.provisionedAdminEmail,
        passwordHash: adminHash,
        name: 'Bistro & Bed Admin',
        city: 'Bengaluru',
        roles: ['guest', 'host', 'admin'],
        isDemo: false,
      },
    },
    { upsert: true, new: true }
  );

  // Ensure makrutvik303@gmail.com has unified Guest, Owner & Admin access + verified KYC & HostProfile
  const primaryUser = await UserModel.findOneAndUpdate(
    { email: 'makrutvik303@gmail.com' },
    {
      $set: {
        email: 'makrutvik303@gmail.com',
        passwordHash: adminHash,
        status: 'active',
        roles: ['guest', 'host', 'admin'],
      },
      $setOnInsert: {
        name: 'Rutvik Ma',
        phone: '+91 98450 30303',
        city: 'Bengaluru',
        isDemo: false,
        kycVerification: {
          idType: 'Aadhaar',
          idNumberMasked: 'XXXX-XXXX-3030',
          documentFileName: 'Aadhaar_Rutvik.jpg',
          selfieVerified: true,
          status: 'verified',
          verifiedAt: new Date(),
        },
      },
    },
    { upsert: true, new: true }
  );

  await HostProfileModel.findOneAndUpdate(
    { userId: primaryUser._id },
    {
      $setOnInsert: {
        userId: primaryUser._id,
        businessName: 'Bistro & Bed Flagship Residences',
        bio: 'Verified flagship hospitality partner across Bengaluru & Mumbai.',
        address: '12th Main Road, Indiranagar, Bengaluru 560038',
        contactPhone: '+91 98450 30303',
        verificationStatus: 'verified',
        routeAccountId: 'acc_route_rutvik_3030',
        payoutBankLabel: 'HDFC Bank •••• 3030',
        payoutReady: true,
        panNumber: 'AAAPR3030K',
        aadhaarLast4: '3030',
        propertyDocName: 'Flagship_Property_Deed.pdf',
        ifscCode: 'HDFC0001234',
        accountNumberMasked: '•••• 3030',
        rating: 4.95,
        reviewCount: 24,
        responseRate: 99,
        joinedYear: 2026,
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
        kycVerification: {
          idType: 'Aadhaar',
          idNumberMasked: 'XXXX-XXXX-3108',
          documentFileName: 'Aadhaar_Front_Back.pdf',
          selfieVerified: true,
          status: 'verified',
          verifiedAt: new Date('2026-10-15T10:20:00Z'),
        },
      },
    },
    { upsert: true, new: true }
  );

  const guest2 = await UserModel.findOneAndUpdate(
    { email: 'riya.deshpande@roamverly.example' },
    {
      $setOnInsert: {
        email: 'riya.deshpande@roamverly.example',
        name: 'Riya Deshpande',
        phone: '+91 98450 22334',
        city: 'Mumbai',
        roles: ['guest'],
        isDemo: false,
        kycVerification: {
          idType: 'Aadhaar',
          idNumberMasked: 'XXXX-XXXX-7732',
          documentFileName: 'Aadhaar_Front_Back.pdf',
          selfieVerified: true,
          status: 'verified',
          verifiedAt: new Date('2026-11-01T10:20:00Z'),
        },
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
        kycVerification: {
          idType: 'Aadhaar',
          idNumberMasked: 'XXXX-XXXX-8824',
          documentFileName: 'Aadhaar_Front_Back.pdf',
          selfieVerified: true,
          status: 'verified',
          verifiedAt: new Date('2026-10-01T10:00:00Z'),
        },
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
        bio: 'Curated serviced apartments across Indiranagar and Bandra with keyless self-check-in, fiber Wi-Fi, and dedicated housekeeping.',
        address: '100 Feet Road, Indiranagar, Bengaluru 560038',
        contactPhone: '+91 98201 44556',
        verificationStatus: 'verified',
        routeAccountId: 'acc_route_demo_4821',
        payoutBankLabel: 'HDFC Bank •••• 4821',
        payoutReady: true,
        panNumber: 'AAAPV4821N',
        aadhaarLast4: '4821',
        propertyDocName: 'Veranda_Ownership_NOC.pdf',
        ifscCode: 'HDFC0001234',
        accountNumberMasked: '•••• 4821',
        rating: 4.9,
        reviewCount: 48,
        responseRate: 98,
        joinedYear: 2024,
      },
    },
    { upsert: true, new: true }
  );

  const host2User = await UserModel.findOneAndUpdate(
    { email: 'vikram.menon@roamverly.example' },
    {
      $setOnInsert: {
        email: 'vikram.menon@roamverly.example',
        name: 'Vikramaditya Menon',
        phone: '+91 98111 77889',
        city: 'Goa',
        roles: ['guest', 'host'],
        isDemo: false,
        kycVerification: {
          idType: 'Passport',
          idNumberMasked: 'XXXX-XXXX-4910',
          documentFileName: 'Passport_Front_Back.pdf',
          selfieVerified: true,
          status: 'verified',
          verifiedAt: new Date('2026-10-12T09:00:00Z'),
        },
      },
    },
    { upsert: true, new: true }
  );

  const host2Profile = await HostProfileModel.findOneAndUpdate(
    { userId: host2User._id },
    {
      $setOnInsert: {
        userId: host2User._id,
        businessName: 'Malabar Heritage Stays',
        bio: 'Boutique coastal suites and heritage villas across North Goa with caretaker concierge.',
        address: 'Plot 22, Fontainhas Latin Quarter, Panaji, Goa 403001',
        contactPhone: '+91 98111 77889',
        verificationStatus: 'verified',
        routeAccountId: 'acc_route_live_7821',
        payoutBankLabel: 'ICICI Bank •••• 7821 (IFSC ICIC0000412)',
        payoutReady: true,
        panNumber: 'AABCM7821K',
        aadhaarLast4: '7821',
        propertyDocName: 'Goa_Heritage_Deed.pdf',
        ifscCode: 'ICIC0000412',
        accountNumberMasked: '•••• 7821',
        rating: 4.84,
        reviewCount: 41,
        responseRate: 96,
        joinedYear: 2024,
      },
    },
    { upsert: true, new: true }
  );

  const seedApartments = [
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
      securityDepositPaise: 250000,
      longStayDiscountPct: 12,
      minNights: 1,
      maxNights: 30,
      advanceNoticeDays: 0,
      instantBook: true,
      maxGuests: 4,
      bedrooms: 2,
      bathrooms: 2,
      rooms: 3,
      rating: 4.92,
      reviewCount: 2,
      cancellationPolicy: 'Flexible' as const,
      checkInTime: '14:00',
      checkOutTime: '11:00',
      description:
        'Designed for remote work and city stays, The Cedar Canopy Loft pairs warm teak accents with dual-band 300 Mbps fiber, a full induction kitchen, washer-dryer, and acoustic balcony doors.',
      amenities: [
        '300 Mbps Fiber Wi-Fi',
        'Dedicated Workspace',
        'Full Kitchen',
        'Air Conditioning',
        'Washer & Dryer',
        'Smart Keyless Lock',
        'Covered Parking',
        '24x7 Power Backup',
      ],
      houseRules: [
        'No smoking indoors; balcony ashtray provided',
        'Quiet hours after 22:30 for residential harmony',
        'Government ID verification required at arrival',
        'No unregistered overnight visitors',
      ],
      checkInGuide: {
        accessCode: '4829#',
        wifiName: 'Roamverly_Cedar_5G',
        wifiPassword: 'CedarStay2026',
        arrivalNotes: 'Main lobby security has your booking ref. Take lift to 3rd floor, left corridor.',
      },
      galleryImages: [
        'https://images.unsplash.com/photo-1502672260266-1c1ef2d93688?auto=format&fit=crop&w=1000&q=80',
        'https://images.unsplash.com/photo-1560448204-e02f11c3d0e2?auto=format&fit=crop&w=1000&q=80',
        'https://images.unsplash.com/photo-1522708323590-d24dbb6b0267?auto=format&fit=crop&w=1000&q=80',
      ],
      featured: true,
      offerBadge: '12% off 7+ nights',
      status: 'published' as const,
      units: [
        {
          unitCode: 'Cedar Court • 301',
          floor: '3rd Floor',
          unitLabel: 'Garden Loft',
          status: 'active' as const,
          checkInGuide: {
            accessMethod: 'Smart Keyless Lock',
            accessCode: '4829#',
            wifiName: 'CedarLoft_301_5G',
            wifiPassword: 'Cedar301@2026',
            arrivalNotes: '3rd Floor left wing — tap keypad & enter 4829#.',
          },
        },
        {
          unitCode: 'Cedar Court • 302',
          floor: '3rd Floor',
          unitLabel: 'Corner Work Loft',
          nightlyRatePaise: 540000,
          status: 'active' as const,
          checkInGuide: {
            accessMethod: 'Keypad PIN',
            accessCode: '6184#',
            wifiName: 'CedarLoft_302_5G',
            wifiPassword: 'Cedar302@2026',
            arrivalNotes: '3rd Floor right corner — dual ergonomic desk setup inside.',
          },
        },
        {
          unitCode: 'Cedar Court • 303',
          floor: '4th Floor',
          unitLabel: 'Skyline Balcony',
          nightlyRatePaise: 580000,
          status: 'active' as const,
          checkInGuide: {
            accessMethod: 'Smart Keyless Lock',
            accessCode: '7932#',
            wifiName: 'CedarLoft_303_5G',
            wifiPassword: 'Cedar303@2026',
            arrivalNotes: '4th Floor top suite with private garden balcony.',
          },
        },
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
      securityDepositPaise: 0,
      longStayDiscountPct: 10,
      minNights: 1,
      maxNights: 21,
      advanceNoticeDays: 1,
      instantBook: false,
      maxGuests: 2,
      bedrooms: 1,
      bathrooms: 1,
      rooms: 1,
      rating: 4.86,
      reviewCount: 2,
      cancellationPolicy: 'Moderate' as const,
      checkInTime: '14:00',
      checkOutTime: '11:00',
      description:
        'Steps away from independent cafes and Bandra promenade, this boutique studio features lime-washed walls, a queen orthopedic bed, espresso station, and acoustic glazing.',
      amenities: [
        '200 Mbps Wi-Fi',
        'Espresso Maker',
        'Kitchenette',
        'Air Conditioning',
        'Elevator',
        'Smart TV',
      ],
      houseRules: [
        'Request-to-book owner confirmation required within 12h',
        'No parties or loud gatherings',
        'Pets not permitted in this unit',
      ],
      checkInGuide: {
        accessCode: '9041*',
        wifiName: 'PaliStudio_Guest',
        wifiPassword: 'BandraBreeze88',
        arrivalNotes: 'Enter via blue timber gate next to the corner bakery.',
      },
      galleryImages: [
        'https://images.unsplash.com/photo-1554995207-c18c203602cb?auto=format&fit=crop&w=1000&q=80',
        'https://images.unsplash.com/photo-1598928506311-c55ded91a20c?auto=format&fit=crop&w=1000&q=80',
      ],
      featured: true,
      offerBadge: 'Use ROAM500',
      status: 'published' as const,
      units: [{ unitCode: 'Pali Terrace • 204', floor: '2nd Floor', status: 'active' as const }],
    },
    {
      hostProfileId: host2Profile._id,
      hostUserId: host2User._id,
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
      securityDepositPaise: 300000,
      longStayDiscountPct: 15,
      minNights: 2,
      maxNights: 30,
      advanceNoticeDays: 0,
      instantBook: true,
      maxGuests: 5,
      bedrooms: 2,
      bathrooms: 2,
      rooms: 3,
      rating: 4.81,
      reviewCount: 1,
      cancellationPolicy: 'Moderate' as const,
      checkInTime: '15:00',
      checkOutTime: '11:00',
      description:
        'Set amidst swaying palms in quiet Assagao, enjoy morning coffee on a shaded sit-out, high-speed inverter Wi-Fi, and easy 12-minute access to Vagator and Anjuna.',
      amenities: [
        'Plunge Pool',
        'Inverter Backup',
        'Full Kitchen',
        'Air Conditioning',
        'Free Parking',
        'Garden Sit-Out',
      ],
      houseRules: ['Pool hours 07:00 to 21:00', 'Glassware not allowed near poolside'],
      checkInGuide: {
        accessCode: 'Lockbox 7712',
        wifiName: 'AssagaoPalms',
        wifiPassword: 'GoaSun2026',
        arrivalNotes: 'Caretaker Ramesh greets arrivals at the main gate.',
      },
      galleryImages: [
        'https://images.unsplash.com/photo-1600585154340-be6161a56a0c?auto=format&fit=crop&w=1000&q=80',
        'https://images.unsplash.com/photo-1600607687939-ce8a6c25118c?auto=format&fit=crop&w=1000&q=80',
      ],
      featured: true,
      offerBadge: 'Weekend Escape',
      status: 'published' as const,
      units: [
        { unitCode: 'Palm Wing • G02', floor: 'Ground', status: 'active' as const },
        { unitCode: 'Palm Wing • 102', floor: '1st Floor', status: 'active' as const },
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
      securityDepositPaise: 500000,
      longStayDiscountPct: 10,
      minNights: 1,
      maxNights: 15,
      advanceNoticeDays: 1,
      instantBook: true,
      maxGuests: 6,
      bedrooms: 3,
      bathrooms: 3,
      rooms: 4,
      rating: 4.96,
      reviewCount: 0,
      cancellationPolicy: 'Strict' as const,
      checkInTime: '14:00',
      checkOutTime: '11:00',
      description:
        'Expansive private terrace with brass lanterns, handloom textiles, dining for six, and elevator access directly to the penthouse foyer.',
      amenities: [
        'Private Terrace',
        '300 Mbps Wi-Fi',
        'Full Kitchen',
        'Air Conditioning',
        'Lift Access',
        'Housekeeping',
      ],
      houseRules: [
        'No events or commercial shoots without prior consent',
        'Check-out strictly by 11:00 AM',
      ],
      checkInGuide: {
        accessCode: '3319#',
        wifiName: 'AmberPenthouse',
        wifiPassword: 'PinkCitySky',
        arrivalNotes: 'Private foyer keycard at concierge desk.',
      },
      galleryImages: [
        'https://images.unsplash.com/photo-1600566753376-12c8ab7fb75b?auto=format&fit=crop&w=1000&q=80',
        'https://images.unsplash.com/photo-1600210492486-724fe5c67fb0?auto=format&fit=crop&w=1000&q=80',
      ],
      featured: true,
      status: 'published' as const,
      units: [{ unitCode: 'Penthouse • PH1', floor: '9th Floor', status: 'active' as const }],
    },
    {
      hostProfileId: host2Profile._id,
      hostUserId: host2User._id,
      title: 'Fort Kochi Heritage Veranda',
      subtitle: 'Restored colonial 1BHK apartment near Princess Street',
      category: 'Heritage Home',
      city: 'Kochi',
      neighborhood: 'Fort Kochi',
      address: '12, Rose Street, Fort Kochi, Kerala',
      location: { lat: 9.9658, lng: 76.2421 },
      buildingName: 'Rosewood Mansion',
      unitCategoryLabel: '1BHK Heritage Flat',
      nightlyRatePaise: 390000,
      weekendRatePaise: 430000,
      cleaningFeePaise: 40000,
      securityDepositPaise: 0,
      longStayDiscountPct: 14,
      minNights: 1,
      maxNights: 30,
      advanceNoticeDays: 0,
      instantBook: true,
      maxGuests: 3,
      bedrooms: 1,
      bathrooms: 1,
      rooms: 2,
      rating: 4.88,
      reviewCount: 0,
      cancellationPolicy: 'Flexible' as const,
      checkInTime: '13:00',
      checkOutTime: '11:00',
      description:
        'High Athangudi-tiled ceilings, louvered teak shutters, and a shaded wraparound veranda just two blocks from the Arabian Sea walkway.',
      amenities: [
        'Fiber Wi-Fi',
        'Wraparound Veranda',
        'Full Kitchen',
        'Air Conditioning',
        'Bicycle Rental',
      ],
      houseRules: ['Footwear rack at the veranda entrance', 'Eco water conservation appreciated'],
      checkInGuide: {
        accessCode: '5510#',
        wifiName: 'RosewoodKochi',
        wifiPassword: 'KochiHarbor26',
        arrivalNotes: 'Ring bell at the timber courtyard gate.',
      },
      galleryImages: [
        'https://images.unsplash.com/photo-1512918728675-ed5a9ecdebfd?auto=format&fit=crop&w=1000&q=80',
        'https://images.unsplash.com/photo-1493809842364-78817add7ffb?auto=format&fit=crop&w=1000&q=80',
      ],
      featured: false,
      status: 'paused' as const,
      units: [{ unitCode: 'Rosewood • 101', floor: '1st Floor', status: 'maintenance' as const }],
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
      securityDepositPaise: 0,
      longStayDiscountPct: 18,
      minNights: 2,
      maxNights: 45,
      advanceNoticeDays: 0,
      instantBook: true,
      maxGuests: 2,
      bedrooms: 1,
      bathrooms: 1,
      rooms: 2,
      rating: 4.85,
      reviewCount: 0,
      cancellationPolicy: 'Flexible' as const,
      checkInTime: '14:00',
      checkOutTime: '11:00',
      description:
        'Built specifically for consultants and founders: standing desk, ergonomic chair, USB-C hub, UPS backup, and serene treetop views.',
      amenities: [
        '500 Mbps Dual-ISP Wi-Fi',
        'Dedicated Workspace',
        'Full Kitchen',
        'Air Conditioning',
        'Smart Keyless Lock',
        '24x7 Power Backup',
      ],
      houseRules: ['No smoking indoors', 'Maintain quiet hours after 22:00'],
      checkInGuide: {
        accessCode: '2208#',
        wifiName: 'Oakridge_Pro',
        wifiPassword: 'PuneWork2026',
        arrivalNotes: 'Keypad on main apartment door; elevator fob inside.',
      },
      galleryImages: [
        'https://images.unsplash.com/photo-1484154218962-a197022b5858?auto=format&fit=crop&w=1000&q=80',
        'https://images.unsplash.com/photo-1505693416388-ac5ce068fe85?auto=format&fit=crop&w=1000&q=80',
      ],
      featured: false,
      offerBadge: '18% off monthly',
      status: 'published' as const,
      units: [{ unitCode: 'Oakridge • 304', floor: '3rd Floor', status: 'active' as const }],
    },
  ];

  const aptMap = new Map<string, InstanceType<typeof ApartmentModel>>();
  for (const data of seedApartments) {
    let apt = await ApartmentModel.findOne({ title: data.title });
    if (!apt) {
      apt = await ApartmentModel.create(data);
    } else {
      // Enrich existing seeded apartments with description/houseRules/checkInGuide without overwriting active unit IDs
      if (!apt.description) apt.description = data.description;
      if (!apt.houseRules || apt.houseRules.length === 0) apt.houseRules = data.houseRules;
      if (!apt.securityDepositPaise) apt.securityDepositPaise = data.securityDepositPaise;
      if (apt.checkInGuide?.accessCode === '1234#') apt.checkInGuide = data.checkInGuide;
      for (const u of data.units) {
        if (!apt.units.some((existing) => existing.unitCode === u.unitCode)) {
          apt.units.push(u as never);
        }
      }
      await apt.save();
    }
    aptMap.set(data.title, apt);
  }

  const cedar = aptMap.get('The Cedar Canopy Loft')!;
  const bandra = aptMap.get('Bandra Pali Boutique Studio')!;
  const assagao = aptMap.get('Assagao Palm Courtyard Suite')!;
  const jaipur = aptMap.get('Hawa Terrace Skyline Penthouse')!;
  const kochi = aptMap.get('Fort Kochi Heritage Veranda')!;
  const pune = aptMap.get('Koregaon Park Workation Flat')!;

  // Seed calendar blocks & custom per-date price overrides (idempotent)
  const blockSpecs = [
    {
      apartmentId: cedar._id,
      unitId: cedar.units[1]?._id || cedar.units[0]._id,
      date: '2026-12-18',
      state: 'blocked' as const,
      note: 'AC Deep Service (302)',
    },
    {
      apartmentId: cedar._id,
      unitId: cedar.units[0]._id,
      date: '2026-12-09',
      state: 'blocked' as const,
      note: 'Building pest control',
    },
    {
      apartmentId: jaipur._id,
      unitId: jaipur.units[0]._id,
      date: '2026-12-26',
      state: 'price_override' as const,
      customNightlyPaise: 980000,
      note: 'Holiday peak pricing',
    },
    {
      apartmentId: kochi._id,
      unitId: kochi.units[0]._id,
      date: '2026-12-27',
      state: 'price_override' as const,
      customNightlyPaise: 460000,
      note: 'Biennale weekend special',
    },
  ];
  for (const blk of blockSpecs) {
    await AvailabilityDayModel.updateOne(
      { unitId: blk.unitId, date: blk.date },
      { $setOnInsert: blk },
      { upsert: true }
    );
  }

  // Seed representative Guest Bookings + Payments (idempotent by booking reference)
  const seedBookings = [
    {
      reference: 'RV-2026-1042',
      apartmentId: cedar._id,
      unitId: cedar.units[0]._id,
      unitCode: cedar.units[0].unitCode,
      guestUserId: guest._id,
      hostProfileId: cedar.hostProfileId,
      hostUserId: cedar.hostUserId,
      guestSnapshot: { name: guest.name, email: guest.email, phone: guest.phone || '+91 98450 11223' },
      checkInDate: '2026-12-14',
      checkOutDate: '2026-12-16',
      nights: 2,
      adults: 2,
      children: 0,
      specialRequests: 'Early bag drop around 12:30 PM if possible.',
      bookingMode: 'instant' as const,
      status: 'confirmed' as const,
      paymentStatus: 'captured' as const,
      refundStatus: 'none' as const,
      settlementStatus: 'held' as const,
      nightlySubtotalPaise: 1000000,
      cleaningFeePaise: 60000,
      discountPaise: 0,
      guestServiceFeePaise: 0,
      grossAmountPaise: 1060000,
      commissionPaise: 100000,
      gatewayFeePaise: 21200,
      hostPayablePaise: 960000,
      refundAmountPaise: 0,
      cancellationPolicySnapshot: 'Flexible' as const,
      reviewed: false,
      paymentMethod: 'UPI' as const,
      providerOrderId: 'order_seed_RV1042',
      providerPaymentId: 'pay_seed_UPI_9921',
    },
    {
      reference: 'RV-2026-1038',
      apartmentId: bandra._id,
      unitId: bandra.units[0]._id,
      unitCode: bandra.units[0].unitCode,
      guestUserId: guest._id,
      hostProfileId: bandra.hostProfileId,
      hostUserId: bandra.hostUserId,
      guestSnapshot: { name: guest.name, email: guest.email, phone: guest.phone || '+91 98450 11223' },
      checkInDate: '2026-12-19',
      checkOutDate: '2026-12-21',
      nights: 2,
      adults: 1,
      children: 0,
      specialRequests: 'Quiet studio preferred for late evening calls.',
      bookingMode: 'request' as const,
      status: 'awaiting_host_approval' as const,
      paymentStatus: 'created' as const,
      refundStatus: 'none' as const,
      settlementStatus: 'held' as const,
      nightlySubtotalPaise: 920000,
      cleaningFeePaise: 50000,
      discountPaise: 0,
      guestServiceFeePaise: 0,
      grossAmountPaise: 970000,
      commissionPaise: 100000,
      gatewayFeePaise: 19400,
      hostPayablePaise: 870000,
      refundAmountPaise: 0,
      cancellationPolicySnapshot: 'Moderate' as const,
      reviewed: false,
    },
    {
      reference: 'RV-2026-1015',
      apartmentId: assagao._id,
      unitId: assagao.units[0]._id,
      unitCode: assagao.units[0].unitCode,
      guestUserId: guest._id,
      hostProfileId: assagao.hostProfileId,
      hostUserId: assagao.hostUserId,
      guestSnapshot: { name: guest.name, email: guest.email, phone: guest.phone || '+91 98450 11223' },
      checkInDate: '2026-11-14',
      checkOutDate: '2026-11-16',
      nights: 2,
      adults: 3,
      children: 1,
      bookingMode: 'instant' as const,
      status: 'completed' as const,
      paymentStatus: 'captured' as const,
      refundStatus: 'none' as const,
      settlementStatus: 'settled' as const,
      nightlySubtotalPaise: 1240000,
      cleaningFeePaise: 80000,
      discountPaise: 0,
      guestServiceFeePaise: 0,
      grossAmountPaise: 1320000,
      commissionPaise: 100000,
      gatewayFeePaise: 26400,
      hostPayablePaise: 1220000,
      refundAmountPaise: 0,
      cancellationPolicySnapshot: 'Moderate' as const,
      checkInVerifiedAt: new Date('2026-11-14T09:35:00Z'),
      checkOutVerifiedAt: new Date('2026-11-16T05:22:00Z'),
      settledAt: new Date('2026-11-16T13:35:00Z'),
      reviewed: false,
      paymentMethod: 'NetBanking' as const,
      providerOrderId: 'order_seed_RV1015',
      providerPaymentId: 'pay_seed_NB_7704',
    },
    {
      reference: 'RV-2026-1009',
      apartmentId: pune._id,
      unitId: pune.units[0]._id,
      unitCode: pune.units[0].unitCode,
      guestUserId: guest._id,
      hostProfileId: pune.hostProfileId,
      hostUserId: pune.hostUserId,
      guestSnapshot: { name: guest.name, email: guest.email, phone: guest.phone || '+91 98450 11223' },
      checkInDate: '2026-11-10',
      checkOutDate: '2026-11-12',
      nights: 2,
      adults: 1,
      children: 0,
      bookingMode: 'instant' as const,
      status: 'cancelled_by_guest' as const,
      paymentStatus: 'refunded' as const,
      refundStatus: 'processed' as const,
      settlementStatus: 'held' as const,
      nightlySubtotalPaise: 680000,
      cleaningFeePaise: 35000,
      discountPaise: 0,
      guestServiceFeePaise: 0,
      grossAmountPaise: 715000,
      commissionPaise: 0,
      gatewayFeePaise: 0,
      hostPayablePaise: 0,
      refundAmountPaise: 715000,
      cancellationPolicySnapshot: 'Flexible' as const,
      reviewed: false,
      paymentMethod: 'UPI' as const,
      providerOrderId: 'order_seed_RV1009',
      providerPaymentId: 'pay_seed_UPI_6620',
      providerRefundId: 'rfnd_seed_4401',
    },
    {
      reference: 'RV-2026-0981',
      apartmentId: cedar._id,
      unitId: cedar.units[0]._id,
      unitCode: cedar.units[0].unitCode,
      guestUserId: guest._id,
      hostProfileId: cedar.hostProfileId,
      hostUserId: cedar.hostUserId,
      guestSnapshot: { name: guest.name, email: guest.email, phone: guest.phone || '+91 98450 11223' },
      checkInDate: '2026-09-12',
      checkOutDate: '2026-09-14',
      nights: 2,
      adults: 2,
      children: 0,
      bookingMode: 'instant' as const,
      status: 'completed' as const,
      paymentStatus: 'captured' as const,
      refundStatus: 'none' as const,
      settlementStatus: 'settled' as const,
      nightlySubtotalPaise: 1000000,
      cleaningFeePaise: 60000,
      discountPaise: 0,
      guestServiceFeePaise: 0,
      grossAmountPaise: 1060000,
      commissionPaise: 100000,
      gatewayFeePaise: 21200,
      hostPayablePaise: 960000,
      refundAmountPaise: 0,
      cancellationPolicySnapshot: 'Flexible' as const,
      checkInVerifiedAt: new Date('2026-09-12T08:30:00Z'),
      checkOutVerifiedAt: new Date('2026-09-14T05:30:00Z'),
      settledAt: new Date('2026-09-14T13:30:00Z'),
      reviewed: true,
    },
    {
      reference: 'RV-2026-1002',
      apartmentId: cedar._id,
      unitId: cedar.units[1]?._id || cedar.units[0]._id,
      unitCode: cedar.units[1]?.unitCode || cedar.units[0].unitCode,
      guestUserId: guest._id,
      hostProfileId: cedar.hostProfileId,
      hostUserId: cedar.hostUserId,
      guestSnapshot: { name: guest.name, email: guest.email, phone: guest.phone || '+91 98450 11223' },
      checkInDate: '2026-10-18',
      checkOutDate: '2026-10-20',
      nights: 2,
      adults: 2,
      children: 0,
      bookingMode: 'instant' as const,
      status: 'completed' as const,
      paymentStatus: 'captured' as const,
      refundStatus: 'none' as const,
      settlementStatus: 'settled' as const,
      nightlySubtotalPaise: 1080000,
      cleaningFeePaise: 60000,
      discountPaise: 0,
      guestServiceFeePaise: 0,
      grossAmountPaise: 1140000,
      commissionPaise: 100000,
      gatewayFeePaise: 22800,
      hostPayablePaise: 1040000,
      refundAmountPaise: 0,
      cancellationPolicySnapshot: 'Flexible' as const,
      checkInVerifiedAt: new Date('2026-10-18T08:30:00Z'),
      checkOutVerifiedAt: new Date('2026-10-20T05:30:00Z'),
      settledAt: new Date('2026-10-20T13:30:00Z'),
      reviewed: true,
    },
    {
      reference: 'RV-2026-1029',
      apartmentId: cedar._id,
      unitId: cedar.units[1]?._id || cedar.units[0]._id,
      unitCode: cedar.units[1]?.unitCode || cedar.units[0].unitCode,
      guestUserId: guest2._id,
      hostProfileId: cedar.hostProfileId,
      hostUserId: cedar.hostUserId,
      guestSnapshot: { name: guest2.name, email: guest2.email, phone: guest2.phone || '+91 98450 22334' },
      checkInDate: '2026-12-01',
      checkOutDate: '2026-12-03',
      nights: 2,
      adults: 2,
      children: 0,
      bookingMode: 'instant' as const,
      status: 'checked_out' as const,
      paymentStatus: 'captured' as const,
      refundStatus: 'none' as const,
      settlementStatus: 'held' as const,
      nightlySubtotalPaise: 940000,
      cleaningFeePaise: 60000,
      discountPaise: 0,
      guestServiceFeePaise: 0,
      grossAmountPaise: 1000000,
      commissionPaise: 100000,
      gatewayFeePaise: 20000,
      hostPayablePaise: 900000,
      refundAmountPaise: 0,
      cancellationPolicySnapshot: 'Flexible' as const,
      checkInVerifiedAt: new Date('2026-12-01T08:30:00Z'),
      checkOutVerifiedAt: new Date('2026-12-03T05:30:00Z'),
      settlementEligibleAt: new Date('2026-12-03T13:30:00Z'),
      reviewed: false,
      paymentMethod: 'Card' as const,
      providerOrderId: 'order_seed_RV1029',
      providerPaymentId: 'pay_seed_CRD_8810',
    },
    {
      reference: 'RV-2026-1033',
      apartmentId: kochi._id,
      unitId: kochi.units[0]._id,
      unitCode: kochi.units[0].unitCode,
      guestUserId: guest2._id,
      hostProfileId: kochi.hostProfileId,
      hostUserId: kochi.hostUserId,
      guestSnapshot: { name: guest2.name, email: guest2.email, phone: guest2.phone || '+91 98450 22334' },
      checkInDate: '2026-12-10',
      checkOutDate: '2026-12-12',
      nights: 2,
      adults: 2,
      children: 0,
      bookingMode: 'instant' as const,
      status: 'checked_in' as const,
      paymentStatus: 'captured' as const,
      refundStatus: 'none' as const,
      settlementStatus: 'held' as const,
      nightlySubtotalPaise: 760000,
      cleaningFeePaise: 30000,
      discountPaise: 0,
      guestServiceFeePaise: 0,
      grossAmountPaise: 790000,
      commissionPaise: 100000,
      gatewayFeePaise: 15800,
      hostPayablePaise: 690000,
      refundAmountPaise: 0,
      cancellationPolicySnapshot: 'Flexible' as const,
      checkInVerifiedAt: new Date('2026-12-10T09:00:00Z'),
      checkInSource: 'host_manual' as const,
      roomAccessCode: '5621#',
      keyShareStatus: 'unlocked' as const,
      keySharedAt: new Date('2026-12-10T06:00:00Z'),
      reviewed: false,
      paymentMethod: 'UPI' as const,
      providerOrderId: 'order_seed_RV1033',
      providerPaymentId: 'pay_seed_UPI_1033',
    },
    {
      reference: 'RV-2026-1048',
      apartmentId: jaipur._id,
      unitId: jaipur.units[0]._id,
      unitCode: jaipur.units[0].unitCode,
      guestUserId: guest._id,
      hostProfileId: jaipur.hostProfileId,
      hostUserId: jaipur.hostUserId,
      guestSnapshot: { name: guest.name, email: guest.email, phone: guest.phone || '+91 98450 11223' },
      checkInDate: '2026-12-22',
      checkOutDate: '2026-12-24',
      nights: 2,
      adults: 4,
      children: 0,
      bookingMode: 'instant' as const,
      status: 'awaiting_payment' as const,
      paymentStatus: 'failed' as const,
      refundStatus: 'none' as const,
      settlementStatus: 'held' as const,
      holdExpiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000),
      nightlySubtotalPaise: 1640000,
      cleaningFeePaise: 100000,
      discountPaise: 0,
      guestServiceFeePaise: 0,
      grossAmountPaise: 1740000,
      commissionPaise: 100000,
      gatewayFeePaise: 34800,
      hostPayablePaise: 1640000,
      refundAmountPaise: 0,
      cancellationPolicySnapshot: 'Strict' as const,
      reviewed: false,
      paymentMethod: 'Card' as const,
      providerOrderId: 'order_seed_RV1048_fail',
      providerPaymentId: 'pay_seed_FAIL_1048',
      forcedAttemptStatus: 'failed' as const,
    },
    {
      reference: 'RV-2026-1004',
      apartmentId: pune._id,
      unitId: pune.units[0]._id,
      unitCode: pune.units[0].unitCode,
      guestUserId: guest2._id,
      hostProfileId: pune.hostProfileId,
      hostUserId: pune.hostUserId,
      guestSnapshot: { name: guest2.name, email: guest2.email, phone: guest2.phone || '+91 98450 22334' },
      checkInDate: '2026-11-20',
      checkOutDate: '2026-11-22',
      nights: 2,
      adults: 1,
      children: 0,
      bookingMode: 'request' as const,
      status: 'declined' as const,
      paymentStatus: 'created' as const,
      refundStatus: 'none' as const,
      settlementStatus: 'held' as const,
      nightlySubtotalPaise: 680000,
      cleaningFeePaise: 35000,
      discountPaise: 0,
      guestServiceFeePaise: 0,
      grossAmountPaise: 715000,
      commissionPaise: 100000,
      gatewayFeePaise: 0,
      hostPayablePaise: 0,
      refundAmountPaise: 0,
      cancellationPolicySnapshot: 'Flexible' as const,
      reviewed: false,
    },
    {
      reference: 'RV-OFF-7721',
      apartmentId: bandra._id,
      unitId: bandra.units[0]._id,
      unitCode: bandra.units[0].unitCode,
      guestUserId: hostUser._id,
      hostProfileId: bandra.hostProfileId,
      hostUserId: bandra.hostUserId,
      guestSnapshot: { name: 'Kabir Malhotra', email: 'kabir.walkin@roamverly.example', phone: '+91 98200 77881' },
      checkInDate: '2026-12-06',
      checkOutDate: '2026-12-08',
      nights: 2,
      adults: 2,
      children: 0,
      hostNotes: 'Direct reception walk-in booking',
      bookingMode: 'instant' as const,
      isOfflineWalkIn: true,
      status: 'confirmed' as const,
      paymentStatus: 'captured' as const,
      refundStatus: 'none' as const,
      settlementStatus: 'settled' as const,
      nightlySubtotalPaise: 900000,
      cleaningFeePaise: 0,
      discountPaise: 0,
      guestServiceFeePaise: 0,
      grossAmountPaise: 900000,
      commissionPaise: 0,
      gatewayFeePaise: 0,
      hostPayablePaise: 900000,
      refundAmountPaise: 0,
      cancellationPolicySnapshot: 'Moderate' as const,
      roomAccessCode: '8420#',
      keyShareStatus: 'unlocked' as const,
      keySharedAt: new Date('2026-12-06T08:00:00Z'),
      reviewed: false,
      paymentMethod: 'Offline' as const,
      providerOrderId: 'order_walkin_RV7721',
      providerPaymentId: 'pay_walkin_OFF_7721',
    },
  ];

  const bookingMap = new Map<string, InstanceType<typeof BookingModel>>();
  for (const item of seedBookings) {
    const {
      paymentMethod,
      providerOrderId,
      providerPaymentId,
      providerRefundId,
      forcedAttemptStatus,
      ...bookingDoc
    } = item as typeof item & {
      forcedAttemptStatus?: 'failed' | 'pending' | 'created' | 'captured' | 'refunded';
    };
    let booking = await BookingModel.findOne({ reference: item.reference });
    if (!booking) {
      booking = await BookingModel.create(bookingDoc);
      if (paymentMethod && providerOrderId) {
        const attempt = await PaymentAttemptModel.create({
          bookingId: booking._id,
          bookingReference: booking.reference,
          guestUserId: booking.guestUserId,
          hostUserId: booking.hostUserId,
          method: paymentMethod,
          providerOrderId,
          providerPaymentId,
          providerRefundId,
          status:
            forcedAttemptStatus ||
            (booking.paymentStatus === 'refunded' ? 'refunded' : 'captured'),
          grossAmountPaise: booking.grossAmountPaise,
          commissionPaise: booking.commissionPaise,
          gatewayFeePaise: booking.gatewayFeePaise,
          hostPayablePaise: booking.hostPayablePaise,
          refundAmountPaise: booking.refundAmountPaise,
          refundStatus: booking.refundStatus,
          settlementStatus: booking.settlementStatus,
          isDemo: true,
        });
        if (booking.paymentStatus === 'captured') {
          await CommissionLedgerModel.create([
            {
              bookingId: booking._id,
              bookingReference: booking.reference,
              entryType: 'capture',
              amountPaise: booking.grossAmountPaise,
              note: 'Seeded Razorpay Demo capture',
            },
            ...(booking.commissionPaise > 0
              ? [
                  {
                    bookingId: booking._id,
                    bookingReference: booking.reference,
                    entryType: 'commission' as const,
                    amountPaise: booking.commissionPaise,
                    note: 'Platform commission allocation',
                  },
                ]
              : []),
            {
              bookingId: booking._id,
              bookingReference: booking.reference,
              entryType: booking.settlementStatus === 'settled' ? 'settlement' : 'host_payable',
              amountPaise: booking.hostPayablePaise,
              note:
                booking.settlementStatus === 'settled'
                  ? 'Settled to Owner bank account'
                  : 'Allocated host payable (held 8h after checkout)',
            },
          ]);
        }
        if (booking.paymentStatus === 'refunded' && booking.refundAmountPaise > 0) {
          await RefundRecordModel.create({
            bookingId: booking._id,
            paymentAttemptId: attempt._id,
            amountPaise: booking.refundAmountPaise,
            status: 'processed',
            policyReason: `${booking.cancellationPolicySnapshot} cancellation policy`,
            providerRefundId: providerRefundId || `rfnd_seed_${booking.reference}`,
          });
          await CommissionLedgerModel.create({
            bookingId: booking._id,
            bookingReference: booking.reference,
            entryType: 'refund',
            amountPaise: -booking.refundAmountPaise,
            note: 'Full refund under Flexible cancellation policy',
          });
        }
      }
      if (booking.status === 'checked_out' && booking.settlementStatus === 'held') {
        await SettlementJobModel.updateOne(
          { bookingId: booking._id },
          {
            $setOnInsert: {
              bookingId: booking._id,
              hostProfileId: booking.hostProfileId,
              idempotencyKey: `settle_${booking._id}_${booking.reference}`,
              eligibleAt: booking.settlementEligibleAt || new Date(Date.now() + 6 * 60 * 60 * 1000),
              status: 'scheduled',
            },
          },
          { upsert: true }
        );
      }
      if (
        ['confirmed', 'awaiting_host_approval', 'awaiting_payment', 'checked_in'].includes(
          booking.status
        )
      ) {
        const start = new Date(`${booking.checkInDate}T00:00:00Z`);
        const end = new Date(`${booking.checkOutDate}T00:00:00Z`);
        const cur = new Date(start);
        while (cur < end) {
          const d = cur.toISOString().slice(0, 10);
          await AvailabilityDayModel.updateOne(
            { unitId: booking.unitId, date: d },
            {
              $setOnInsert: {
                apartmentId: booking.apartmentId,
                unitId: booking.unitId,
                date: d,
                state:
                  booking.status === 'confirmed' || booking.status === 'checked_in'
                    ? 'booked'
                    : 'held',
                bookingId: booking._id,
                holdExpiresAt: booking.holdExpiresAt,
              },
            },
            { upsert: true }
          );
          cur.setUTCDate(cur.getUTCDate() + 1);
        }
      }
    }
    bookingMap.set(item.reference, booking);
    if (booking.paymentStatus === 'refunded' && booking.refundAmountPaise > 0) {
      const attempt = await PaymentAttemptModel.findOne({ bookingId: booking._id }).lean();
      if (attempt) {
        const existingRf = await RefundRecordModel.countDocuments({ bookingId: booking._id });
        if (existingRf === 0) {
          await RefundRecordModel.create({
            bookingId: booking._id,
            paymentAttemptId: attempt._id,
            amountPaise: booking.refundAmountPaise,
            status: 'processed',
            policyReason: `${booking.cancellationPolicySnapshot} cancellation policy`,
            providerRefundId: attempt.providerRefundId || `rfnd_seed_${booking.reference}`,
          });
        }
      }
    }
    if (booking.status === 'checked_out' && booking.settlementStatus === 'held') {
      await SettlementJobModel.updateOne(
        { bookingId: booking._id },
        {
          $setOnInsert: {
            bookingId: booking._id,
            hostProfileId: booking.hostProfileId,
            idempotencyKey: `settle_${booking._id}_${booking.reference}`,
            eligibleAt: booking.settlementEligibleAt || new Date(Date.now() + 6 * 60 * 60 * 1000),
            status: 'scheduled',
          },
        },
        { upsert: true }
      );
    }
  }

  // Seed Reviews (idempotent by bookingId)
  const b981 = bookingMap.get('RV-2026-0981');
  const b1002 = bookingMap.get('RV-2026-1002');
  const b1015 = bookingMap.get('RV-2026-1015');
  if (b981) {
    await ReviewModel.updateOne(
      { bookingId: b981._id },
      {
        $setOnInsert: {
          apartmentId: cedar._id,
          bookingId: b981._id,
          guestUserId: guest._id,
          guestName: guest.name,
          rating: 5,
          categories: { cleanliness: 5, checkIn: 5, communication: 5, wifiAndAccuracy: 5 },
          comment:
            'Spotless loft, super fast Wi-Fi for Zoom calls, and the keyless door code made midnight arrival effortless.',
          photos: [
            'https://images.unsplash.com/photo-1502672260266-1c1ef2d93688?auto=format&fit=crop&w=900&q=80',
          ],
          hostReply: 'Thank you Aarav! Wonderful welcoming you back at Cedar Court.',
          hostReplyUpdatedAt: new Date('2026-09-16T10:00:00Z'),
        },
      },
      { upsert: true }
    );
  }
  if (b1002) {
    await ReviewModel.updateOne(
      { bookingId: b1002._id },
      {
        $setOnInsert: {
          apartmentId: cedar._id,
          bookingId: b1002._id,
          guestUserId: guest._id,
          guestName: guest.name,
          rating: 5,
          categories: { cleanliness: 5, checkIn: 5, communication: 5, wifiAndAccuracy: 4 },
          comment:
            'Walking distance to great coffee spots on 12th Main. The balcony greenery is even nicer in person.',
        },
      },
      { upsert: true }
    );
  }
  if (b1015) {
    await ReviewModel.updateOne(
      { bookingId: b1015._id },
      {
        $setOnInsert: {
          apartmentId: assagao._id,
          bookingId: b1015._id,
          guestUserId: guest._id,
          guestName: guest.name,
          rating: 3,
          categories: { cleanliness: 4, checkIn: 3, communication: 3, wifiAndAccuracy: 3 },
          comment:
            'Tropical courtyard is gorgeous, though Wi-Fi dipped during the late afternoon storm.',
          reported: true,
          reportReason: 'Host flagged ISP outage outside property control for Admin review',
        },
      },
      { upsert: true }
    );
  }

  // Seed Wishlist & Collections for Guest 1 and Guest 2
  await WishlistModel.updateOne(
    { userId: guest._id },
    {
      $setOnInsert: {
        userId: guest._id,
        savedApartmentIds: [cedar._id, assagao._id, pune._id],
        collections: [
          { name: 'Workation Picks', apartmentIds: [cedar._id, pune._id] },
          { name: 'Weekend Escapes', apartmentIds: [assagao._id] },
        ],
      },
    },
    { upsert: true }
  );
  await WishlistModel.updateOne(
    { userId: guest2._id },
    {
      $setOnInsert: {
        userId: guest2._id,
        savedApartmentIds: [bandra._id, cedar._id],
        collections: [{ name: 'Mumbai & Bengaluru Stays', apartmentIds: [bandra._id, cedar._id] }],
      },
    },
    { upsert: true }
  );

  // Seed Conversations & Messages (idempotent by apartmentId+guestUserId+hostUserId)
  const existingConvCount = await ConversationModel.countDocuments({ guestUserId: guest._id });
  if (existingConvCount === 0) {
    const c1 = await ConversationModel.create({
      apartmentId: cedar._id,
      bookingReference: 'RV-2026-1042',
      guestUserId: guest._id,
      hostUserId: hostUser._id,
      unreadForGuest: 1,
      unreadForHost: 0,
      lastMessageAt: new Date(),
    });
    await MessageModel.create([
      {
        conversationId: c1._id,
        senderUserId: guest._id,
        senderRole: 'guest',
        text: 'Hi Meera! Looking forward to my stay. Is early bag drop at 12:30 PM okay?',
        read: true,
      },
      {
        conversationId: c1._id,
        senderUserId: hostUser._id,
        senderRole: 'host',
        text: 'Hi Aarav! Yes, housekeeping finishes Unit 301 by noon, so you can drop bags at 12:30 PM.',
        read: false,
      },
    ]);

    const c2 = await ConversationModel.create({
      apartmentId: assagao._id,
      bookingReference: 'RV-2026-1015',
      guestUserId: guest._id,
      hostUserId: host2User._id,
      unreadForGuest: 0,
      unreadForHost: 0,
      lastMessageAt: new Date(Date.now() - 86400000),
    });
    await MessageModel.create([
      {
        conversationId: c2._id,
        senderUserId: guest._id,
        senderRole: 'guest',
        text: 'Checked out cleanly and left the lockbox key inside. Thanks for a wonderful stay!',
        read: true,
      },
      {
        conversationId: c2._id,
        senderUserId: host2User._id,
        senderRole: 'host',
        text: 'Thank you Aarav! Safe travels back to Bengaluru.',
        read: true,
      },
    ]);
  }

  // Seed Notifications for Guest 1 (idempotent)
  const existingNotifCount = await NotificationModel.countDocuments({
    userId: guest._id,
    recipientRole: 'guest',
  });
  if (existingNotifCount === 0) {
    await NotificationModel.create([
      {
        userId: guest._id,
        recipientRole: 'guest',
        category: 'message',
        title: 'New message from Meera Nair',
        body: 'Early bag drop at 12:30 PM confirmed for The Cedar Canopy Loft.',
        deepLink: '/(guest)/(tabs)/messages',
        read: false,
      },
      {
        userId: guest._id,
        recipientRole: 'guest',
        category: 'payment',
        title: 'Payment verified • RV-2026-1042',
        body: '₹10,600 captured via Razorpay Demo UPI. Check-in guide unlocked.',
        deepLink: '/(guest)/(tabs)/bookings',
        read: false,
      },
      {
        userId: guest._id,
        recipientRole: 'guest',
        category: 'offer',
        title: 'Long-stay savings in Indiranagar',
        body: 'Save 12% on 7+ night stays at verified Bistro & Bed lofts.',
        deepLink: '/(guest)/search',
        read: true,
      },
    ]);
  }

  // Seed Notifications for Host 1 & Host 2 (idempotent)
  const existingHostNotifCount = await NotificationModel.countDocuments({
    userId: hostUser._id,
    recipientRole: 'host',
  });
  if (existingHostNotifCount === 0) {
    await NotificationModel.create([
      {
        userId: hostUser._id,
        recipientRole: 'host',
        category: 'booking',
        title: 'New Booking Request • RV-2026-1038',
        body: 'Aarav Kulkarni requested Bandra Pali Boutique Studio (2026-12-19 → 2026-12-21). Approve or decline.',
        deepLink: '/(host)/(tabs)/bookings',
        read: false,
      },
      {
        userId: hostUser._id,
        recipientRole: 'host',
        category: 'payout',
        title: '8h Admin Escrow Timer Active • RV-2026-1029',
        body: '₹9,000 net payout for Riya Deshpande releases from Admin Escrow after Checkout + 8h.',
        deepLink: '/(host)/earnings',
        read: false,
      },
      {
        userId: host2User._id,
        recipientRole: 'host',
        category: 'booking',
        title: 'Active In-House Guest • RV-2026-1033',
        body: 'Riya Deshpande checked in at Fort Kochi Heritage Veranda (Door Code 5621# unlocked).',
        deepLink: '/(host)/(tabs)/bookings',
        read: false,
      },
    ]);
  }

  return { guest, guest2, hostUser, hostProfile, host2User, host2Profile };
}

if (require.main === module) {
  mongoose
    .connect(env.mongoUri)
    .then(async () => {
      await seedDatabase();
      console.log('[Roamverly Seed] Seeded Admin, Guests, Hosts, Apartments, Bookings, Reviews, Wishlists, Conversations & Notifications');
      await mongoose.disconnect();
    })
    .catch((err) => {
      console.error('[Roamverly Seed] Error:', err);
      process.exit(1);
    });
}
