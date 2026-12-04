# Roamverly — Full End-to-End Flow, Commission Rules & Connected Data Map

**Package:** Option 1 – Initial MVP  
**Roles:** Guest, Host (upgradable from Guest), Read-Only Admin Payment Viewer  
**Default Mode:** `demo` (`EXPO_PUBLIC_APP_MODE` defaults to `'demo'` in [AppStateContext.tsx](../mobile/src/store/AppStateContext.tsx))

---

## 1. End-to-End Cross-Role Flow

All three roles share a single live in-memory state provider ([AppStateContext.tsx](../mobile/src/store/AppStateContext.tsx)) seeded from [seed.ts](../mobile/src/data/seed.ts). Any action performed by **Guest**, **Host**, or **Registration/Onboarding** immediately updates the shared `apartments`, `bookings`, `payments`, `reviews`, `conversations`, `notifications`, `collections`, and `savedIds` state—so switching roles via the `DemoBanner` **Switch** button or role toggles reflects every change immediately.

```mermaid
flowchart LR
  Auth["Auth & Onboarding<br/>/(auth)/welcome, login, profile-setup"] -->|"Demo Guest or Email OTP"| GuestExplore["Guest Discovery & Search<br/>explore, search, listing/[id]"]
  Auth -->|"Demo Host or Guest+Host"| HostDash["Host Workspace<br/>dashboard, listings, units, calendar"]
  Auth -->|"Demo Admin"| AdminList["Admin Read-Only Payments<br/>/(admin)/payments"]

  GuestExplore -->|"Select unit, dates, promo ROAM500"| GuestBook["Booking Summary<br/>/(guest)/book/[id]"]
  GuestBook -->|"Instant Book"| Checkout["Razorpay Demo Checkout<br/>/(guest)/payment/[bookingId]"]
  GuestBook -->|"Request to Book"| HostBookingOps["Host Booking Ops<br/>/(host)/booking/[id]"]
  HostBookingOps -->|"Accept Request -> Guest Notified"| Checkout

  Checkout -->|"Captured Payment<br/>Locks Calendar Dates"| GuestTrip["Booking Detail & Stay Guide<br/>/(guest)/booking/[id]"]
  Checkout -->|"Creates PaymentTransaction"| AdminList
  GuestTrip -->|"Check-In & Check-Out (+8h)"| HostBookingOps
  HostBookingOps -->|"Verify Check-Out -> +8h Timer"| HostEarnings["Host Earnings & Settlements<br/>/(host)/earnings"]
  HostEarnings -->|"Demo +8h Settle -> Route Transfer ID"| AdminDetail["Admin Payment & Audit Detail<br/>/(admin)/payment/[id]"]
  GuestTrip -->|"Rate & Review after Check-Out"| HostReviews["Host Reviews & Replies<br/>/(host)/reviews"]
```

---

## 2. Navigation Architecture (Expo Router SDK 58)

Both `(guest)` and `(host)` separate bottom tab bars from pushed stack screens so hidden routes never redirect back to the first tab:
- **Root Stack ([_layout.tsx](../mobile/app/_layout.tsx)):** Routes `(auth)`, `(guest)`, `(host)`, and `(admin)`.
- **Guest ([`/(guest)/_layout.tsx`](../mobile/app/(guest)/_layout.tsx) + [`/(guest)/(tabs)/_layout.tsx`](../mobile/app/(guest)/(tabs)/_layout.tsx)):**
  - Bottom Tabs (`<Tabs backBehavior="history">`): `explore`, `saved`, `bookings`, `messages`, `profile`
  - Stack Screens (`<Stack>`): `search`, `listing/[id]`, `book/[id]`, `payment/[bookingId]`, `booking/[id]`, `payments`, `chat/[id]`, `notifications`
- **Host ([`/(host)/_layout.tsx`](../mobile/app/(host)/_layout.tsx) + [`/(host)/(tabs)/_layout.tsx`](../mobile/app/(host)/(tabs)/_layout.tsx)):**
  - Bottom Tabs (`<Tabs backBehavior="history">`): `dashboard`, `listings`, `calendar`, `bookings`, `more`
  - Stack Screens (`<Stack>`): `listing-form`, `units`, `booking/[id]`, `earnings`, `messages`, `chat/[id]`, `notifications`, `reviews`
