# Roamverly – Apartment Booking, Host & Management Mobile Application

**Development master prompt | Two alternative packages**

Brand: **Roamverly** (pronounced roam-ver-lee). Tagline: **Find your place, wherever you go.** Create a distinctive original wordmark and app icon; use the brand throughout screen titles, application metadata, demo emails and documentation. Treat the name as provisional until trademark, domain and app-store clearance.

## Select development package before implementation
- **Option 1 – Initial MVP:** INR 50,000 total development; 60 calendar days proposed. Guest and Host are the primary roles; Admin has read-only payment access. Implement the common scope below.
- **Option 2 – Full marketplace:** INR 1,50,000 total development (not an additional INR 1,50,000). Includes Option 1 and the expanded modules in Section 8 below. Timeline to be agreed.
- Default to Option 1 unless the client explicitly approves Option 2. Do not silently mix the packages. Third-party costs are separate. The quotation defines the scope, not an exact clone of an existing platform.

## Objective and scope
Build an apartment booking marketplace for Android and iOS, focusing on the Guest and Host experiences. Admin is a secure, read-only payment viewer only. For Option 1, this replaces earlier full Admin instructions. Do not build Admin approval, listing, user, booking, commission editing, payout control, support, reporting or settings modules unless Option 2 is selected.

Use the previously supplied 51-screen Guest prototype, mobile screenshots, navigation guide and revised quotation PDF as functional references. They may contain earlier branding; replace it completely with Roamverly, including example logos and user-visible text. Do not copy another company's branding or use screenshot backgrounds. Create original reusable components and actual navigation. Combine closely related actions into forms, bottom sheets or dialogs where practical rather than producing hundreds of separate screens.

First produce a clickable React Native UI with fictional sample data and role-specific demo login for client approval. Then connect the approved UI to working APIs and persistent database records. Demo operations must be clearly labelled and isolated from production.

## Technology and visual design
- React Native Expo, TypeScript, Expo Router, TanStack Query, Axios, React Hook Form, Zod, SecureStore, Expo Notifications, Expo Image, React Native Maps and Socket.IO client.
- Node.js, Express, MongoDB Atlas with Mongoose, JWT access and refresh tokens, Socket.IO and persistent background job processing on DigitalOcean. Use a durable scheduler with recovery after restart; Redis/BullMQ may be used where needed and resource capacity permits.
- Razorpay Test Mode for payments and an explicitly labelled mock settlement adapter until Route capabilities are available. Brevo HTTPS Email API for login OTP and transactional emails (no SMS), Google Maps, Cloudinary for property images and attachments, Expo push notifications.
- Original brand: Deep Navy #14213D, Warm Gold #E9A23B, Ivory #F8F7F2, White #FFFFFF, Charcoal #182230. Use readable typography, accessible contrast, consistent spacing and original logo.
- Support Android/iOS safe areas, notch and system navigation, hardware back and swipe-back, responsive small and large screen layouts, keyboard avoidance, scroll-to-focused-input, OTP autofill where supported, numeric/date/email input types and a chat composer above the keyboard. Provide loading, empty, offline and error states. Use Expo development builds/EAS for native SDKs when required.

## 1. Guest application
Navigation: Explore | Saved | Bookings | Messages | Profile. Notification bell opens the notification list. Guest can apply to become a Host with the same account.

| Module | Features |
|---|---|
| G01 Authentication | Welcome, email login/registration, email OTP, profile creation, logout and host onboarding entry. |
| G02 Discovery | Featured apartments, categories, photos, offers, ratings, location, nightly pricing and host details. |
| G03 Search | Destination, date range, adults/children/rooms, price, property type, amenities, host rating, availability, instant-booking filter, list/map view. |
| G04 Apartment details | Photos/gallery, description, approximate map, rooms, bedrooms, bathrooms, capacity, amenities, host profile, reviews, house rules, cancellation terms, check-in/out time, reserve and contact host. |
| G05 Saved | Add/remove favourites, collections and saved property details. |
| G06 Booking | Select apartment/unit category, dates, guests, special requests, promo code, price breakdown and policy acknowledgement; instant booking or request to book. |
| G07 Payment | Supported Razorpay UPI/card/net banking checkout, pending/success/failure, retry and verified confirmation. |
| G08 My bookings | Upcoming/current/completed/cancelled, booking details, date/guest changes, cancellation, check-in guide, receipt, refund status. |
| G09 Payment history | Transaction list, booking reference, amount/date/method/status, guest fees if applicable, receipt and refund details. |
| G10 Messaging | Guest-host chat before/after booking, attachments, read status, timestamps and unread counts. Platform support via contact information in Option 1; in-app support tickets in Option 2. |
| G11 Notifications | Booking requests/responses, payment, cancellation, refunds, stay reminders, messages and opted-in offers, with deep links. |
| G12 Reviews/profile | Rate completed stays; edit account, saved items, trips, payments, preferences, support contact, privacy/terms, become a Host and account deletion. |

