# QistTech — Project Context for Claude Code

## What is QistTech?

QistTech is a **Buy Now Pay Later (BNPL) platform** for quality-checked technology products built for the Pakistani market. Students and general public can browse a catalog of laptops, phones, and tablets, and purchase them on 3 or 6 month installment plans — no credit card required.

**Launch City:** Lahore, Pakistan
**Product Range:** Rs. 50,000 – Rs. 100,000
**Launch Audience:** Students first; general public behind a feature flag (`GENERAL_SIGNUP_ENABLED`)
**Status:** In development (semester project → real product). Phases 0–3 done (scaffold, auth & verification, products & catalog, orders/checkout MVP). Phase 4 is in progress: monthly payments with receipt upload and the reminder/late-fee job and the customer payment history page and the admin installments page (payment tracking) are done; blacklist management is next.

---

## Project Structure

```
qisttech/
├── web/        → Customer Platform        (Next.js, App Router)
├── portal/     → Admin + Partner Portal   (Next.js, App Router)
├── backend/    → REST API                 (Express.js 5, ESM)
├── shared/     → @qisttech/shared: enums, constants, pricing, API types
├── docs/       → All documentation
└── CLAUDE.md   → This file
```

### Where things live
- `shared/src/pricing.ts` — `calculateOrderPricing()`: the **only** implementation of the pricing/rounding formula. Web calculator and backend must both use it.
- `shared/src/enums.ts` — status/role lists; must match the enums in `backend/prisma/schema.prisma`.
- `shared/src/constants.ts` — service fee, markups, late stages, expiry hours.
- `backend/src/app.ts` — `createApp()` (used by tests); `server.ts` starts it.
- `backend/src/config/env.ts` — Zod-validated env; import `env` from here, never read `process.env` directly.
- `backend/src/lib/prisma.ts` — `getPrisma()`; generated client is in `backend/src/generated/prisma` (git-ignored, created by `prisma generate` on install).
- `backend/prisma/schema.prisma` — data model; keep in sync with `docs/database.md`.
- API responses use the `ApiSuccess` / `ApiError` envelope from `shared/src/api.ts`; throw `HttpError` for expected errors.
- `shared` is consumed from its built `dist/` at runtime — `pnpm dev` / `pnpm build` at the root build it first.
- `backend/src/modules/<area>/` — routes + logic per area (`auth`, `account`, `admin`). `backend/src/lib/` — infrastructure (tokens, OTP, KV, storage, messaging, notify).
- `web/src/lib/api.ts` and `portal/src/lib/api.ts` — Axios client: attaches the access token, refreshes once on 401. Same file in both apps except `APP` (`"web"` / `"portal"`).
- `web/` and `portal/` each have an `AGENTS.md` (managed by Next.js): this Next.js version has breaking changes — read `node_modules/next/dist/docs/` before writing Next.js code.

---

## Tech Stack

Versions below were checked against npm on 2026-12-06. Pin exact versions at setup; use **one TypeScript version across the whole repo**.

### Frontend (web/ and portal/)
- **Framework:** Next.js 16.x (App Router, Turbopack)
- **React:** 19.3.x
- **Language:** TypeScript 7.x (strict mode)
- **Styling:** Tailwind CSS 4.3.x
- **Components:** shadcn/ui (Radix UI primitives)
- **Tables:** @tanstack/react-table
- **Forms:** React Hook Form + Zod 4.x
- **State:** Zustand
- **Charts:** Recharts (admin dashboard)
- **HTTP:** Axios

### Backend (backend/)
- **Framework:** Express.js 5.x (ESM only)
- **Language:** TypeScript 7.x
- **Runtime:** Node.js ≥ 24 (LTS)
- **ORM:** Prisma 7.x (stable — not the 8.0 RC) + PostgreSQL
- **Cache:** Redis (Upstash)
- **Auth:** JWT (access 24h + refresh 7d)
- **Uploads:** Multer + Cloudinary
- **Email:** Resend
- **SMS:** Twilio / Netsol
- **Payments:** Bank transfer + receipt upload (MVP). Card gateway is post-MVP.
- **Testing:** Vitest
- **Linting:** oxlint