- **Admin ([`/(admin)/_layout.tsx`](../mobile/app/(admin)/_layout.tsx)):** `<Stack>` containing `payments` and `payment/[id]`.

---

## 3. Commission & Financial Linking (Who Sees Commission)

Configured in [tokens.ts](../mobile/src/theme/tokens.ts) (`BrandMeta.commissionFixedPaise = 100000`, i.e., **₹1,000 fixed per booking**) and toggleable to **₹0** via `zeroCommissionDemo` in [AppStateContext.tsx](../mobile/src/store/AppStateContext.tsx):

| Role | Sees Commission? | Exact Screens & Fields Displayed |
|---|---|---|
| **Guest** | **No** (Guest pays booking total only; `Guest Service Fee: ₹0 (Included)`) | `book/[id]`, `payment/[bookingId]`, `booking/[id]`, `payments` show nightly subtotal, cleaning fee, promo/long-stay discount, total paid, and policy refund amounts. |
| **Host** | **Yes** (Full gross, commission, and net payable breakdown) | `/(host)/dashboard` (total commission deducted & active rate), `/(host)/booking/[id]` (`Guest Paid (Gross)`, `-Platform Commission`, `Host Payable (Net)`), and `/(host)/earnings` (`Gross Collected`, `-Commission`, `Held (8h Window)`, `Settled`, plus `Demo Config: ₹0 Commission Mode` switch for new bookings). |
| **Admin (Read-Only)** | **Yes** (Full ledger & audit breakdown; zero mutation buttons) | `/(admin)/payments` (KPI `Platform Commission` total + per-card `Commission` & `Host Net`) and `/(admin)/payment/[id]` (`Gross Collected`, `Platform Commission Snapshot`, `Gateway / Route Fee Est.`, `Host Payable`, `Refund Amount`). |

**Refund & Cancellation Sync (`cancelGuestBooking`):**
- **Flexible policy:** `100%` refund -> `commissionPaise = 0`, `hostPayablePaise = 0`.
- **Moderate policy:** `50%` refund -> `commissionPaise` capped to remaining net, `hostPayablePaise = gross - refund - commission`.
- **Strict policy:** `0%` refund -> `commissionPaise` and `hostPayablePaise` unchanged.
- Automatically updates `bookings`, `payments` (adds `rfnd_demo_*`), releases `calendarOverrides` dates, and sends a cancellation alert to the Host.

---

## 4. Screen-by-Screen Functionality & Connected Data Matrix

### A. Auth & Onboarding (`app/(auth)/`)

| Screen | Route & File | Key UI Buttons & Functionality | Connected Data (`AppStateContext`) & Cross-Screen Impact |
|---|---|---|---|
| **Welcome & Role Entry** | `/(auth)/welcome` ([welcome.tsx](../mobile/app/(auth)/welcome.tsx)) | Mode switch (`Demo Data Mode` / `Live Backend API`), `Continue with Email OTP`, `Demo Guest`, `Demo Host`, `Demo Admin`, `Reset Demo Data to Defaults`. | `loginAsDemoRole` sets `currentUser` (`DEMO_ACCOUNTS`) and `activeRole`; `resetDemoData` restores all seed arrays without restarting the app. |
| **Email OTP Login / Register** | `/(auth)/login` ([login.tsx](../mobile/app/(auth)/login.tsx)) | Email validation (`zod`), `Send 6-Digit Email OTP`, demo OTP `123456`, countdown + `Resend OTP`, `Demo Test: Simulate Expired OTP`, Live fallback `Switch to Demo Mode & Continue`. | In Demo mode forwards `email` to `profile-setup`; in Live mode calls `requestOtpLive` / `verifyOtpLive` and syncs backend data. |
| **Profile Setup** | `/(auth)/profile-setup` ([profile-setup.tsx](../mobile/app/(auth)/profile-setup.tsx)) | Full Name, Home City, optional `Also apply to become a Host` switch + business name, `Finish`. | Calls `loginWithEmailOtp(email, name, city, hostConfig?)` — creates Guest or dual Guest+Host (`roles: ['guest', 'host']`, `hostProfile.id: 'host_01'`) and routes to `/(guest)/explore` or `/(host)/dashboard`. |

