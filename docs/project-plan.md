# QistTech — Project Plan

## Project Overview

| Field | Detail |
|---|---|
| **Project Name** | QistTech (placeholder) |
| **Type** | BNPL (Buy Now Pay Later) Platform |
| **Target Market** | Lahore, Pakistan |
| **Primary Users** | Students & General Public |
| **Launch City** | Lahore |
| **Product Range** | Rs. 50,000 – Rs. 100,000 |

---

## Project Goals

1. Build a fully functional three-portal BNPL platform
2. Onboard one market partner at launch
3. List 15–20 quality-checked tech products
4. Process first 50 orders within 3 months of launch
5. Achieve break-even within 6 months

---

## Team Roles (Suggested)

| Role | Responsibility |
|---|---|
| **Project Lead** | Overall management, partner relations |
| **Full Stack Developer** | web/, portal/, backend/ development |
| **UI/UX Designer** | Figma designs for all three portals |
| **Operations** | Verification, order management, delivery coordination |
| **Finance** | Payment tracking, installment management |

---

## Development Phases

---

### Phase 0 — Setup & Planning
**Duration:** Week 1

#### Tasks
- [ ] Finalize platform name
- [ ] Set up GitHub monorepo (local git repo initialized; GitHub remote pending)
- [x] Configure pnpm workspaces
- [x] Set up PostgreSQL database (Neon project crimson-math-83249549)
- [ ] Set up Redis (Upstash)
- [ ] Configure Cloudinary account (public folder for products; private folders for CNIC, IDs, receipts)
- [ ] Open business bank account for customer transfers
- [ ] Set up Resend (email) account
- [x] Check npm for latest stable versions and pin them (one TypeScript version repo-wide)
- [x] Initialize Next.js apps (web, portal)
- [x] Initialize Express.js backend
- [x] Set up shared TypeScript types
- [x] Configure oxlint and Vitest
- [x] Create environment variable files
- [ ] Deploy skeleton apps to Vercel + Railway

#### Deliverables
- Working monorepo structure
- Empty apps deployed and accessible
- All third-party services configured

---

### Phase 1 — Authentication & Verification
**Duration:** Week 2–3

#### Tasks
- [x] Design database schema + run Prisma migrations
- [x] Raw SQL migration: price-lock triggers + check constraints
- [x] Build JWT authentication (login, signup, refresh)
- [x] Build role-based middleware (admin, partner, customer)
- [x] Customer signup — General Public flow (behind `GENERAL_SIGNUP_ENABLED` flag, off by default)
- [x] Customer signup — Student flow (university email OTP)
- [x] Phone OTP verification (Twilio; printed to the API console until Twilio keys are added)
- [x] CNIC + selfie + student ID upload (Cloudinary; local folder until Cloudinary keys are added)
- [x] Admin verification queue (approve/reject)
- [x] Email notifications for verification status (Resend; printed to the API console until keys are added)
- [x] Partner login + role redirect
- [x] Admin login + role redirect
- [x] Guarantor details captured during verification
- [x] `user:create` command for admin/partner accounts

#### Deliverables
- Complete auth system
- Two customer signup flows working (general public hidden by flag)
- Admin can approve/reject verifications
- Partner and admin can log in to portal

---

### Phase 2 — Product Management
**Duration:** Week 3–4

#### Tasks
- [x] Partner: Add product form (name, category, specs, price, variants)
- [x] Partner: Image upload (minimum 4 enforced)
- [x] Partner: Edit/delete product listings
- [x] Partner: Toggle product availability (in stock / out of stock)
- [x] Admin: Product approval queue
- [x] Admin: Approve / reject product with reason
- [x] Public: Product catalog page (approved + in-stock only; filters, search, sort; server-rendered; cached)
- [x] Public: Product detail page with specs and images
- [x] Installment calculator on product page (auto markup by customer type, whole-rupee rounding)
- [x] Admin: Edit product price/details (`PUT /v1/admin/products/:id`) with `product_edits` audit log + partner notification

#### Deliverables
- Partner can list products with images
- Admin approves products
- Customers can browse approved catalog
- Installment plans shown per product

---

### Phase 3 — Order Management
**Duration:** Week 5–6

#### Tasks
- [x] Customer: Select product variant + installment plan
- [x] Installment calculator (3 or 6 months, markup by customer type)
- [x] Order creation API (price locked at creation; installment schedule generated; blacklist check)
- [x] First installment payment — bank transfer with optional transaction ID and receipt photo
- [x] Admin: Receipt review queue (confirm / reject with reason)
- [x] Order confirmation flow (MVP: confirmed on "Payment done"; admin verifies the payment afterwards)
- [x] Scheduled job: cancel unpaid pending orders after 48 hours
- [x] Partner: View assigned orders (no customer personal data in responses)
- [x] Partner: Update order tracking status (`preparing`, `ready_for_pickup`)
- [x] Admin: Record `in_transit` / `delivered` on behalf of rider
- [x] Customer: Order tracking page
- [x] Admin: Full order management dashboard
- [x] Email + SMS notifications for order events