### Color theme: "Indigo Tech" (chosen 2026-12-07)
Defined once per app in `web/src/app/globals.css` and `portal/src/app/globals.css` (keep the two identical). Use the Tailwind tokens, never raw hex or Tailwind palette colors in components:
| Token | Light | Use |
|---|---|---|
| `primary` | #4F46E5 indigo (white text) | Main buttons, links, the "Tech" in the logo, key prices |
| `highlight` | #06B6D4 cyan (`highlight-foreground` #082F49 text) | Small accents: badges like condition grade, highlights |
| `background` / `card` | #F7F7FB / #FFFFFF | Page / surfaces |
| `foreground` / `muted-foreground` | #14132B / #55546E | Text / secondary text |
| `secondary` / `accent` | #EEEDFC indigo tint | Soft panels, hover states |
| `success` (+ `success-muted`) | #047857 | Verified, paid |
| `warning` (+ `warning-muted`) | #92400E on #FEF3C7 | Under review, late |
| `destructive` | #B91C1C | Rejected, errors |
Never put white text on `highlight` (fails contrast); use `highlight-foreground`.

### ESM Rules (backend/)
- All relative imports end in `.js`
- Use `import.meta.dirname` instead of `__dirname`
- No CommonJS (`require`)

---

## Three Portals

### 1. web/ — Customer Platform
- Public catalog (no login needed)
- Two signup flows: Student and General Public (general public hidden unless flag is on)
- Installment calculator per product
- Order placement (first installment required to confirm)
- Bank transfer receipt upload for every installment
- Order tracking
- Payment history and schedule

### 2. portal/ — Admin + Partner (Single Login, Role-Based)
```
Login → JWT role check →
  role: "admin"   → /admin/dashboard
  role: "partner" → /partner/dashboard
```

**Admin can:**
- Approve/reject customer verifications
- Approve/reject partner product listings
- Edit any product (price/details) — audited, partner notified
- Review and confirm bank transfer receipts
- Manage all orders; update `in_transit` / `delivered` on behalf of the rider
- Track defaulters and manage blacklist
- View platform analytics

**Partner can:**
- Add/edit/delete products (min 4 images required)
- Toggle product availability
- View their orders and update tracking up to `ready_for_pickup`
- See their own dashboard stats
- **Never sees customer personal data** (no name, phone, address, CNIC)

### 3. backend/ — Express.js API
- Single API serving both frontends
- Base URL: `/v1`
- Role-based middleware on all protected routes

---

## User Roles (JWT)

```typescript
type Role = "admin" | "partner" | "customer_student" | "customer_general"
```

There is **no rider role**. Riders have no login; the admin records pickup/delivery for them.

| Route Prefix | Allowed |
|---|---|
| `/catalog/*` | Public |
| `/auth/*` | Public (verify-otp / resend-otp need a customer session) |
| `/account/*` | Any signed-in user for `GET /me`; the rest customers, verified or not (this is where they get verified) |
| `/customer/*` | Verified customers only |
| `/partner/*` | partner role only |
| `/admin/*` | admin role only |

---

## Sessions

- **Access token**: JWT (HS256, 24h) in the `Authorization: Bearer` header. Claims: `userId`, `role`, `verified`. Frontends keep it **in memory only** (Zustand), never localStorage.
- **Refresh token**: JWT (7d) in an **HttpOnly cookie** on path `/v1/auth`, one per frontend: `qt_refresh_web` / `qt_refresh_portal`. Each refresh rotates it (single use); sessions live in KV as `session:{userId}:{jti}`.
- Login/refresh take `app: "web" | "portal"`. Customers can only sign in to `web`, admins/partners only to `portal`. Suspended partners can't sign in.
- `verified` is re-read from the DB on every refresh, so a newly approved customer gets it on their next refresh (the account page triggers one).
- Rate limits: 5 failed logins / 15 min / IP; 10 signups / 15 min / IP.

## Customer Verification Flow

1. Sign up (`/auth/signup/student`, or `/auth/signup/customer` when the flag is on) → codes sent to phone (and university email).
2. On `/account` (web): verify codes, enter CNIC number, upload CNIC front/back + selfie (+ student ID), add a guarantor.
3. `POST /account/verification/submit` once the checklist is complete → `verification_submitted_at` set; details lock.
4. Admin reviews on the portal (`/admin/verification`) → approve, or reject with a reason (clears the submission so the customer can fix and resubmit). Customer is notified by email + SMS + in-app.

