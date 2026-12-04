# Roamverly Backend (Phase 2 — Planned for Post-UI Approval)

This directory is reserved for the Phase 2 Node.js + Express + MongoDB Atlas (Mongoose) + Socket.IO backend for **Roamverly** (Option 1 — Initial MVP).

## Planned Architecture (Option 1)
- **Runtime & Framework:** Node.js, Express, TypeScript
- **Database:** MongoDB Atlas (replica set for atomic transactions and inventory holds) with Mongoose schemas & indexes
- **Auth & Security:** JWT access + refresh tokens, Brevo HTTPS Email API for email OTP (no SMS), role & resource ownership enforcement
- **Payments & Settlements:** Razorpay Test Mode + Route linked-account settlement adapter (with explicit mock settlement adapter for dev/demo), fixed INR 1,000 commission (INR 0 supported via protected backend config), integer paise ledger, and durable Checkout + 8-hour settlement scheduler
- **Realtime & Media:** Socket.IO for guest-host messaging, Cloudinary for property photos and chat attachments, Expo Push Notifications
- **Admin (Option 1 Read-Only):** Provisioned Admin login + read-only `GET` payment overview, list, and details endpoints only (no mutation endpoints for deferred Option 2 modules)

See [documentation/screen-matrix.md](../documentation/screen-matrix.md) and [documentation/phase1-setup.md](../documentation/phase1-setup.md) for the API contract mapped from the approved Phase 1 UI.