Guest journey: Login → Explore → Search → Dates/guests → Results → Apartment details → Reserve → Booking summary → Guest information → Pay → Verified confirmation → My bookings → Manage booking → Check-in guide / Host chat / Payment receipt / Change / Cancel / Review as allowed by booking status.

## 2. Host application
Navigation: Dashboard | Listings | Calendar | Bookings | More (Earnings, Messages, Profile). Host access is scoped to the host's own listings, inventory, guests and financial records.

| Module | Features |
|---|---|
| H01 Registration | Host profile, contact information, photo, address, description, required verification and provider-linked bank/payout account; verification status. |
| H02 Dashboard | Listings, arrivals/departures, upcoming/current guests, earnings, held payouts, unread messages and reviews. |
| H03 Listings | Add/edit apartment, category, building/floor/unit, address/map, capacity, bedrooms/bathrooms, photos, amenities, rules, timings, cancellation policy, publish/pause eligible listings. |
| H04 Units | Host → property → building/category → physical apartment units → booking mapping; assign units to reservations. |
| H05 Calendar & pricing | Available/booked/blocked dates, maintenance blocks, base/weekend/seasonal rates, cleaning fees, optional deposit, discounts, min/max stay and advance notice. |
| H06 Booking management | Own booking list, search/filter, accept/decline requests, guest/payment details, permitted offline bookings, assignment, modifications, cancellation and no-show handling. |
| H07 Guest stay | Check-in instructions, verify arrival and departure, current guests and contact guest. |
| H08 Earnings | Booking-wise gross amount, platform commission, deductions, host net, held/eligible/processing/settled/failed payouts, release time, payout history and statements. |
| H09 Messages/notifications | Real-time booking-linked chats, verification, bookings, payments, cancellations and payout updates. |
| H10 Reviews/account | View/reply/report reviews, rating summary, profile, payout account status and external support contact. |

Host flow: Apply as Host → Complete profile and provider verification → Eligible Host dashboard → Create property and units → Set photos, amenities, rules, rates and dates → Publish when eligible → Receive booking → Confirm or decline requests → Assign unit → Verify check-in/out → View automatic payout status.

For Option 1, no Admin approval screens are included. Use controlled host onboarding and provider verification where required. Backend validation and publication eligibility checks must prevent unauthorized listings; required manual reviews may be handled through secure operational processes outside the app. Do not introduce a new Admin UI to implement those processes.

## 3. Admin — payment view only (Option 1)
Implement a provisioned Admin login and two main views: Payments overview/list and Payment details. Show collections, paid/pending/failed transactions, commission, host payable, held funds, settlement/refund status and basic read-only filters. Details show booking reference, guest/host reference, amounts, gateway/Route fees, release eligibility and provider references. Restrict all Admin routes and APIs to authorized read-only access. Do not show buttons to approve hosts, manage listings, modify bookings, change commission, release or retry payouts, approve refunds, resolve disputes, edit settings or generate reports. Defer the full Admin module unless Option 2 is explicitly approved.

## 4. Booking and payment workflow
- Backend calculates quotations, validates capacity and availability, uses atomic date-based inventory holds and transactions to prevent double bookings. Treat check-out as exclusive. Expire holds safely; handle late payment events without double booking.
- Instant booking: secure inventory → create payment order → verify captured payment through provider signature/status and webhooks → confirm reservation.
- Request to book: hold availability within a configured deadline → notify Host → Host accepts/declines → accepted Guest pays within deadline → verified confirmation. Release expired/declined requests.
- Guest or Host can request changes/cancellations under policy. Compute refunds on server, preserve original booking until changes commit, notify both sides, and process eligible refunds automatically. For Option 1, route exceptions to authorized operations/provider outside the app; no Admin action buttons. For Option 2, use authorized Admin exception workflows.
- Keep separate booking, payment, refund and settlement states. Check-in/out must record verified actual timestamps and prevent unauthorized or duplicate actions. Support no-show and missing verification exceptions through external operational procedures.

## 5. Commission and automated host settlement
Collect money using the platform's Razorpay merchant account and approved Route linked-account arrangements, not informal custody in a normal bank account. Initial proposed fixed commission INR 1,000 per booking, with INR 0 supported through protected backend configuration. No Admin UI to change it in Option 1; Option 2 adds authorized configuration. Snapshot commission and policy at confirmation; do not silently change confirmed bookings. Use integer paise, cap commission at eligible booking amount, and record fee allocation and refunds in an auditable ledger.