Students need everything general customers need (FR-15, including the selfie) plus university email and student ID. A guarantor is required for both (used for late-payment escalation). University emails must end in `.edu.pk`.

## Products & Catalog

- Partners create products in the portal (≥ 4, ≤ 10 photos). New products start `pending`; an admin approves or rejects (with a reason). Partners are emailed either way.
- **Re-review rule:** if a partner changes the *content* of an approved product (name, category, brand, model, condition, description, specs, options, photos) it goes back to `pending` and leaves the catalog until re-approved. **Price and stock changes stay live** (partners update prices daily; existing orders keep their locked price). Editing a rejected product resubmits it. Logic: `REVIEWED_FIELDS` in `backend/src/modules/products/product.service.ts`.
- Admin edits (`PUT /admin/products/:id`, any fields + a required reason) never change approval status; each is logged in `product_edits` with before/after, and the partner is emailed.
- The catalog shows products that are approved, in stock, not deleted, and whose partner is active (`visibleInCatalog`). Deletes are soft (`deleted_at`).
- **Monthly plans** are shown to signed-in customers only (verified or not), priced by the API from the session's role (`GET /catalog/products/:id/plans`). Visitors see a sign-up prompt (FR-05).
- Product photos are **public** files (`lib/public-storage.ts`): Cloudinary `qisttech/public/<partnerId>/…`, or `backend/.uploads/public/` in development. The DB stores keys (`cldpub:…` / `localpub:…`), never URLs. A partner can only use photos uploaded to their own folder.
- The catalog API is cached in KV for 10 min under a version key that every product change bumps (`lib/catalog-cache.ts`). A change made outside the API (e.g. directly in the DB) needs `invalidateCatalog()`.
- The website renders the catalog and product pages on the server (`web/src/lib/server-api.ts`, inside `<Suspense>`). A missing product shows the not-found page with `noindex`; the status stays 200 because the response has already started streaming (documented Next.js behaviour).

## Orders (Phase 3 MVP)

- Checkout `/checkout/[productId]` (web): details pre-filled from the verified account, delivery address (Lahore), options, 3/6-month plan. `POST /customer/orders` creates a `pending` order with the price locked and the installment schedule; the API re-checks verification and the blacklist from the DB, allows **one active order per customer**, and validates options.
- Order page `/orders/[id]`: bank-transfer details (`web/src/lib/site.ts` → `bank`, placeholders) and a **"Payment done"** button (`POST /customer/orders/:id/pay`, optional transaction ID).
- **MVP rule (deviates from BR-02):** "Payment done" confirms the order immediately and marks installment 1 paid; the payment row stays `pending` until an admin checks the bank and clicks Payment received / Not received (`/admin/payments/:id/confirm|reject`). Rejecting the first payment cancels the order. Revisit when a payment gateway or receipt-first flow is added.
- Installments 2..n are re-dated monthly from the confirmation day. Customers can cancel only while `pending`; unpaid orders auto-cancel after 48h (`expirePendingOrders`, run every 10 min from `server.ts`).
- Status moves: partner `confirmed → preparing → ready_for_pickup`; admin `→ in_transit → delivered` (or cancel). Every change is a `tracking` row and notifies the customer. Partners never see pending orders or customer personal data.
- **Monthly payments** (installments 2..n): `POST /customer/orders/:id/installments/:number/pay` with a receipt photo (required). Paid in order (`nextInstallmentToPay()` in shared), one payment under review per installment, paying ahead allowed. Unlike the first installment, it becomes `paid` only when an admin confirms; a rejection leaves its status (`pending`/`late`) alone so the customer can upload again.
- The payment amount is `amount + lateFee` when the receipt is sent. The late-fee job skips installments with a payment under review.
- Receipts are private (`receipts/<orderId>` folder). Order responses only say `hasReceipt`; admins get a signed link from `GET /admin/payments/:id/receipt`.
- `completeIfFullyPaid()` moves `delivered → completed` once every installment is paid and no payment is left to check.
- Order reference shown to people: `orderReference(id)` → `QT-XXXXXX`.

