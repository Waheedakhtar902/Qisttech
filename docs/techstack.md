# QistTech — Tech Stack

## Overview

QistTech is built as a TypeScript-first monorepo with three separate applications sharing one backend API and common type definitions.

---

## Monorepo Structure

```
qisttech/
├── web/          → Customer Platform    (Next.js)
├── portal/       → Admin+Partner Portal (Next.js)
├── backend/      → REST API             (Express.js)
├── shared/       → Common Types         (TypeScript)
└── package.json  → Root (pnpm workspaces)
```

---

## Frontend — web/ and portal/

> **Version policy:** versions below were checked against the npm registry on 2026-12-06. At setup, check again, pin exact versions, and use **one TypeScript version across the whole repo**. Use stable releases only (e.g. Prisma's `latest` tag currently points at an 8.0 release candidate — use 7.x stable).

| Layer | Technology | Version | Purpose |
|---|---|---|---|
| Framework | Next.js | 16.x (App Router) | Both web and portal apps |
| UI Library | React | 19.3.x | — |
| Language | TypeScript | 7.x (strict mode) | Type safety throughout |
| Styling | Tailwind CSS | 4.3.x | Utility-first styling |
| Component Library | shadcn/ui | Latest | Built on Radix UI primitives |
| Table Library | @tanstack/react-table | Latest | Order lists, product tables, admin tables |
| State Management | Zustand | Latest | Cart state, user session, UI state |
| Form Handling | React Hook Form | Latest | All signup, product, and order forms |
| Form Validation | Zod | 4.x | Client-side schema validation |
| Charts | Recharts | Latest | Admin dashboard analytics |
| HTTP Client | Axios | Latest | API calls to backend |
| Build Tool | Turbopack | Built-in | Fast Next.js development builds |

---

## Backend — backend/

| Layer | Technology | Version | Purpose |
|---|---|---|---|
| Framework | Express.js | 5.x | REST API server |
| Language | TypeScript | 7.x | Full type safety |
| Runtime | Node.js | ≥ 24 (LTS) | Server runtime |
| Module System | ESM only | — | `import.meta.dirname` instead of `__dirname` |
| ORM | Prisma | 7.x (stable) | Type-safe database access |
| Validation | Zod | 4.x | Request body validation |
| Authentication | JSON Web Tokens (JWT) | Latest | Stateless auth with roles |
| File Upload | Multer | Latest | Handles CNIC, ID, product image and bank receipt uploads |
| Scheduled Jobs | node-cron (or host cron) | Latest | Order expiry, reminders, late fees, defaults |
| Testing | Vitest | 5.x | Unit and integration tests; route tests run on in-memory Postgres (PGlite) |
| Linting | oxlint | 1.x | Fast linting |

---

## Database & Storage

| Layer | Technology | Purpose |
|---|---|---|
| Primary Database | PostgreSQL (v14+) | All application data |
| ORM | Prisma | Schema management, migrations, queries |
| Caching | Redis (Upstash) | OTP storage, session cache, rate limiting |
| Image Storage | Cloudinary | Product images (public); CNIC, ID and bank receipts (private) |

### Why PostgreSQL?
- Strong relational integrity for financial data (orders, installments, payments)
- JSONB support for flexible product specs
- Proven reliability for transactional data
- Required for Prisma's full feature set

### Why Redis?
- OTP expiry (5-minute TTL) — perfect use case
- Rate limiting on auth endpoints
- Session caching to reduce DB load
- Fast reads for frequently accessed data

### Why Cloudinary?
- Private folder support for sensitive documents (CNIC)
- Automatic image optimization and CDN delivery
- Generous free tier (25GB storage)
- Simple upload API compatible with Multer

---

## External Services

| Service | Purpose | Why Chosen |
|---|---|---|
| Resend | Transactional emails (OTP, order updates, payment reminders) | Developer-friendly, generous free tier, great deliverability |
| Twilio / Netsol | SMS OTP + payment reminders | Twilio for reliability; Netsol as Pakistan-local alternative |

### Payment Flow — Bank Transfer (MVP, only method)
```
Customer transfers installment amount (+ any late fee) to company bank account
Customer uploads receipt screenshot (+ optional reference number) → private Cloudinary
Payment row created (status: pending) → appears in admin receipt queue
Admin reviews receipt:
  ├─ Confirm → installment paid → (first installment: order confirmed) → customer notified
  └─ Reject (with reason) → customer notified → may upload a new receipt
```

### Card Payments (post-MVP)
Stripe does not onboard Pakistani businesses directly, so card payments are deferred. When added, choose a local gateway (e.g. JazzCash, Easypaisa, Safepay) or Stripe via a foreign entity, put it behind a provider-agnostic payment interface, and add saved-payment-method fields for automatic monthly charges. Any webhook must verify its signature.

---

## DevOps & Deployment

| Layer | Technology | Purpose |
|---|---|---|
| Package Manager | pnpm | Monorepo workspace management |
| Version Control | GitHub | Source control, collaboration |
| Frontend Hosting | Vercel | Next.js optimized, free tier, instant deploys |
| Backend Hosting | Railway / Render | Simple Express.js deployment, free tier available |
| Database Hosting | Neon / Supabase | Managed PostgreSQL, free tier, automatic backups |
| Redis Hosting | Upstash | Serverless Redis, free tier, pay-per-use |
| Environment Management | dotenv | Local development secrets |
| CI/CD | GitHub Actions (future) | Automated testing and deployment |

---

## Package Summary

### Frontend (web/ and portal/)
```json
{
  "dependencies": {
    "next": "^16.5",
    "react": "^19.3",
    "react-dom": "^19.3",
    "typescript": "^7.0",
    "tailwindcss": "^4.3.5",
    "@radix-ui/react-*": "latest",
    "shadcn-ui": "latest",
    "@tanstack/react-table": "latest",
    "react-hook-form": "latest",
    "zod": "^4.6",
    "zustand": "latest",
    "recharts": "latest",
    "axios": "latest"
  }
}
```

### Backend (backend/)
```json
{
  "dependencies": {
    "express": "^5.3",
    "typescript": "^7.0",
    "@prisma/client": "^7.10",
    "zod": "^4.6",
    "jsonwebtoken": "latest",
    "bcrypt": "latest",
    "multer": "latest",
    "cloudinary": "latest",
    "node-cron": "latest",
    "resend": "latest",
    "twilio": "latest",
    "redis": "latest",
    "cors": "latest",
    "helmet": "latest",
    "express-rate-limit": "latest"
  },
  "devDependencies": {
    "prisma": "^7.10",
    "vitest": "^5.1",
    "oxlint": "^1.96",
    "@types/express": "latest",
    "@types/jsonwebtoken": "latest",
    "@types/multer": "latest",
    "@types/bcrypt": "latest"
  }
}
```

---

## Security Stack

| Concern | Solution |
|---|---|
| Authentication | JWT access token (24h, in memory) + rotating refresh token (7d, HttpOnly cookie per app) |
| Authorization | Role-based middleware (admin/partner/customer) |
| Input validation | Zod schemas on all API endpoints |
| Password storage | bcrypt hashing (`bcryptjs`, pure-JS, cost 12) |
| Rate limiting | express-rate-limit on auth routes |
| HTTP security headers | helmet middleware |
| CORS | Configured whitelist of allowed origins |
| File upload security | File type + size validation in Multer |
| Sensitive images | CNIC, IDs and bank receipts in private Cloudinary folders (signed URLs) |
| Price integrity | Postgres trigger blocks changes to order price fields |
| Partner privacy | Partner route responses never include customer personal data |
| Secrets management | Environment variables only — never hardcoded |

---

## Role-Based Access Control

```
Roles defined in JWT:
├── admin
├── partner
├── customer_student
└── customer_general
(No rider role — admin records pickup/delivery on the rider's behalf)

Route matrix:
├── GET  /catalog/*           → Public (no auth)
├── POST /auth/*              → Public
├── ALL  /customer/*          → customer_student OR customer_general (verified)
├── ALL  /partner/*           → partner only
└── ALL  /admin/*             → admin only
```

---

## Development Environment

```bash
# Install dependencies
pnpm install

# Run all apps simultaneously
pnpm dev

# Run individual apps
pnpm --filter web dev          # Customer platform → localhost:3000
pnpm --filter portal dev       # Admin+Partner portal → localhost:3001
pnpm --filter backend dev      # API server → localhost:4000

# Database
pnpm --filter backend prisma migrate dev    # Run migrations
pnpm --filter backend prisma studio         # View database GUI

# Testing
pnpm --filter backend test     # Run Vitest tests
```

---

## Environment Variables

### backend/.env
```env
DATABASE_URL=postgresql://...
REDIS_URL=redis://...
JWT_SECRET=...
JWT_REFRESH_SECRET=...
CLOUDINARY_CLOUD_NAME=...
CLOUDINARY_API_KEY=...
CLOUDINARY_API_SECRET=...
RESEND_API_KEY=...
TWILIO_ACCOUNT_SID=...
TWILIO_AUTH_TOKEN=...
TWILIO_PHONE_NUMBER=...
GENERAL_SIGNUP_ENABLED=false
CORS_ORIGINS=http://localhost:3000,http://localhost:3001
NODE_ENV=development
PORT=4000
```

### web/.env.local
```env
NEXT_PUBLIC_API_URL=http://localhost:4000/v1
# general-signup flag comes from GET /v1/auth/config
```

### portal/.env.local
```env
NEXT_PUBLIC_API_URL=http://localhost:4000/v1
```

---

## Tech Stack Decision Summary

| Decision | Chosen | Reason |
|---|---|---|
| Language | TypeScript everywhere | Type safety, consistency, shared types across apps |
| Frontend | Next.js App Router | SSR for catalog SEO, modern React patterns |
| Backend | Express.js 5 | Team familiarity, lightweight, flexible |
| Database | PostgreSQL + Prisma | Financial data integrity, type-safe queries |
| Payments | Bank transfer (MVP); card gateway later | Stripe doesn't onboard PK businesses directly; bank transfer works for everyone at launch |
| Images | Cloudinary | Private folder for sensitive docs, free CDN |
| Cache | Redis (Upstash) | OTP TTL, rate limiting, session management |
| Monorepo | pnpm workspaces | Shared types, single repo management |
| Deployment | Vercel + Railway | Zero-config Next.js + simple Express hosting |
