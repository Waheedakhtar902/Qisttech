# QistTech — Database Design

## Overview

- **Database:** PostgreSQL 18 on Neon (project `crimson-math-83249549`, branch `production`)
- **ORM:** Prisma 7.x
- **Host:** Neon / Supabase (managed)

### Conventions
- **Money is stored as whole rupees (`INTEGER`).** Product prices in Pakistan are whole rupees, and installment math must be exact. Never use floats for money.
- Every status field is a real Postgres enum, so invalid values are impossible.
- Order price fields are **immutable after insert**, enforced by a database trigger (see [Price Lock Trigger](#price-lock-trigger)).
- Blacklisting is stored **only** in the `blacklist` table.

---

## Entity Relationship Summary

```
USERS ──────────────── STUDENTS   (1:1 optional)
  │ ─────────────────── PARTNERS  (1:1 optional)
  │ ─────────────────── GUARANTORS (1:1 optional)
  │ ─────────────────── BLACKLIST (1:1 optional)
  │ ─────────────────── NOTIFICATIONS (1:many)
  │
  ├──────────────────── ORDERS (1:many)
  │                        │
  │                        ├── INSTALLMENTS (1:many)
  │                        │        │
  │                        │        └── PAYMENTS (1:many)
  │                        │
  │                        └── TRACKING (1:many)
  │
PARTNERS ──────────────── PRODUCTS (1:many) ── PRODUCT_EDITS (1:many)
              │                │
              └────────────────┘
                    ORDERS (product_id + partner_id)
```

---

## Tables

### 1. users

```sql
Table: users

id                  UUID            PRIMARY KEY DEFAULT gen_random_uuid()
full_name           VARCHAR(255)    NOT NULL
email               VARCHAR(255)    UNIQUE NOT NULL
phone               VARCHAR(20)     UNIQUE NOT NULL
phone_verified      BOOLEAN         DEFAULT false
password_hash       VARCHAR(255)    NOT NULL
role                ENUM            NOT NULL
                    ('customer_general', 'customer_student', 'partner', 'admin')
cnic_number         VARCHAR(15)     UNIQUE
cnic_front_url      TEXT            -- private Cloudinary public_id
cnic_back_url       TEXT            -- private Cloudinary public_id
selfie_url          TEXT            -- private Cloudinary public_id
verification_status ENUM            DEFAULT 'pending'
                    ('pending', 'approved', 'rejected')
rejection_reason    TEXT
verification_submitted_at TIMESTAMP -- set when the customer submits for review; cleared on rejection
verified_by         UUID            → users.id (admin)
verified_at         TIMESTAMP
created_at          TIMESTAMP       DEFAULT now()
updated_at          TIMESTAMP       DEFAULT now()
```

Blacklist status is **not** stored here — check the `blacklist` table.

---

### 2. students

```sql
Table: students

id                  UUID            PRIMARY KEY DEFAULT gen_random_uuid()
user_id             UUID            UNIQUE NOT NULL → users.id
university_name     VARCHAR(255)    NOT NULL
university_email    VARCHAR(255)    UNIQUE NOT NULL
university_id_url   TEXT                       -- private file key; uploaded after signup
program             VARCHAR(255)
semester            VARCHAR(50)
email_verified      BOOLEAN         DEFAULT false
created_at          TIMESTAMP       DEFAULT now()
```

---

### 3. partners

```sql
Table: partners

id                  UUID            PRIMARY KEY DEFAULT gen_random_uuid()
user_id             UUID            UNIQUE NOT NULL → users.id
business_name       VARCHAR(255)    NOT NULL
contact_person      VARCHAR(255)    NOT NULL
address             TEXT
status              ENUM            DEFAULT 'active'
                    ('active', 'suspended', 'terminated')
created_at          TIMESTAMP       DEFAULT now()
updated_at          TIMESTAMP       DEFAULT now()
```

---

### 4. products

```sql
Table: products

id                  UUID            PRIMARY KEY DEFAULT gen_random_uuid()
partner_id          UUID            NOT NULL → partners.id
name                VARCHAR(255)    NOT NULL
category            ENUM            NOT NULL
                    ('laptop', 'phone', 'tablet', 'accessory', 'other')
brand               VARCHAR(100)
model               VARCHAR(255)
condition           ENUM            NOT NULL
                    ('new', 'grade_a', 'grade_b', 'grade_c')
description         TEXT
price               INTEGER         NOT NULL   -- whole rupees
specs               JSONB
color_options       TEXT[]          DEFAULT '{}'
storage_options     TEXT[]          DEFAULT '{}'
ram_options         TEXT[]          DEFAULT '{}'
images              TEXT[]          NOT NULL   -- public file keys (cldpub:/localpub:), 4–10; CHECK (cardinality(images) >= 4)
availability        ENUM            DEFAULT 'in_stock'
                    ('in_stock', 'out_of_stock')
approval_status     ENUM            DEFAULT 'pending'
                    ('pending', 'approved', 'rejected')
rejection_reason    TEXT
approved_by         UUID            → users.id (admin)
approved_at         TIMESTAMP
deleted_at          TIMESTAMP       -- soft delete (orders still reference product)
created_at          TIMESTAMP       DEFAULT now()
updated_at          TIMESTAMP       DEFAULT now()
```

**Note:** `specs` JSONB example:
```json
{
  "processor": "Intel Core i5 10th Gen",
  "ram": "8GB DDR4",
  "storage": "256GB SSD",
  "display": "15.6 inch FHD",
  "battery_health": "82%",
  "os": "Windows 11"
}
```

---

### 5. product_edits

Audit log for admin edits to products. Every admin change writes one row; the partner is notified.

```sql
Table: product_edits

id              UUID            PRIMARY KEY DEFAULT gen_random_uuid()
product_id      UUID            NOT NULL → products.id
edited_by       UUID            NOT NULL → users.id (admin)
changes         JSONB           NOT NULL   -- { "price": { "from": 85000, "to": 82000 }, ... }
reason          TEXT
created_at      TIMESTAMP       DEFAULT now()
```

---

### 6. orders

```sql
Table: orders

id                      UUID            PRIMARY KEY DEFAULT gen_random_uuid()
customer_id             UUID            NOT NULL → users.id
product_id              UUID            NOT NULL → products.id
partner_id              UUID            NOT NULL → partners.id
customer_type           ENUM            NOT NULL
                        ('student', 'general')
selected_color          VARCHAR(100)
selected_storage        VARCHAR(100)
selected_ram            VARCHAR(100)

-- Price locked at order CREATION (immutable — enforced by DB trigger)
product_price_at_order  INTEGER         NOT NULL   -- whole rupees
markup_percentage       DECIMAL(5,2)    NOT NULL   -- 7.00 or 10.00
markup_amount           INTEGER         NOT NULL   -- round(price × pct / 100)
service_fee             INTEGER         NOT NULL DEFAULT 1500
total_amount            INTEGER         NOT NULL   -- price + markup + fee
installment_plan        INTEGER         NOT NULL   -- CHECK (installment_plan IN (3, 6))
monthly_amount          INTEGER         NOT NULL   -- floor(total / plan); last installment absorbs remainder

delivery_address        TEXT            NOT NULL   -- never exposed to partners
delivery_notes          TEXT

status                  ENUM            DEFAULT 'pending'
                        ('pending', 'confirmed', 'preparing',
                         'ready_for_pickup', 'in_transit',
                         'delivered', 'completed', 'cancelled')

first_installment_paid  BOOLEAN         DEFAULT false
expires_at              TIMESTAMP       NOT NULL   -- created_at + 48h; unpaid pending → cancelled
cancelled_reason        TEXT
created_at              TIMESTAMP       DEFAULT now()
updated_at              TIMESTAMP       DEFAULT now()
```

---

### 7. installments

```sql
Table: installments

id                      UUID            PRIMARY KEY DEFAULT gen_random_uuid()
order_id                UUID            NOT NULL → orders.id
installment_number      INTEGER         NOT NULL   -- 1..plan
amount                  INTEGER         NOT NULL   -- whole rupees
due_date                DATE            NOT NULL
status                  ENUM            DEFAULT 'pending'
                        ('pending', 'paid', 'late', 'defaulted')
late_fee                INTEGER         DEFAULT 0  -- 0, 500, or 1500
late_stage              INTEGER         DEFAULT 0  -- last escalation step applied (makes daily job idempotent)
guarantor_contacted_at  TIMESTAMP
legal_notice_flagged_at TIMESTAMP
paid_at                 TIMESTAMP
reminder_sent_at        TIMESTAMP
created_at              TIMESTAMP       DEFAULT now()
updated_at              TIMESTAMP       DEFAULT now()

UNIQUE(order_id, installment_number)
```

**Installment schedule generation** (at order creation):
- Installment 1 is due immediately (`due_date` = order date); it must be paid within 48h or the order expires.
- Installments 2..n are due monthly after the order is confirmed.
- Amounts: installments 1..n−1 = `floor(total / n)`; installment n = `total − floor(total / n) × (n − 1)`.

Example (student, product Rs. 80,000, 6 months):
```
total   = 80,000 + 5,600 + 1,500 = 87,100
base    = floor(87,100 / 6)       = 14,516
1–5     = 14,516 each             = 72,580
6       = 87,100 − 72,580         = 14,520
```

**Late escalation** (daily job, driven by `late_stage`):

| Days past due | Stage | Action |
|---|---|---|
| +3 | 1 | Warning sent; status → `late` |
| +7 | 2 | `late_fee` = 500; guarantor contacted; admin alerted |
| +15 | 3 | `late_fee` = 1,500; `legal_notice_flagged_at` set |
| +30 | 4 | status → `defaulted`; customer inserted into `blacklist` |

---

### 8. payments

All MVP payments are bank transfers confirmed by an admin.

```sql
Table: payments

id                      UUID            PRIMARY KEY DEFAULT gen_random_uuid()
order_id                UUID            NOT NULL → orders.id
installment_id          UUID            NOT NULL → installments.id
amount                  INTEGER         NOT NULL   -- installment amount + any late fee
method                  ENUM            NOT NULL DEFAULT 'bank_transfer'
                        ('bank_transfer')          -- card gateway added post-MVP
status                  ENUM            DEFAULT 'pending'
                        ('pending', 'confirmed', 'rejected')

bank_receipt_url        TEXT                       -- private storage key; required by the API for installments 2..n, optional for the first
bank_reference_number   VARCHAR(100)
rejection_reason        TEXT
reviewed_by             UUID            → users.id (admin)
reviewed_at             TIMESTAMP

created_at              TIMESTAMP       DEFAULT now()
updated_at              TIMESTAMP       DEFAULT now()
```

---

### 9. tracking

```sql
Table: tracking

id              UUID            PRIMARY KEY DEFAULT gen_random_uuid()
order_id        UUID            NOT NULL → orders.id
status          ENUM            NOT NULL   -- same enum as orders.status
notes           TEXT
updated_by_id   UUID            → users.id (NULL when set by the system)
updated_by_role ENUM            NOT NULL
                ('admin', 'partner', 'system')
created_at      TIMESTAMP       DEFAULT now()
```

Who may set which status:

| Status | Set by |
|---|---|
| pending | system |
| confirmed | system (on first payment confirmation) |
| preparing, ready_for_pickup | partner |
| in_transit, delivered | admin (on behalf of rider) |
| completed | system (final installment confirmed) |
| cancelled | system (48h expiry) or admin |

---

### 10. guarantors

```sql
Table: guarantors

id              UUID            PRIMARY KEY DEFAULT gen_random_uuid()
user_id         UUID            UNIQUE NOT NULL → users.id
full_name       VARCHAR(255)    NOT NULL
cnic_number     VARCHAR(15)     NOT NULL
phone           VARCHAR(20)     NOT NULL
relationship    VARCHAR(100)    NOT NULL   -- 'parent', 'guardian', 'sibling'
verified        BOOLEAN         DEFAULT false
created_at      TIMESTAMP       DEFAULT now()
```

---

### 11. notifications

```sql
Table: notifications

id              UUID            PRIMARY KEY DEFAULT gen_random_uuid()
user_id         UUID            NOT NULL → users.id
type            ENUM            NOT NULL
                ('verification_approved', 'verification_rejected',
                 'order_placed', 'order_confirmed', 'order_cancelled',
                 'order_status_changed', 'order_delivered',
                 'payment_reminder', 'payment_received', 'payment_rejected',
                 'payment_late', 'late_fee_applied', 'legal_notice',
                 'product_approved', 'product_rejected', 'product_edited_by_admin',
                 'admin_escalation')
title           VARCHAR(255)    NOT NULL
message         TEXT            NOT NULL
channel         ENUM            NOT NULL ('email', 'sms', 'in_app')
sent            BOOLEAN         DEFAULT false
sent_at         TIMESTAMP
read_at         TIMESTAMP       -- in_app only
created_at      TIMESTAMP       DEFAULT now()
```

---

### 12. blacklist

**Single source of truth** for blacklisted users. Order creation must reject any customer with a row here.

```sql
Table: blacklist

id              UUID            PRIMARY KEY DEFAULT gen_random_uuid()
user_id         UUID            UNIQUE NOT NULL → users.id
reason          ENUM            NOT NULL ('payment_default', 'fraud', 'manual')
notes           TEXT
blacklisted_by  UUID            → users.id (admin; NULL when automatic default)
created_at      TIMESTAMP       DEFAULT now()
```

---

## Prisma Schema (backend/prisma/schema.prisma)

Copied from `backend/prisma/schema.prisma` (the source of truth). Models are PascalCase/camelCase in TypeScript and mapped with `@@map` / `@map` to the snake_case table and column names used throughout this document.

> Prisma 7: the connection URL lives in `prisma.config.ts`, not in the `datasource` block. Verify generator settings against the Prisma 7 docs at setup.

```prisma
// Source of truth for the data model. Keep in sync with docs/database.md
// and shared/src/enums.ts.

generator client {
  provider            = "prisma-client"
  output              = "../src/generated/prisma"
  runtime             = "nodejs"
  moduleFormat        = "esm"
  importFileExtension = "js"
}

datasource db {
  provider = "postgresql"
}

// ─── Enums ──────────────────────────────────────────────

enum Role {
  admin
  partner
  customer_general
  customer_student
}

enum VerificationStatus {
  pending
  approved
  rejected
}

enum PartnerStatus {
  active
  suspended
  terminated
}

enum ProductCategory {
  laptop
  phone
  tablet
  accessory
  other
}

enum ProductCondition {
  new
  grade_a
  grade_b
  grade_c
}

enum Availability {
  in_stock
  out_of_stock
}

enum ApprovalStatus {
  pending
  approved
  rejected
}

enum CustomerType {
  student
  general
}

enum OrderStatus {
  pending
  confirmed
  preparing
  ready_for_pickup
  in_transit
  delivered
  completed
  cancelled
}

enum InstallmentStatus {
  pending
  paid
  late
  defaulted
}

enum PaymentMethod {
  bank_transfer
}

enum PaymentStatus {
  pending
  confirmed
  rejected
}

enum TrackingActor {
  admin
  partner
  system
}

enum NotificationType {
  verification_approved
  verification_rejected
  order_placed
  order_confirmed
  order_cancelled
  order_status_changed
  order_delivered
  payment_reminder
  payment_received
  payment_rejected
  payment_late
  late_fee_applied
  legal_notice
  product_approved
  product_rejected
  product_edited_by_admin
  admin_escalation
}

enum NotificationChannel {
  email
  sms
  in_app
}

enum BlacklistReason {
  payment_default
  fraud
  manual
}

// ─── Models ─────────────────────────────────────────────

model User {
  id                      String             @id @default(uuid())
  fullName                String             @map("full_name")
  email                   String             @unique
  phone                   String             @unique
  phoneVerified           Boolean            @default(false) @map("phone_verified")
  passwordHash            String             @map("password_hash")
  role                    Role
  cnicNumber              String?            @unique @map("cnic_number")
  cnicFrontUrl            String?            @map("cnic_front_url")
  cnicBackUrl             String?            @map("cnic_back_url")
  selfieUrl               String?            @map("selfie_url")
  verificationStatus      VerificationStatus @default(pending) @map("verification_status")
  rejectionReason         String?            @map("rejection_reason")
  verificationSubmittedAt DateTime?          @map("verification_submitted_at")
  verifiedBy              String?            @map("verified_by")
  verifiedAt              DateTime?          @map("verified_at")
  createdAt               DateTime           @default(now()) @map("created_at")
  updatedAt               DateTime           @updatedAt @map("updated_at")

  student          Student?
  partner          Partner?
  guarantor        Guarantor?
  blacklist        Blacklist?     @relation("BlacklistedUser")
  blacklistedUsers Blacklist[]    @relation("BlacklistedByAdmin")
  orders           Order[]
  notifications    Notification[]
  productEdits     ProductEdit[]

  @@index([verificationStatus])
  @@index([role])
  @@map("users")
}

model Student {
  id              String   @id @default(uuid())
  userId          String   @unique @map("user_id")
  universityName  String   @map("university_name")
  universityEmail String   @unique @map("university_email")
  universityIdUrl String?  @map("university_id_url")
  program         String?
  semester        String?
  emailVerified   Boolean  @default(false) @map("email_verified")
  createdAt       DateTime @default(now()) @map("created_at")

  user User @relation(fields: [userId], references: [id])

  @@map("students")
}

model Partner {
  id            String        @id @default(uuid())
  userId        String        @unique @map("user_id")
  businessName  String        @map("business_name")
  contactPerson String        @map("contact_person")
  address       String?
  status        PartnerStatus @default(active)
  createdAt     DateTime      @default(now()) @map("created_at")
  updatedAt     DateTime      @updatedAt @map("updated_at")

  user     User      @relation(fields: [userId], references: [id])
  products Product[]
  orders   Order[]

  @@map("partners")
}

model Product {
  id              String           @id @default(uuid())
  partnerId       String           @map("partner_id")
  name            String
  category        ProductCategory
  brand           String?
  model           String?
  condition       ProductCondition
  description     String?
  price           Int
  specs           Json?
  colorOptions    String[]         @default([]) @map("color_options")
  storageOptions  String[]         @default([]) @map("storage_options")
  ramOptions      String[]         @default([]) @map("ram_options")
  images          String[]
  availability    Availability     @default(in_stock)
  approvalStatus  ApprovalStatus   @default(pending) @map("approval_status")
  rejectionReason String?          @map("rejection_reason")
  approvedBy      String?          @map("approved_by")
  approvedAt      DateTime?        @map("approved_at")
  deletedAt       DateTime?        @map("deleted_at")
  createdAt       DateTime         @default(now()) @map("created_at")
  updatedAt       DateTime         @updatedAt @map("updated_at")

  partner Partner       @relation(fields: [partnerId], references: [id])
  orders  Order[]
  edits   ProductEdit[]

  @@index([partnerId])
  @@index([approvalStatus, availability])
  @@map("products")
}

model ProductEdit {
  id        String   @id @default(uuid())
  productId String   @map("product_id")
  editedBy  String   @map("edited_by")
  changes   Json
  reason    String?
  createdAt DateTime @default(now()) @map("created_at")

  product Product @relation(fields: [productId], references: [id])
  admin   User    @relation(fields: [editedBy], references: [id])

  @@index([productId])
  @@map("product_edits")
}

model Order {
  id                   String       @id @default(uuid())
  customerId           String       @map("customer_id")
  productId            String       @map("product_id")
  partnerId            String       @map("partner_id")
  customerType         CustomerType @map("customer_type")
  selectedColor        String?      @map("selected_color")
  selectedStorage      String?      @map("selected_storage")
  selectedRam          String?      @map("selected_ram")
  productPriceAtOrder  Int          @map("product_price_at_order")
  markupPercentage     Decimal      @map("markup_percentage") @db.Decimal(5, 2)
  markupAmount         Int          @map("markup_amount")
  serviceFee           Int          @default(1500) @map("service_fee")
  totalAmount          Int          @map("total_amount")
  installmentPlan      Int          @map("installment_plan")
  monthlyAmount        Int          @map("monthly_amount")
  deliveryAddress      String       @map("delivery_address")
  deliveryNotes        String?      @map("delivery_notes")
  status               OrderStatus  @default(pending)
  firstInstallmentPaid Boolean      @default(false) @map("first_installment_paid")
  expiresAt            DateTime     @map("expires_at")
  cancelledReason      String?      @map("cancelled_reason")
  createdAt            DateTime     @default(now()) @map("created_at")
  updatedAt            DateTime     @updatedAt @map("updated_at")

  customer     User          @relation(fields: [customerId], references: [id])
  product      Product       @relation(fields: [productId], references: [id])
  partner      Partner       @relation(fields: [partnerId], references: [id])
  installments Installment[]
  payments     Payment[]
  tracking     Tracking[]

  @@index([customerId])
  @@index([partnerId])
  @@index([status])
  @@index([status, expiresAt])
  @@map("orders")
}

model Installment {
  id                   String            @id @default(uuid())
  orderId              String            @map("order_id")
  installmentNumber    Int               @map("installment_number")
  amount               Int
  dueDate              DateTime          @map("due_date") @db.Date
  status               InstallmentStatus @default(pending)
  lateFee              Int               @default(0) @map("late_fee")
  lateStage            Int               @default(0) @map("late_stage")
  guarantorContactedAt DateTime?         @map("guarantor_contacted_at")
  legalNoticeFlaggedAt DateTime?         @map("legal_notice_flagged_at")
  paidAt               DateTime?         @map("paid_at")
  reminderSentAt       DateTime?         @map("reminder_sent_at")
  createdAt            DateTime          @default(now()) @map("created_at")
  updatedAt            DateTime          @updatedAt @map("updated_at")

  order    Order     @relation(fields: [orderId], references: [id])
  payments Payment[]

  @@unique([orderId, installmentNumber])
  @@index([dueDate])
  @@index([status])
  @@map("installments")
}

model Payment {
  id                  String        @id @default(uuid())
  orderId             String        @map("order_id")
  installmentId       String        @map("installment_id")
  amount              Int
  method              PaymentMethod @default(bank_transfer)
  status              PaymentStatus @default(pending)
  bankReceiptUrl      String?       @map("bank_receipt_url")
  bankReferenceNumber String?       @map("bank_reference_number")
  rejectionReason     String?       @map("rejection_reason")
  reviewedBy          String?       @map("reviewed_by")
  reviewedAt          DateTime?     @map("reviewed_at")
  createdAt           DateTime      @default(now()) @map("created_at")
  updatedAt           DateTime      @updatedAt @map("updated_at")

  order       Order       @relation(fields: [orderId], references: [id])
  installment Installment @relation(fields: [installmentId], references: [id])

  @@index([status])
  @@index([installmentId])
  @@map("payments")
}

model Tracking {
  id            String        @id @default(uuid())
  orderId       String        @map("order_id")
  status        OrderStatus
  notes         String?
  updatedById   String?       @map("updated_by_id")
  updatedByRole TrackingActor @map("updated_by_role")
  createdAt     DateTime      @default(now()) @map("created_at")

  order Order @relation(fields: [orderId], references: [id])

  @@index([orderId])
  @@map("tracking")
}

model Guarantor {
  id           String   @id @default(uuid())
  userId       String   @unique @map("user_id")
  fullName     String   @map("full_name")
  cnicNumber   String   @map("cnic_number")
  phone        String
  relationship String
  verified     Boolean  @default(false)
  createdAt    DateTime @default(now()) @map("created_at")

  user User @relation(fields: [userId], references: [id])

  @@map("guarantors")
}

model Notification {
  id        String              @id @default(uuid())
  userId    String              @map("user_id")
  type      NotificationType
  title     String
  message   String
  channel   NotificationChannel
  sent      Boolean             @default(false)
  sentAt    DateTime?           @map("sent_at")
  readAt    DateTime?           @map("read_at")
  createdAt DateTime            @default(now()) @map("created_at")

  user User @relation(fields: [userId], references: [id])

  @@index([userId, createdAt])
  @@map("notifications")
}

model Blacklist {
  id            String          @id @default(uuid())
  userId        String          @unique @map("user_id")
  reason        BlacklistReason
  notes         String?
  blacklistedBy String?         @map("blacklisted_by")
  createdAt     DateTime        @default(now()) @map("created_at")

  user  User  @relation("BlacklistedUser", fields: [userId], references: [id])
  admin User? @relation("BlacklistedByAdmin", fields: [blacklistedBy], references: [id])

  @@map("blacklist")
}
```

---

## Raw SQL Migrations

Prisma can't express these, so they are hand-written at the end of `backend/prisma/migrations/20261206000000_init/migration.sql` (applied 2026-12-06). Migration `20261206010000_verification_submission` adds `users.verification_submitted_at` and makes `students.university_id_url` nullable. Future raw SQL goes in a new migration created with `--create-only` and edited before applying.

### Price Lock Trigger

Order price fields can never change after insert, whatever path the update comes from.

```sql
CREATE OR REPLACE FUNCTION prevent_order_price_change()
RETURNS trigger AS $$
BEGIN
  IF NEW.product_price_at_order IS DISTINCT FROM OLD.product_price_at_order
     OR NEW.markup_percentage   IS DISTINCT FROM OLD.markup_percentage
     OR NEW.markup_amount       IS DISTINCT FROM OLD.markup_amount
     OR NEW.service_fee         IS DISTINCT FROM OLD.service_fee
     OR NEW.total_amount        IS DISTINCT FROM OLD.total_amount
     OR NEW.installment_plan    IS DISTINCT FROM OLD.installment_plan
     OR NEW.monthly_amount      IS DISTINCT FROM OLD.monthly_amount
  THEN
    RAISE EXCEPTION 'Order % price fields are locked', OLD.id
      USING ERRCODE = 'check_violation';
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER orders_price_lock
BEFORE UPDATE ON orders
FOR EACH ROW EXECUTE FUNCTION prevent_order_price_change();
```

Installment `amount` is likewise locked (late fees are stored separately in `late_fee`):

```sql
CREATE OR REPLACE FUNCTION prevent_installment_amount_change()
RETURNS trigger AS $$
BEGIN
  IF NEW.amount IS DISTINCT FROM OLD.amount THEN
    RAISE EXCEPTION 'Installment % amount is locked', OLD.id
      USING ERRCODE = 'check_violation';
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER installments_amount_lock
BEFORE UPDATE ON installments
FOR EACH ROW EXECUTE FUNCTION prevent_installment_amount_change();
```

### Check Constraints

```sql
ALTER TABLE products ADD CONSTRAINT products_min_4_images
  CHECK (cardinality(images) >= 4);

ALTER TABLE products ADD CONSTRAINT products_price_positive
  CHECK (price > 0);

ALTER TABLE orders ADD CONSTRAINT orders_plan_3_or_6
  CHECK (installment_plan IN (3, 6));
```

---

## Redis Usage

| Key Pattern | Purpose | TTL |
|---|---|---|
| `otp:phone:{phone}` | Phone OTP verification | 5 minutes |
| `otp:email:{email}` | Email OTP verification (stored as an HMAC; plus `:attempts`, `:cooldown`, `:hourly` counters) | 5 minutes |
| `session:{userId}:{jti}` | One refresh-token session (rotated on each refresh) | 7 days |
| `rate:auth:login:{ip}` / `rate:auth:signup:{ip}` | Rate limits (5 failed logins / 10 signups) | 15 minutes |
| `catalog:version` | Catalog cache version, bumped on every product change | 30 days |
| `catalog:v{version}:list:{hash}` / `…:detail:{hash}` | Cached catalog pages and product details | 10 minutes |