## Two Customer Types

| Type | Markup | Service Fee | Verification |
|---|---|---|---|
| Student | 7% | Rs. 1,500 | CNIC + university email OTP + student ID |
| General Public | 10% | Rs. 1,500 | CNIC + selfie |

Both verified **manually** at launch. Future: NADRA API + university collaboration.

---

## Installment Plans

- **3 months** or **6 months** only (no other options)
- First installment paid upfront to confirm order
- **All installments are paid by bank transfer** — customer uploads a receipt, admin confirms it
- No auto-charge in MVP; reminders drive collection (see Late Payment Schedule)

---

## Pricing Formula

```
Student total    = product_price × 1.07 + 1500
General total    = product_price × 1.10 + 1500

Rounding (whole rupees):
  total            = round(total) to whole rupees
  base_installment = floor(total / plan_months)
  installments 1..n-1 = base_installment
  installment n       = total − base_installment × (n − 1)   ← absorbs remainder
```

Use integer rupee arithmetic for installment amounts — never floats.

---

## Order Lifecycle

```
pending → confirmed → preparing → ready_for_pickup → in_transit → delivered → completed
                                                                   (or → cancelled)
```

| Status | Set by |
|---|---|
| pending | System (order placed, price locked) |
| confirmed | System (admin confirms first installment receipt) |
| preparing, ready_for_pickup | Partner |
| in_transit, delivered | Admin (on behalf of rider) |
| completed | System (final installment confirmed) |
| cancelled | System (48h unpaid expiry) or admin |

- Price is **locked at order creation** (`pending`) — never changes afterwards
- **Unpaid `pending` orders expire after 48 hours** → `cancelled`
- Partner contract obligates them to source product within 48 hours of confirmation
- Partner provides product warranty — platform team only does delivery quality check

---

## Late Payment Schedule

| Day (relative to due date) | Action |
|---|---|
| −3 | Reminder (email + SMS) |
| 0 | Due-date reminder (email + SMS) |
| +3 | Warning (email + SMS); installment → `late` |
| +7 | Rs. 500 late fee applied; guarantor contacted; admin alerted |
| +15 | Additional Rs. 1,000 late fee; legal-notice flag |
| +30 | Installment → `defaulted`; customer added to blacklist |

- Job: `backend/src/modules/orders/late-payments.job.ts`, started by `server.ts` **only when `NODE_ENV=production`** (dev machines may point at the live database). Hourly, but acts only 9am–8pm Pakistan time.
- Idempotent: each step is claimed first (`reminder_sent_at`, `late_stage`), then messages are sent. After downtime (or a late rejection) an installment jumps straight to the stage its age calls for, with one message.
- "Today" and due dates use Pakistan's calendar: `pakistanDate()` in `backend/src/lib/pakistan-time.ts`.
- By hand: `pnpm --filter backend job:late-payments` previews (add `-- --date YYYY-MM-DD` to simulate a day); `-- --apply` really runs it (refused outside production unless the database is local).

---

## Key Business Rules

| Rule | Detail |
|---|---|
| First installment required | Must be paid (receipt confirmed) before order is confirmed |
| Price lock | Locked at order creation; enforced by DB trigger + API |
| Pending expiry | Unpaid pending orders cancelled after 48 hours |
| Minimum 4 images | Partner cannot submit product without 4 images |
| Admin approval | All products need admin approval before going live |
| Availability auto-hide | Out-of-stock products hidden from catalog automatically |
| Blacklist | Blacklisted users (in `blacklist` table) cannot place new orders |
| Late fees | Rs. 500 at day 7; Rs. 1,000 more at day 15; defaulted at day 30 |
| Partner price change | Does not affect existing orders |
| Partner privacy | Partners never see customer personal data |

---

## Database — Key Tables

```
users            → all users (customers, partners, admins)
students         → extends users for student-specific fields
partners         → extends users for partner business info
products         → partner listings (images[], specs JSONB, price)
product_edits    → audit log of admin edits to products
orders           → customer orders (price locked at creation, DB trigger)
installments     → payment schedule per order
payments         → bank transfer payment records (receipt + admin confirmation)
tracking         → order status history
guarantors       → customer guarantor (parent/guardian)
notifications    → email/sms/in-app notification log
blacklist        → single source of truth for blacklisted users
```

