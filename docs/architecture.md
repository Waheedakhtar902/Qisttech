# QistTech — System Architecture

## Overview

QistTech is a Buy Now Pay Later (BNPL) platform for quality-checked tech products, targeting students and general public in Lahore, Pakistan. The system is built as a monorepo with three frontend applications and one shared backend API.

---

## High-Level Architecture

```
┌─────────────────────────────────────────────────────────────┐
│                        CLIENTS                              │
├─────────────────┬───────────────────┬───────────────────────┤
│   web/          │   portal/         │   portal/             │
│   Customer      │   Admin View      │   Partner View        │
│   Platform      │   (role: admin)   │   (role: partner)     │
│   (Next.js)     │   (Next.js)       │   (Next.js)           │
└────────┬────────┴─────────┬─────────┴───────────┬───────────┘
         │                  │                       │
         └──────────────────┼───────────────────────┘
                            │ REST API (HTTPS)
                            ▼
┌───────────────────────────────────────────────────────────┐
│                   backend/ (Express.js)                    │
│                                                           │
│  ┌─────────────┐  ┌─────────────┐  ┌──────────────────┐  │
│  │ Auth Routes │  │Product Routes│  │  Order Routes    │  │
│  └─────────────┘  └─────────────┘  └──────────────────┘  │
│  ┌─────────────┐  ┌─────────────┐  ┌──────────────────┐  │
│  │  Payment    │  │ Verification │  │ Tracking Routes  │  │
│  │  Routes     │  │  Routes     │  │                  │  │
│  └─────────────┘  └─────────────┘  └──────────────────┘  │
│                                                           │
│  ┌────────────────────────────────────────────────────┐   │
│  │              Middleware Layer                       │   │
│  │  JWT Auth · Role Guard · File Upload · Validation  │   │
│  └────────────────────────────────────────────────────┘   │
└───────────────────────────┬───────────────────────────────┘
                            │
         ┌──────────────────┼──────────────────┐
         ▼                  ▼                  ▼
  ┌─────────────┐   ┌──────────────┐   ┌────────────┐
  │ PostgreSQL  │   │    Redis     │   │ Cloudinary │
  │  (Prisma)   │   │   (Cache)    │   │  (Images)  │
  └─────────────┘   └──────────────┘   └────────────┘
         │
  ┌──────┴───────────────────────────────────┐
  │         External Services                │
  │      Resend (Email) · Twilio (SMS)       │
  └──────────────────────────────────────────┘

  Payments (MVP): bank transfer + receipt upload to private
  Cloudinary folder, confirmed manually by admin.
  Card gateway (local PK gateway or Stripe) is post-MVP.
```

---

## Application Breakdown

### 1. `web/` — Customer Platform (Next.js)

**Purpose:** Public-facing storefront for students and general public.

**Key Sections:**
- Public catalog (no login required)
- Student signup flow; general public signup flow (hidden unless `GENERAL_SIGNUP_ENABLED`)
- Verification status tracking
- Product browsing with installment calculator
- Order placement and tracking
- Installment payment schedule + bank receipt upload per installment
- Customer dashboard

**Access:** Public internet

---

### 2. `portal/` — Admin + Partner Portal (Next.js)

**Purpose:** Single portal with role-based views for internal team and market partners.

**Login Flow:**
```
Single /login page
      ↓
JWT returned with role
      ↓
role: "admin"   → /admin/dashboard
role: "partner" → /partner/dashboard
```

**Admin Views:**
- Verification queue (approve/reject customers)
- Product approval queue (approve/reject partner listings)
- Product editing (audited; partner notified)
- All orders overview; records `in_transit` / `delivered` on behalf of the rider
- Bank receipt review queue (confirm/reject payments)
- Payment tracking and defaulter management
- Partner management
- Platform analytics

**Partner Views:**
- Add/edit/delete product listings
- Manage product images (min 4 required)
- View their own orders — product, variant, plan, deadline only (no customer personal data)
- Update order tracking status (`preparing`, `ready_for_pickup`)
- Dashboard with their sales overview

**Access:** Restricted — login required

---

### 3. `backend/` — Express.js API

**Purpose:** Single REST API serving all three frontend applications.

**Responsibilities:**
- Authentication & authorization (JWT + role-based)
- Business logic for orders, payments, installments
- File upload handling (CNIC, student ID, product images, bank receipts)
- Bank transfer payment recording and admin confirmation
- Scheduled jobs: pending-order expiry (48h), payment reminders, late fees, defaults
- Email & SMS notifications
- Database operations via Prisma ORM

**Base URL:** `https://api.qisttech.com/v1`

---

### 4. `shared/` — Common TypeScript Types

**Purpose:** Shared type definitions used across web, portal, and backend.

**Contents:**
- User, Student, Partner types
- Product, Order, Payment types
- API response interfaces
- Enums (roles, statuses, categories)

---

## Authentication & Authorization

### JWT Structure
```json
{
  "userId": "uuid",
  "role": "admin | partner | customer_student | customer_general",
  "verified": true,
  "iat": 1700000000,
  "exp": 1700086400
}
```

### Route Protection Matrix

| Route Prefix | Allowed Roles |
|---|---|
| `/catalog/*` | Public (no auth) |
| `/auth/*` | Public |
| `/customer/*` | customer_student, customer_general (verified) |
| `/partner/*` | partner |
| `/admin/*` | admin |

There is no rider role. Riders have no login; the admin records pickup and delivery.

---

## Data Flow — Order Lifecycle

```
1.  Customer browses catalog (public)
2.  Customer signs up + verified (manual review)
3.  Customer selects product + installment plan
4.  Order created → status: PENDING (price locked now; DB trigger prevents changes)
5.  Customer transfers first installment and uploads receipt
      └─ not paid within 48h → status: CANCELLED (automatic)
6.  Admin confirms receipt → status: CONFIRMED; partner notified
7.  Partner sources item (≤ 48h) → status: PREPARING
8.  Partner marks ready → status: READY_FOR_PICKUP
9.  Rider collects + team quality check → admin sets IN_TRANSIT
10. Delivered to customer → admin sets DELIVERED
11. Customer pays each monthly installment by bank transfer + receipt upload;
    reminders and late fees follow the late payment schedule
12. Final installment confirmed → status: COMPLETED
```

## Scheduled Jobs (backend)

| Job | Frequency | Action |
|---|---|---|
| Expire pending orders | Hourly | `pending` orders older than 48h with no confirmed payment → `cancelled` |
| Payment reminders | Hourly, 9am–8pm Pakistan time (each step once) | Day −3 and day 0 reminders (email + SMS) |
| Late processing | Same job as reminders | Day +3 warning + `late`; day +7 Rs. 500 fee + guarantor + admin alert; day +15 +Rs. 1,000 + legal-notice flag; day +30 `defaulted` + blacklist |

---

## Deployment Architecture

| App | Platform | URL |
|---|---|---|
| `web/` | Vercel | qisttech.com |
| `portal/` | Vercel | portal.qisttech.com |
| `backend/` | Railway / Render | api.qisttech.com |
| PostgreSQL | Neon / Supabase | Managed |
| Redis | Upstash | Managed serverless |
| Images | Cloudinary | CDN delivered |

---

## Security Considerations

- All API routes behind HTTPS
- JWT tokens expire in 24 hours; refresh tokens in 7 days
- CNIC, ID images and bank receipts stored in private Cloudinary folders (signed URLs only)
- Customer personal data (name, phone, address, CNIC) never returned by partner routes
- Order price fields protected by a Postgres trigger
- Rate limiting on auth routes (prevent brute force)
- Input validation via Zod on all API endpoints
