# Roamverly Phase 1 — Setup & Clickable UI Walkthrough

**Package:** Option 1 – Initial MVP  
**Brand:** Roamverly (*"Find your place, wherever you go."*)  
**Scope:** Clickable React Native Expo UI with fictional sample data, role-specific demo logins, and isolated mock/demo operations for client approval prior to Phase 2 API & MongoDB implementation.

## Prerequisites
- Node.js LTS (`>= 22.13.0` recommended; tested on `v22.11.0`)
- npm
- Expo Go (on iOS/Android) or a web browser for quick preview

## Running the Mobile Prototype
```powershell
cd d:\Bss_Prpjects\demoapp\mobile
npm run typecheck
npm run start
```
Then choose:
- Press `w` to open in Web browser
- Press `a` for Android emulator
- Press `i` for iOS simulator (macOS)
- Or scan the QR code with Expo Go on a physical device

## Client Review Checklist (Clickable Scenarios)
1. **Email OTP & Expired OTP Simulation (`/(auth)/login`):**
   - Enter any email -> tap **Send 6-Digit Email OTP**.
   - Use demo code `123456`, or toggle **Demo Test: Simulate Expired OTP** to verify error handling and resend recovery.
2. **Guest End-to-End Booking (`Demo Guest`):**
   - Explore categories & featured apartments -> open **Search** -> switch between **List** and **Map View** -> tap **The Cedar Canopy Loft** -> **Reserve Now** -> apply promo `ROAM500` -> **Razorpay Demo Checkout** -> test **Failure & Retry** or **Success** -> open **Verified Check-in Guide** -> test **Date Change**, **Cancellation** (auto refund calculation), and **Review**.
3. **Guest-to-Host Role Switch (`Profile` -> `Become a Host`):**
   - Apply as Host using the same Guest account or sign in directly as **Demo Host (Meera Nair)**.
4. **Host Operations & Checkout + 8h Settlement (`Demo Host`):**
   - Review pending request `RV-2026-1038` -> Accept/Decline & Assign physical unit.
   - Open checked-in booking `RV-2026-1033` -> tap **Verify Departure (Check-Out & Start 8h Timer)**.
   - Open **Earnings & Settlements** -> inspect `RV-2026-1029` (₹10,000 gross, ₹1,000 commission, ₹9,000 net payable) -> tap **Demo: Advance Clock +8h & Settle Payout**.
   - Toggle **Demo Config: ₹0 Commission Mode** and create a new booking to verify ₹0 commission support.
5. **Admin Read-Only Payment Viewer (`Demo Admin`):**
   - Confirm KPIs, read-only status filters, and detailed ledger/provider references.
   - Verify **zero mutation buttons** exist (no host/listing approvals, commission edits, payout releases, or refunds) per Option 1 scope.