---

## Core API Routes

```
POST   /v1/auth/signup/customer          (403 unless GENERAL_SIGNUP_ENABLED)
POST   /v1/auth/signup/student
GET    /v1/auth/config                   (public flags, e.g. generalSignupEnabled)
POST   /v1/auth/login                    { email, password, app }
POST   /v1/auth/refresh                  { app } + refresh cookie
POST   /v1/auth/logout                   { app }
POST   /v1/auth/verify-otp               { channel: phone | university_email, code }
POST   /v1/auth/resend-otp               { channel }

GET    /v1/account/me
PUT    /v1/account/identity              { cnicNumber }
PUT    /v1/account/guarantor
POST   /v1/account/documents/:type       multipart `file`; cnic_front | cnic_back | selfie | student_id
POST   /v1/account/verification/submit

POST   /v1/contact                       website contact form → emailed to SUPPORT_EMAIL (5 per 15 min per IP)

GET    /v1/files/:name?expires=&sig=     (dev only: signed links to locally stored private files)

GET    /v1/catalog/products              ?q=&category=&condition=&minPrice=&maxPrice=&sort=newest|price_asc|price_desc&page=
GET    /v1/catalog/products/:id
GET    /v1/catalog/products/:id/plans    (customer session; 3- and 6-month quotes for their role)

GET    /v1/customer/orders
POST   /v1/customer/orders               { productId, plan, selectedColor?, selectedStorage?, selectedRam?, address, area, deliveryNotes? }
GET    /v1/customer/orders/:id           (includes installments, payments, tracking)
POST   /v1/customer/orders/:id/pay       { reference? }, or multipart with a receipt in `file` — "Payment done" (MVP rule above)
POST   /v1/customer/orders/:id/installments/:number/pay   multipart `file` (receipt) + reference?
POST   /v1/customer/orders/:id/cancel    (pending only)

GET    /v1/partner/stats
POST   /v1/partner/uploads/product-image multipart `file` → { key, url }
GET    /v1/partner/products
GET    /v1/partner/products/:id
POST   /v1/partner/products
PUT    /v1/partner/products/:id          (full replace; see re-review rule)
PATCH  /v1/partner/products/:id/availability
DELETE /v1/partner/products/:id          (soft delete)
GET    /v1/partner/orders                (own, non-pending; no customer data)
GET    /v1/partner/orders/:id
PUT    /v1/partner/orders/:id/status     (preparing, ready_for_pickup only)

GET    /v1/admin/summary                 (dashboard + sidebar counts, 5 recent orders)
GET    /v1/admin/verification/queue
GET    /v1/admin/verification/:userId    (includes 15-min signed document links)
PUT    /v1/admin/verification/:userId/approve
PUT    /v1/admin/verification/:userId/reject   { reason }
GET    /v1/admin/products                ?status=pending|approved|rejected
GET    /v1/admin/products/:id            (includes edit history)
PUT    /v1/admin/products/:id/approve
PUT    /v1/admin/products/:id/reject     { reason } — also takes a live product down
PUT    /v1/admin/products/:id            (audited edit, partner notified)
GET    /v1/admin/orders                  ?status=&paymentReview=true
GET    /v1/admin/orders/:id
PUT    /v1/admin/orders/:id/status       { status: in_transit|delivered|cancelled|…, notes? }
GET    /v1/admin/installments            ?view=overdue|upcoming|review|received|all&q= (totals + up to 500 rows)
GET    /v1/admin/payments/:id/receipt    (15-min signed link)
PUT    /v1/admin/payments/:id/confirm
PUT    /v1/admin/payments/:id/reject     { reason }
POST   /v1/admin/blacklist
```

---

## Environment Variables