Example: Guest pays INR 10,000; commission INR 1,000; host payable INR 9,000. If commission is INR 0, host payable INR 10,000 before other agreed deductions. If platform bears fees, zero commission may cause a loss and requires an approved funding arrangement.

After verified check-out, wait eight hours; then initiate eligible host settlement. Example: 11 AM checkout → 7 PM eligibility. Check captured payment, verified linked account, blocking disputes/refunds, hold status and previous release before submitting. Use persistent jobs, atomic state transitions, idempotency, recovery scans and provider reconciliation. Do not retry an uncertain transfer blindly. Only mark settled after provider confirmation; eight hours is not a guaranteed bank-credit time. No mobile timer. No manual Admin payout button in Option 1. In mock mode simulate holds, clock advancement, success/failure and refunds without moving money. Live Route, KYC, hold duration and actual fees/limits must be confirmed with Razorpay before launch.

## 6. Data and API structure
Use collections for users/roles/sessions/OTP, host profiles and linked accounts, apartments/types/units/images/amenities, availability/pricing/holds, bookings/guests/assignments/status history, payment attempts/webhooks/refunds, commission snapshots/ledger/settlements, wishlists, reviews, conversations/messages, notifications/device tokens and audit logs. Add indexes, uniqueness constraints, timestamps, retention rules and resource ownership checks. Use a MongoDB replica set for transactions. Protect documents and financial details; store provider references rather than raw cards or bank credentials where possible.

Build versioned REST APIs for email auth, profile/role switching, host onboarding, listing and unit CRUD, availability/prices, search, booking quote/create/change/cancel, check-in/out, payment order/verification/webhooks/history/receipts/refund status, host earnings/settlements, wishlists, reviews, chats and notifications. For Option 1, Admin exposes only login and GET payment overview/list/details endpoints. No Admin mutation endpoints for deferred modules. Validate data, enforce role and ownership server-side, paginate lists, provide consistent errors and secure private files.

## 7. Delivery and acceptance
Use a monorepo with mobile/, backend/, references/ and documentation/. Deliver source code, reusable design system, UI navigation, REST API documentation/Postman collection, Mongoose schemas/indexes, fictional seed data, environment examples, background jobs, tests, setup/deployment instructions and Android/iOS build guidance. Create a screen matrix mapping role, screen, route, action, destination, API, permissions and status. All essential buttons must work. Test guest and host isolation, concurrent booking attempts, expired OTP, duplicate webhooks, payment failure, refund and checkout+8-hour payout (including worker restart and dispute hold), chat notifications/deep links and device keyboard behavior. For Option 1, confirm that Admin cannot mutate records. Test on actual devices before claiming production readiness.

Project quotation: INR 50,000 one-time development for the approved MVP, proposed 60 calendar days after scope approval and required inputs. Plan: days 1–10 UI/navigation approval; 11–25 auth, listings and search; 26–40 bookings, inventory and payments; 41–50 chat, notifications, host earnings and read-only Admin payments; 51–60 integration, testing and handover. This is a proposed target, subject to scope and external dependencies; store review and provider approval times are excluded. Third-party costs are separate (base first-year estimate INR 35,780 in revised quotation, excluding usage, taxes and transaction fees). Do not expand to a full marketplace Admin panel without Option 2 approval.


## 8. Option 2 – Expanded marketplace (only if selected)
Implement all common Guest and Host modules above, retaining the original brand, email OTP and financial safety requirements. For Option 2, the Admin read-only restriction is superseded only for the explicitly authorized modules below.

### Additional Guest modules
| Module | Features |
|---|---|
| Advanced discovery | Personalized recommendations, recent searches and browsing history, interactive map/list with price pins, richer filters and sorting. |
| Account and travel | Google/Apple sign-in, identity verification, saved travellers, shared wishlists, multi-unit reservations, language and currency display. |
| Trip management | Reservation change requests, extensions, updated price quotations, QR/OTP check-in verification, automated arrival/departure reminders, trip itinerary. |
| Payments and support | Provider-approved saved payment references, detailed invoices, partial refund tracking, support tickets, complaints/dispute tracking and richer review tools. |
| Experiences and services | Browse host-provided activities and optional services, availability/time slots, booking, payment and related reservations for approved categories. |

### Additional Host modules
| Module | Features |
|---|---|
| Onboarding and listing | Guided identity/document verification, application and approval status, Admin approval workflow, listing drafts, photo ordering, approval history and listing quality checks. Collect legal/contact information, mobile number as contact only, email, photo, address, description and provider-linked payout details. |
| Co-host and staff | Invite staff, manage property-scoped permissions and authorized action history; manage multiple properties. |
| Advanced availability | Bulk calendar/rate editing, iCal import/export, configurable booking windows, promotions, long-stay discounts. |
| Stay operations | Arrival/departure dashboard, unit assignment enhancements, verified check-in/out, automated message templates, modification and no-show workflows. |
| Earnings and growth | Detailed statements, occupancy/performance analytics, guest ratings, review replies, payout exceptions and dispute submissions, experiences/services management where enabled. |