---

### B. Guest Role (`app/(guest)/`)

| Screen | Route & File | Key UI Buttons & Functionality | Connected Data & Cross-Role Impact |
|---|---|---|---|
| **Explore** | `/(guest)/explore` ([explore.tsx](../mobile/app/(guest)/(tabs)/explore.tsx)) | `DemoBanner` Switch, Notification bell (unread badge), Search pill & Map shortcut, **Next Trip** shortcut card, Promo banner (`ROAM500`), Category chips (`All`, `Serviced Loft`, `Boutique Studio`, `Family Suite`, `Skyline Penthouse`, `Heritage Home`, `Workation Flat`), Save heart, Apartment cards. | Reads `apartments` (`status === 'published'`), `bookings` (active/upcoming trip), `savedIds`, `notifications`. Toggling heart updates `Saved`; tapping any card opens `listing/[id]`. |
| **Search & Map View** | `/(guest)/search` ([search.tsx](../mobile/app/(guest)/search.tsx)) | `List` / `Map` toggle, keyword search, dynamic city chips, `Filters` toggle (badge count), Sort (`Recommended`, `Price: Low–High`, `Price: High–Low`, `Top Rated`), dates + `2/3/7 Nights` presets, Adults/Children/Min Rooms steppers, Max Price (`₹4,500`, `₹6,500`, `Any Price`), `Instant Booking Only`, `Host Rating 4.8+`, Amenities, Interactive Map price pins + city chips, `Reset Filters`. | Filters published `apartments` against `calendarOverrides` (excludes Host-blocked or already-booked dates). Passes `id`, `checkInDate`, `checkOutDate`, `adults`, `children` to `listing/[id]`. |
| **Room & Stay Details** | `/(guest)/listing/[id]` ([listing/[id].tsx](../mobile/app/(guest)/listing/%5Bid%5D.tsx)) | Photo gallery (`1 / N` + arrows), Save heart, Save/Remove collection strip, Specs grid, **Rooms & Physical Units** selector (`apt.units` showing `Available` / `Selected ✓` / `Maintenance`), **Check Availability & Rates** (dates, presets, guest steppers, live conflict check, itemized nightly/weekend/cleaning/deposit/discount breakdown), `Contact Host`, House Rules & Cancellation Policy, Reviews list, Footer `Reserve Now` / `Request to Book`. | Reads `apartments`, `reviews`, `collections`, `savedIds`. `Contact Host` calls `startConversationWithHost` -> `/(guest)/chat/[id]`. Reserve passes `id`, `unitId`, dates, and guests to `/(guest)/book/[id]`. |
| **Saved & Collections** | `/(guest)/saved` ([saved.tsx](../mobile/app/(guest)/(tabs)/saved.tsx)) | Filter by `All Saved` or custom collection, `+ New Collection` form, Heart icon removes from global `savedIds` or current collection, Apartment cards -> `listing/[id]`. | Reads/mutates `savedIds` & `collections` via `toggleSaved`, `createCollection`, `removeFromCollection`. |
| **Booking Summary & Quote** | `/(guest)/book/[id]` ([book/[id].tsx](../mobile/app/(guest)/book/%5Bid%5D.tsx)) | Edit dates (`2/3/7 Nights` presets), Adults/Children steppers, Preferred Room/Unit selector, Special Requests, Promo code (`ROAM500` Apply/Clear), Price Breakdown, Policy acknowledgement switch, Submit (`Proceed to Pay` or `Submit Request to Book`). | Calls `createBooking` -> creates `BookingRecord` (`awaiting_payment` for Instant, `awaiting_host_approval` for Request), uses `zeroCommissionDemo` for `commissionPaise`, and creates a Host notification. |
| **Razorpay Demo Checkout** | `/(guest)/payment/[bookingId]` ([payment/[bookingId].tsx](../mobile/app/(guest)/payment/%5BbookingId%5D.tsx)) | Select `UPI` / `Card` / `NetBanking`, `Simulate Payment Success`, `Simulate Pending Webhook`, `Simulate Payment Failure & Retry`. | Calls `simulateRazorpayPayment` -> updates booking (`confirmed`), appends `PaymentTransaction` (`captured`/`pending`/`failed`) visible to Admin & Host, locks booked dates on `calendarOverrides`, and notifies Guest. |
| **My Bookings** | `/(guest)/bookings` ([bookings.tsx](../mobile/app/(guest)/(tabs)/bookings.tsx)) | `Receipts` header button -> `/(guest)/payments`, Status tabs with live counts (`Upcoming`, `Current`, `Completed`, `Cancelled`), Booking cards -> `/(guest)/booking/[id]`. | Reads `bookings` scoped to `currentUser`. Reflects bookings created by Guest and status updates triggered by Host. |
| **Booking Detail & Stay Guide** | `/(guest)/booking/[id]` ([booking/[id].tsx](../mobile/app/(guest)/booking/%5Bid%5D.tsx)) | Tappable apartment title -> `listing/[id]`, `Complete Payment`, **Demo Stay Lifecycle Simulator** (simulate Host approval / Check-In / Check-Out), **Verified Check-in Guide** (door code, Wi-Fi, arrival notes when confirmed+), `Message Host`, `Payment Receipt`, `Change Dates`, `Cancel Booking` (with refund preview), `Rate Your Completed Stay` (stars + comment). | `requestGuestBookingChange` recalculates totals, updates `payments`, shifts `calendarOverrides`, and notifies Host. `cancelGuestBooking` processes refund & frees calendar dates. `submitGuestReview` adds review & updates apartment `rating`/`reviewCount` visible on Listing & Host Reviews. |
| **Payment History & Receipts** | `/(guest)/payments` ([payments.tsx](../mobile/app/(guest)/payments.tsx)) | List of Guest transactions, tap to expand Order/Payment refs, `Guest Service Fee: ₹0`, refund status, `View Booking Details` button -> `/(guest)/booking/[id]`. | Reads `payments` scoped to `currentUser`. Shows all captured, pending, failed, and refunded transactions. |
| **Messages & Chat Thread** | `/(guest)/messages` ([messages.tsx](../mobile/app/(guest)/(tabs)/messages.tsx)), `/(guest)/chat/[id]` ([chat/[id].tsx](../mobile/app/(guest)/chat/%5Bid%5D.tsx)) | Thread list with unread badges, expandable Option 1 Support card, Chat composer with sample attachment button, read ticks, simulated Host auto-reply in Demo mode. | Reads/mutates `conversations` (`sendMessage`, `markConversationRead`). Messages sent here appear immediately in Host Inbox (`/(host)/messages`). |
| **Notifications** | `/(guest)/notifications` ([notifications.tsx](../mobile/app/(guest)/notifications.tsx)) | `Mark All Read` button, Tap any alert -> marks read and deep-links to booking, chat, or search. | Reads/mutates `notifications` (`recipientRole === 'guest'`). Receives alerts from Razorpay checkout and Host approval/check-in/check-out. |
| **Profile & Settings** | `/(guest)/profile` ([profile.tsx](../mobile/app/(guest)/(tabs)/profile.tsx)) | `Edit` profile, `Apply to Become a Host` / `Open Host Mode`, shortcuts to Saved / Trips / Payment History, Push & Marketing switches, Privacy & Terms toggle, `Log Out / Switch Demo Role`, `Delete Account`. | `updateProfile`, `becomeHost`, `switchRole('host')` -> transitions seamlessly to `/(host)/dashboard`. |