#### Deliverables
- End-to-end order flow working
- Partner can update tracking
- Customer can track order in real time
- Payment confirmation working

---

### Phase 4 — Installment & Payment System
**Duration:** Week 7–8

#### Tasks
- [x] Set due dates for installments 2..n (monthly from confirmation date)
- [x] Bank transfer monthly payment + receipt upload (admin confirms; final one completes the order)
- [x] Payment reminder + escalation job (daily, idempotent via `late_stage`):
  - [x] Day −3 → reminder (email + SMS)
  - [x] Day 0 → due-date reminder (email + SMS)
  - [x] Day +3 → warning (email + SMS); installment → `late`
  - [x] Day +7 → Rs. 500 late fee; guarantor contacted; admin alerted
  - [x] Day +15 → additional Rs. 1,000; legal-notice flag
  - [x] Day +30 → installment `defaulted`; customer added to blacklist
- [x] Installment status updates (pending/paid/late/defaulted)
- [x] Customer: Payment history page
- [x] Admin: Payment tracking dashboard
- [ ] Blacklist management (admin; `blacklist` table only)

#### Deliverables
- Manual installment collection with reminders working end to end
- Late payment escalation system active
- Admin can track all payments and defaults

---

### Phase 5 — Admin Dashboard & Analytics
**Duration:** Week 9

#### Tasks
- [ ] Admin dashboard overview (orders, revenue, defaults)
- [ ] Customer management (list, filter, view, blacklist)
- [ ] Partner management (list, suspend, activate)
- [ ] Verification queue management
- [ ] Product approval queue management
- [ ] Payment analytics (collected, pending, late, defaulted)
- [ ] Order analytics (by status, by partner, by product category)
- [ ] Export reports (CSV)

#### Deliverables
- Fully functional admin dashboard
- All management tools working

---

### Phase 6 — Testing & Launch Prep
**Duration:** Week 10

#### Tasks
- [ ] Unit tests for critical business logic (Vitest): pricing + rounding, escalation stages, price-lock trigger, order expiry
- [ ] API integration tests
- [ ] End-to-end flow testing (full order lifecycle)
- [ ] Security audit (auth, role protection, input validation)
- [ ] Performance testing (catalog load time)
- [ ] Mobile responsiveness check (web/)
- [ ] Onboard first market partner
- [ ] Load 15–20 products to catalog
- [ ] Configure production environment variables
- [ ] Final deployment to production

#### Deliverables
- Tested, stable platform
- One partner onboarded
- 15–20 products live
- Platform ready for first real customers

---

## Post-Launch Roadmap

### Month 1–3 (Stabilize)
- Process first 50 orders
- Collect user feedback
- Fix bugs and UX issues
- Build student ambassador network at universities

### Month 4–6 (Grow)
- Open to general public (turn on `GENERAL_SIGNUP_ENABLED`)
- Add card payments (local Pakistani gateway or Stripe) with automatic monthly charges
- Add more product categories (phones, tablets)
- Onboard second market partner
- Target 100 orders/month

### Month 7–12 (Scale)
- Expand catalog to 50+ products
- Multiple partners
- Automated verification (NADRA API + university collaboration)
- Begin expansion planning for Karachi

### Year 2
- Karachi + Islamabad launch
- Proprietary credit scoring model
- Seek fintech licensing from SBP
- Raise seed funding

---

## Budget Estimate (Semester Project / MVP)

| Item | Monthly Cost |
|---|---|
| Vercel (web + portal) | Free tier |
| Railway / Render (backend) | Free tier / ~$5 |
| Neon PostgreSQL | Free tier |
| Upstash Redis | Free tier |
| Cloudinary (images) | Free tier (25GB) |
| Resend (email) | Free tier (3,000/month) |
| Twilio (SMS) | ~$1 per 100 SMS |
| Bank transfers | Bank's standard charges (no gateway fee in MVP) |
| **Total Fixed Cost** | **~$5–10/month** |

---

## Success Metrics

| Metric | Month 1 Target | Month 3 Target | Month 6 Target |
|---|---|---|---|
| Registered users | 50 | 300 | 1,000 |
| Verified users | 20 | 150 | 500 |
| Orders placed | 10 | 50 | 150 |
| On-time payments | 90% | 90% | 95% |
| Default rate | <5% | <5% | <3% |
| Monthly revenue | Rs. 80,000 | Rs. 400,000 | Rs. 1,200,000 |