### backend/.env
```env
DATABASE_URL=
REDIS_URL=
JWT_SECRET=
JWT_REFRESH_SECRET=
CLOUDINARY_CLOUD_NAME=
CLOUDINARY_API_KEY=
CLOUDINARY_API_SECRET=
RESEND_API_KEY=
TWILIO_ACCOUNT_SID=
TWILIO_AUTH_TOKEN=
TWILIO_PHONE_NUMBER=
GENERAL_SIGNUP_ENABLED=false
CORS_ORIGINS=http://localhost:3000,http://localhost:3001
API_PUBLIC_URL=http://localhost:4000
EMAIL_FROM=
SUPPORT_EMAIL=
NODE_ENV=development
PORT=4000
```
`JWT_SECRET` and `JWT_REFRESH_SECRET` are required to run the API (≥ 32 chars). Other service keys may be empty in development; all are required when `NODE_ENV=production` (enforced in `env.ts`).

**Development stand-ins** (used automatically when a service isn't configured):
| Missing | Stand-in |
|---|---|
| `REDIS_URL` | In-memory store (sessions/codes reset on API restart) |
| Cloudinary keys | Files saved to `backend/.uploads/` (git-ignored), served via signed `/v1/files` links |
| `RESEND_API_KEY` / `EMAIL_FROM`, Twilio keys | Emails and SMS (including OTP codes) are printed to the API console | Copy `backend/.env.example`, `web/.env.local.example`, `portal/.env.local.example` to start.

### Database (Neon)
- Neon project `crimson-math-83249549` (org `org-dark-star-24736492`), branch `production`, database `neondb`, region `aws-ap-southeast-1`, Postgres 18. Linked via `neon init` (`.neon` link file + `neon.ts` config at the repo root).
- `neon env pull` writes `DATABASE_URL` (pooled — app runtime) and `DATABASE_URL_UNPOOLED` (direct — Prisma migrations) to the **repo-root `.env.local`** (git-ignored). Don't copy them into `backend/.env`.
- The backend loads `backend/.env` then `../.env.local`; Prisma's `prisma.config.ts` does the same. The root `.env.local` wins on conflicts.
- Never print connection strings or `.env` values in chat or logs.
- Branch `production` is the live database. Use a Neon branch (`neon checkout <name> --create`) for development/experiments before migrating `production`.
- Migrations live in `backend/prisma/migrations/`. `20261206000000_init` (applied to `production` 2026-12-06) creates all tables plus the hand-written price-lock triggers and check constraints at the end of its SQL.
- Apply migrations with `pnpm --filter backend prisma migrate deploy` (uses the direct connection). Never edit an applied migration — add a new one.
- Prisma models are PascalCase/camelCase but map to snake_case tables/columns via `@@map` / `@map` (e.g. `Order.productPriceAtOrder` → `orders.product_price_at_order`). Every new model and multi-word field needs a mapping. Raw SQL uses the snake_case names.
- `docs/database.md` holds a copy of the schema; keep it in sync when the schema changes.

### web/.env.local
```env
NEXT_PUBLIC_API_URL=http://localhost:4000/v1
# Optional: address the Next.js *server* uses for the API (server-rendered catalog). Defaults to NEXT_PUBLIC_API_URL.
API_URL=
```
(The web app reads the general-signup flag from `GET /v1/auth/config`, so the API's `GENERAL_SIGNUP_ENABLED` is the only switch.)

### portal/.env.local
```env
NEXT_PUBLIC_API_URL=http://localhost:4000/v1
```

---

## Dev Commands

pnpm 12 is required (pinned in `packageManager`). If `pnpm` isn't installed, prefix commands with `npx -y pnpm@12.26.0` — Corepack 0.34 (bundled with Node 24.11) cannot run pnpm 12.

```bash
pnpm install                          # Install all dependencies (also runs prisma generate)

pnpm dev                              # Build shared, then run everything in parallel
pnpm --filter web dev                 # Customer platform → localhost:3000
pnpm --filter portal dev              # Admin+Partner portal → localhost:3001
pnpm --filter backend dev             # API → localhost:4000  (health: /v1/health)

pnpm --filter backend prisma migrate dev    # Run DB migrations (needs DATABASE_URL)
pnpm --filter backend prisma studio         # DB GUI

pnpm --filter backend user:create -- --role admin --name "…" --email … --phone 03…   # create admin/partner (asks for password)
pnpm --filter backend db:local        # throwaway local Postgres (PGlite) on :55432 — try the app without touching Neon:
                                      #   DATABASE_URL=postgresql://postgres@127.0.0.1:55432/postgres?sslmode=disable pnpm --filter backend dev

pnpm test                             # Vitest in shared + backend (backend tests use in-memory PGlite, never Neon)
pnpm typecheck                        # tsc in every package
pnpm lint                             # oxlint (whole repo)
pnpm build                            # Production builds
```

---

## Docs Reference

All detailed documentation is in `/docs`:

| File | Contents |
|---|---|
| `docs/architecture.md` | Full system architecture and diagrams |
| `docs/database.md` | Complete DB schema and Prisma models |
| `docs/project-plan.md` | Development phases and task breakdown |
| `docs/requirements.md` | Functional and non-functional requirements |
| `docs/risks.md` | Risk register with mitigations |
| `docs/techstack.md` | Full tech stack decisions and setup |
| `docs/setup.md` | Setting up the project on a new computer (Neon CLI, env files, first run) |

---

## Important Notes for Claude Code

1. **ESM only in backend** — always use `.js` extensions on relative imports
2. **Zod validation** — validate all API request bodies before processing
3. **Price is immutable** — order price fields never change after creation; a Postgres trigger (raw SQL migration) rejects updates, and no API code path writes them
4. **Role middleware** — every protected route must check role from JWT
5. **4 images minimum** — enforce at API level, not just frontend
6. **Markup is automatic** — applied based on `role` field in JWT, never sent from frontend
7. **Partner sees only their data** — always filter by `partner_id`; never return customer personal fields in partner responses
8. **Money is integer rupees** for installment math — no floating point
9. **CNIC images and bank receipts are private** — use signed Cloudinary URLs, never public
10. **Blacklist lives only in the `blacklist` table** — no `is_blacklisted` flag on users
11. **pnpm workspaces** — use `--filter` flag to run commands in specific packages
12. **Validation schemas live in `shared/src/schemas.ts`** — the backend validates with them and the frontends build forms from them. Phones are stored as `+923XXXXXXXXX`, CNICs as `XXXXX-XXXXXXX-X`.
13. **Backend route tests** use `useTestApp()` from `backend/src/test/setup.ts`: a fresh in-memory Postgres with all migrations, in-memory KV, and recording stand-ins for messages and files.
14. **Cache Components is on** in both Next.js apps: client components that use `useSearchParams`, `useParams` or `usePathname` on dynamic routes must sit inside `<Suspense>` or the build fails.
15. **Images**: `images.unoptimized` is on in both apps (Cloudinary resizes product photos itself). Private images (CNIC, selfie, IDs) use a plain `<img>` from short-lived signed URLs.
16. **Money on screen**: use `formatRupees()` from `@qisttech/shared`.
17. **Company details** (legal name, address, support email, WhatsApp, hours, terms date) live in `web/src/lib/site.ts` as `[placeholders]` until launch. The Terms page (`web/src/app/terms/page.tsx`) reads fees and limits from `@qisttech/shared`, so it stays in step with the rules; it still needs a lawyer's review before launch (RISK-09).
18. **Website pages**: `/` (marketing home), `/products` (catalog), `/products/[id]`, `/about`, `/contact`, `/terms`, `/login`, `/signup` (+ `/student`, `/general`), `/account`, `/orders`, `/orders/[id]`, `/payments` (history + next payment, built from `GET /customer/orders`), `/checkout/[productId]`. Pages live in route groups: `web/src/app/(site)/` gets the header and footer (`(site)/layout.tsx`); `web/src/app/(auth)/` (login, signup) is full-screen with neither, using `AuthShell` (`web/src/components/auth/auth-shell.tsx`), which has its own logo and "Back to home" link. New pages go in `(site)` unless they're part of sign-in/sign-up.
19. **Portal layout**: `portal/src/components/portal-shell.tsx` (shadcn `sidebar`: collapsible, drawer on phones; top bar with breadcrumb and account menu; centered content). Menu items, icons, sections, badge counts and "Soon" entries are defined once in `portal/src/components/portal-nav.ts`. Admin badge counts come from `GET /v1/admin/summary`; partner counts from `GET /v1/partner/stats`. When a "Soon" page is built, remove its `soon: true`. Add new path segments to `SEGMENT_LABELS` for the breadcrumb.