---

### C. Host Role (`app/(host)/`)

| Screen | Route & File | Key UI Buttons & Functionality | Connected Data & Cross-Role Impact |
|---|---|---|---|
| **Host Dashboard** | `/(host)/dashboard` ([dashboard.tsx](../mobile/app/(host)/(tabs)/dashboard.tsx)) | `Guest View` pill (`switchRole('guest')`), Notification bell, Route Verified + Commission summary card, 4 KPI cards (`My Apartments`, `Arrivals / In-House`, `Held Payouts (8h)`, `Settled Net`), `Earnings & Payouts` & `Inbox` buttons, Action Queue cards -> `/(host)/booking/[id]`, Reviews summary card -> `/(host)/reviews`. | Aggregates `apartments`, `bookings`, `notifications`, `conversations`, `reviews`, and `zeroCommissionDemo` scoped to `hostId`. |
| **Host Listings** | `/(host)/listings` ([listings.tsx](../mobile/app/(host)/(tabs)/listings.tsx)) | `+ Add` -> `listing-form`, `Manage Units & Booking Mapping` -> `units`, `Edit` -> `listing-form?id=...`, `Pause` / `Publish` toggle (enforces payoutReady + >=1 photo + >=1 unit). | Updates `apartments` status; `published` listings appear immediately in Guest Explore & Search. |
| **Add / Edit Apartment** | `/(host)/listing-form` ([listing-form.tsx](../mobile/app/(host)/listing-form.tsx)) | Title, subtitle, city, neighborhood, building, nightly rate, cleaning fee, door access code, Wi-Fi SSID/password, description, category, cancellation policy, guest/bed/bath steppers, Instant Book toggle. | Calls `saveListing` -> updates or creates `ApartmentListing` in `apartments` with default active unit; immediately searchable & bookable by Guests. |
| **Units & Property Mapping** | `/(host)/units` ([units.tsx](../mobile/app/(host)/units.tsx)) | `+ Add Unit` per property, `Set Maintenance` / `Activate Unit` toggle, linked bookings list per unit. | Calls `addUnitToApartment` / `toggleUnitStatus` -> updates `apt.units` visible in Guest Room Details selector & Host Booking unit assignment. |
| **Calendar & Pricing** | `/(host)/calendar` ([calendar.tsx](../mobile/app/(host)/(tabs)/calendar.tsx)) | Listing selector pills, 14-day grid (tap to Block/Unblock available dates; Booked dates locked), Nightly/Weekend/Cleaning fee inputs, Min Stay stepper, `Save Pricing & Rules`. | Calls `toggleCalendarDayBlock` & `updateApartmentRates` -> blocked dates immediately block Guest Search & Booking Quote; updated rates recalculate Guest quotes. |
| **Host Bookings & Walk-In** | `/(host)/bookings` ([bookings.tsx](../mobile/app/(host)/(tabs)/bookings.tsx)) | `+ Walk-In` form (choose apartment, guest name/phone, check-in/out dates, amount), Search box, Status tabs (`All`, `Requests`, `Arrivals`, `In-House`, `Past`), Booking cards -> `/(host)/booking/[id]`. | `createOfflineWalkInBooking` creates a confirmed `BookingRecord`, a `PaymentTransaction` (`commissionPaise: 0`, `settled`), and blocks dates on `calendarOverrides`. |
| **Host Booking Ops** | `/(host)/booking/[id]` ([booking/[id].tsx](../mobile/app/(host)/booking/%5Bid%5D.tsx)) | Financial summary (Gross, `-Commission`, Net), `Accept Request` / `Decline`, Assign Physical Unit chips, `Verify Guest Arrival (Check-In)`, `Mark No-Show`, `Verify Departure (Check-Out & Start 8h Timer)`, `View Checkout + 8h Settlement in Earnings`, `Message <Guest>`. | Mutates `bookings` & `payments`, sends notifications to Guest, and unlocks Guest Review after Check-Out. `Message <Guest>` opens/creates booking-specific thread via `startConversationForBooking`. |
| **Earnings & Settlements** | `/(host)/earnings` ([earnings.tsx](../mobile/app/(host)/earnings.tsx)) | Net Earnings summary (Gross, Commission, Held 8h), `Demo Config: ₹0 Commission Mode` switch, per-booking ledger cards, `Demo: Advance Clock +8h & Settle Payout`, `Open Booking & Stay Ops`. | `setZeroCommissionDemo` toggles commission on new bookings; `advanceDemoSettlementClock8h` marks booking `completed` & `settled`, updates `PaymentTransaction` with `trf_demo_*` (visible in Admin), and sends Host payout notification. |
| **Host Messages, Alerts, Reviews & More** | `/(host)/messages`, `/(host)/chat/[id]`, `/(host)/notifications`, `/(host)/reviews`, `/(host)/more` | Guest chat threads, `Mark All Read` + deep-linked Host alerts, `Post Reply` / `Report` on Guest reviews, Account & Route status, `Switch to Guest Mode`, `Log Out / Switch Demo Role`. | `replyToReview` updates `reviews` visible to Guests on `listing/[id]`; `switchRole('guest')` keeps same account and opens `/(guest)/explore`. |