### Full Admin application
Navigation: Dashboard | Approvals | Bookings | Finance | More (Users, Listings, Reports, Support, Settings). Provision Admin securely; never permit public Admin registration. Use additional authentication for sensitive actions, role permissions and audit history.

| Module | Features |
|---|---|
| Dashboard | Guest and host counts, approval queues, apartments/occupancy, arrivals/departures, upcoming bookings, platform revenue, host payouts, pending refunds and disputes. |
| Guest and host management | Search guests and hosts, profiles, booking/payment history, review applications/documents, approve/reject/request changes, suspend/reactivate accounts, view listings/earnings/payout status and support history. |
| Listing management | View/edit listings, review photos/documents, approve/reject/request corrections, suspend/remove, reported listing moderation, category/amenity/location masters. |
| Booking operations | Search/filter all bookings by dates/host/guest/status; view guest, host and payment details, permitted offline/walk-in bookings, unit assignment, modifications, cancellations, check-in/out exceptions and no-show management. |
| Payments and commissions | Successful/pending/failed payment history, platform fees, host commissions, settlement references, held and completed payouts, refund requests and completed refunds; configure fixed, percentage or zero commission, host/property overrides, approved fee/tax and refund settings and settlement schedule. |
| Payout and refund controls | Review settlement holds, authorized release/retry only after reconciliation, eligible refunds, ledger entries and provider reconciliation. Preserve financial snapshots and audit every adjustment. |
| Customer and support management | Respond to guest and host support requests; track tickets, complaints, disputes and resolutions; review moderation. |
| Reports | Daily/monthly bookings, occupancy, availability, check-in/out, booking revenue, platform commission, host earnings/payouts, transactions, cancellations, refunds, registrations and approvals; agreed Excel/PDF exports. |
| Platform settings | Coupons/promotions, notification templates, announcements, application settings, role permissions and administrative audit logs. |

Admin approval workflow: host submits verification → Admin reviews → approve/reject/request changes → host notified → host submits listing → Admin reviews when required → approved active listing appears in guest search. Keep payment-provider verification separate from internal approval.

### Expanded booking and financial states
Keep independent booking, payment, refund, payout and dispute statuses. Booking states include awaiting host approval, awaiting payment, confirmed, checked in, checked out, completed, rejected, expired, cancelled by guest/host/admin and no-show. Payment states include created, pending, authorized, captured/paid, failed, partially refunded and refunded. Refund and payout states include pending, processing, completed/settled, failed and held as applicable. Represent disputes independently. Notify affected parties on changes; deep-link to the appropriate record.

### Additional data and APIs
Extend the common collections with guest profiles/saved travellers, host documents and verification history, listing approvals, staff/property mappings, permissions, support tickets/messages, disputes/evidence/history, experiences/service slots/reservations, coupon redemptions, notification templates, settlement policies/attempts/holds, reconciliation and reporting. Add authorized Admin endpoints for approvals, users, listings, bookings, settings, commission, payouts, refunds, support and reports. Apply server-side ownership and permissions, validation, private document access and audit logs.

### Prototype and development acceptance for Option 2
First deliver a role-wise clickable prototype using fictional data for host/listing approval, bookings, payments, refunds, earnings, payout, support and notifications. Add full Admin demo navigation only for Option 2. Use simulated operations explicitly labelled demo. After approval implement the corresponding Node.js APIs, MongoDB persistence, provider integrations and tested Android/iOS builds. Include separate screen/route/action coverage, API and data mapping, tests of permissions, concurrent reservations, duplicate payment events, settlement holds and dispute handling. Do not claim live settlements without provider approval or promise unlisted feature parity with another product.

## 9. Commercial and delivery boundaries
Option 1: INR 50,000 development; proposed 60-day delivery after scope approval and required inputs. Option 2: INR 1,50,000 total development; delivery schedule agreed after expanded scope approval. Both use the first-year service reference baseline INR 35,780, with increased usage possible for Option 2. Indicative first-year totals: INR 85,780 and INR 1,85,780 respectively. Third-party charges, applicable taxes, gateway/Route transaction fees, maintenance and extra usage are separate. No paid subscription is assumed for the standard gateway. Provider approval, actual fees and app-store review are external dependencies. Use Brevo email OTP, not SMS. Retain original screenshots only as functional references; no old branding in the released app.