---

### D. Read-Only Admin Role (`app/(admin)/`) — Option 1 Scope

| Screen | Route & File | Key UI Buttons & Functionality | Connected Data & Read-Only Enforcement |
|---|---|---|---|
| **Admin Payments Overview** | `/(admin)/payments` ([payments.tsx](../mobile/app/(admin)/payments.tsx)) | `Switch` / Logout button, 4 tappable KPI cards (`Captured Collections`, `Platform Commission`, `Host Payable Total`, `Held Funds / Refunds`), Search by ref/guest/host/Razorpay ID/method, Status pills with counts (`All`, `Captured`, `Pending`, `Failed`, `Refunded`), Settlement pills (`All Settlements`, `Held (8h Window)`, `Settled`), Transaction cards showing Commission & Host Net -> `/(admin)/payment/[id]`. | Reads `payments` updated live by Guest Checkouts, Guest Cancellations/Refunds, Host Walk-Ins, and Host `+8h` Settlements. **Zero mutation controls.** |
| **Admin Payment Details** | `/(admin)/payment/[id]` ([payment/[id].tsx](../mobile/app/(admin)/payment/%5Bid%5D.tsx)) | Back arrow, Payment & Settlement badges, Booking & Party References (apartment, stay dates, physical unit), **Stay Verification & 8h Audit Trail** (check-in/out verified timestamps, 8h eligibility, settled timestamp, hold note), **Financial Allocation** (Gross, Commission Snapshot, Gateway/Route Fee, Host Payable, Refund), Provider IDs (`Order`, `Payment`, `Route Transfer`, `Refund`). | Joins `payments` with `bookings` in strictly read-only mode (`GET`-only scope). |

---

## 5. Quick End-to-End Verification Script (Demo Mode)

1. **Registration & Guest+Host Flow:** Tap `Continue with Email OTP` -> enter email -> OTP `123456` -> toggle `Also apply to become a Host` -> verify Host Dashboard loads with dual Guest/Host capability.
2. **Guest Booking -> Payment -> Calendar Lock:** On `Welcome`, tap `Demo Guest` -> `Search` -> tap **The Cedar Canopy Loft** -> pick unit `Cedar Court • 302` & `2 Nights` -> `Reserve Now` -> apply `ROAM500` -> `Proceed to Pay` -> `Simulate UPI Payment Success` -> confirm booking appears in `Bookings`, receipt appears in `Payment History`, and dates appear `Booked` in Host Calendar.
3. **Host Ops & +8h Settlement + Commission Check:** Switch to `Demo Host` -> open `RV-2026-1038` -> `Accept Request` -> open `RV-2026-1033` -> `Verify Departure (Check-Out & Start 8h Timer)` -> open `Earnings & Settlements` -> verify `₹1,000` commission deduction -> tap `Demo: Advance Clock +8h & Settle Payout` -> toggle `₹0 Commission Mode` -> create a new Guest booking and confirm `₹0` commission.
4. **Admin Read-Only Audit:** Switch to `Demo Admin` -> inspect updated `Captured Collections`, `Platform Commission`, `Settled` transfer ID (`trf_demo_*`), and refunded records (`rfnd_demo_*`), confirming zero edit/mutation buttons exist.

