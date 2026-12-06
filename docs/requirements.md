# QistTech — Requirements Document

## 1. Functional Requirements

---

### 1.1 Customer Platform (web/)

#### 1.1.1 Public Catalog (No Login Required)
- FR-01: System shall display all approved, in-stock products publicly
- FR-02: Each product shall display name, images (min 4), price, specs, condition grade, and category
- FR-03: Customer shall be able to filter products by category, price range, and condition
- FR-04: Customer shall be able to view full product detail page
- FR-05: System shall prompt customer to sign up when attempting to view installment plans

#### 1.1.2 Customer Registration — General Public
> Launch is students-first. The general public flow is fully built but hidden behind the `GENERAL_SIGNUP_ENABLED` feature flag (API returns 403 and the web UI hides the option while it is off).

- FR-83: General public signup shall be available only when `GENERAL_SIGNUP_ENABLED` is on
- FR-06: Customer shall be able to sign up with full name, email, phone, and password
- FR-07: System shall send OTP to phone number for verification
- FR-08: Customer shall upload CNIC front and back images
- FR-09: Customer shall upload a live selfie
- FR-10: Account shall be set to "pending" until manually approved by admin

#### 1.1.3 Customer Registration — Student
- FR-11: Student shall select "Sign up as Student" at registration
- FR-12: Student shall provide university name, program, and semester
- FR-13: Student shall provide university email — system sends OTP to verify
- FR-14: Student shall upload university ID card photo
- FR-15: Student shall complete all general public requirements (FR-06 to FR-09)
- FR-16: Student account shall be set to "pending" until manually approved by admin

#### 1.1.4 Installment Calculator
- FR-17: Verified customer shall see installment plans on each product
- FR-18: System shall auto-apply correct markup based on customer type:
  - General Public: 10% markup + Rs. 1,500 service fee
  - Student: 7% markup + Rs. 1,500 service fee
- FR-19: System shall show monthly amount for 3-month and 6-month plans
- FR-84: Installment amounts shall be whole rupees: installments 1..n−1 = floor(total ÷ n); the last installment absorbs the remainder
- FR-20: Customer shall select preferred plan before placing order

#### 1.1.5 Order Placement
- FR-21: Verified customer shall select product variant (color, storage, RAM if applicable)
- FR-22: Customer shall select installment plan (3 or 6 months)
- FR-23: Customer shall provide delivery address
- FR-24: Customer shall pay first installment to confirm order
- FR-25: Product price shall be locked at order creation — no changes after
- FR-85: An order with no confirmed first payment shall be cancelled automatically 48 hours after creation
- FR-26: Order confirmation email and SMS shall be sent to customer

#### 1.1.6 Payment
> MVP payments are bank transfer only. A card gateway (local Pakistani gateway or Stripe) is post-MVP.

- FR-27: Customer shall pay every installment, including the first, by bank transfer
- FR-28: Customer shall upload the payment receipt (and optional bank reference number) for admin confirmation
- FR-29: ~~Remaining installments auto-charged via Stripe~~ — replaced: customer pays each monthly installment manually by bank transfer; reminders drive collection (see BR-11/12, BR-15–17)
- FR-30: Customer shall receive payment reminders 3 days before and on the due date
- FR-31: Customer shall receive confirmation SMS/email after each confirmed payment
- FR-86: Customer shall be notified with a reason if a receipt is rejected, and may upload a new one

#### 1.1.7 Order Tracking
- FR-32: Customer shall view real-time order status on order page
- FR-33: Tracking statuses: Pending → Confirmed → Preparing → Ready → In Transit → Delivered
- FR-34: Customer shall receive notification at each status change

#### 1.1.8 Customer Dashboard
- FR-35: Customer shall view all current and past orders
- FR-36: Customer shall view installment schedule per order
- FR-37: Customer shall view payment history
- FR-38: Customer shall view verification status of their account

---

### 1.2 Partner Portal (portal/ — role: partner)

#### 1.2.1 Authentication
- FR-39: Partner shall log in with email and password
- FR-40: System shall redirect partner to /partner/dashboard based on role in JWT

#### 1.2.2 Product Management
- FR-41: Partner shall add new product with: name, category, brand, model, condition, price, description, specs, color/storage/RAM options
- FR-42: Partner shall upload minimum 4 images per product (enforced — cannot submit without 4)
- FR-43: Product shall go to admin approval queue after submission
- FR-44: Partner shall be notified if product is approved or rejected (with reason)
- FR-45: Partner shall edit product details and price at any time
- FR-46: Price changes shall NOT affect existing orders (any order already created)
- FR-47: Partner shall toggle product availability (in stock / out of stock)
- FR-48: Out-of-stock products shall be hidden from customer catalog automatically

#### 1.2.3 Order Management
- FR-49: Partner shall view all orders containing their products
- FR-50: Partner shall see order details: order ID, product, variant, installment plan, and sourcing deadline
- FR-51: Partner shall NOT see any customer personal data — no name, phone, email, CNIC, or delivery address (the platform's own rider handles delivery)
- FR-52: Partner shall update order tracking status (`preparing`, `ready_for_pickup` only) with optional notes
- FR-53: Partner shall mark order as "Ready for Pickup" when item is prepared

#### 1.2.4 Partner Dashboard
- FR-54: Partner shall see total active orders, completed orders, and pending approval products
- FR-55: Partner shall see recent order activity

---

### 1.3 Admin Portal (portal/ — role: admin)

#### 1.3.1 Authentication
- FR-56: Admin shall log in with email and password
- FR-57: System shall redirect admin to /admin/dashboard based on role in JWT

#### 1.3.2 Customer Verification
- FR-58: Admin shall view queue of pending customer verifications
- FR-59: Admin shall view submitted CNIC images and selfie per customer
- FR-60: Admin shall view student ID and university email verification status
- FR-61: Admin shall approve or reject customer with optional rejection reason
- FR-62: Customer shall be notified of approval or rejection via email and SMS

#### 1.3.3 Product Approval
- FR-63: Admin shall view queue of pending product submissions from partners
- FR-64: Admin shall view all product details, specs, and images
- FR-65: Admin shall approve or reject product with rejection reason
- FR-66: Partner shall be notified of product approval or rejection
- FR-87: Admin shall edit any product's price and details; every edit shall be logged (who, when, before/after, reason) and the partner notified

#### 1.3.4 Order Management
- FR-67: Admin shall view all orders across all partners
- FR-68: Admin shall filter orders by status, partner, customer type, and date range
- FR-69: Admin shall confirm or reject bank transfer payments after receipt review (queue of pending receipts)
- FR-70: Admin shall manually update order status if needed
- FR-88: Admin shall record `in_transit` and `delivered` on behalf of the rider (riders have no login)

#### 1.3.5 Payment & Installment Management
- FR-71: Admin shall view all installment schedules
- FR-72: Admin shall view overdue installments
- FR-73: Admin shall manually apply late fees (in addition to the automatic schedule)
- FR-74: Admin shall flag defaulters and add to blacklist (automatic at day 30; manual any time with reason)
- FR-89: Admin shall be alerted when an installment reaches 7 days overdue and when a legal-notice flag is raised at day 15
- FR-75: Admin shall view payment history per customer and per order

#### 1.3.6 Partner Management
- FR-76: Admin shall view all registered partners
- FR-77: Admin shall suspend or reactivate partner accounts
- FR-78: Admin shall create partner accounts

#### 1.3.7 Analytics Dashboard
- FR-79: Admin shall view total orders, revenue, and defaults at a glance
- FR-80: Admin shall view monthly revenue trend (chart)
- FR-81: Admin shall view order breakdown by status (chart)
- FR-82: Admin shall export order and payment reports as CSV

---

## 2. Non-Functional Requirements

### 2.1 Performance
- NFR-01: Product catalog page shall load within 2 seconds
- NFR-02: API response time shall be under 500ms for standard requests
- NFR-03: Image uploads shall be processed asynchronously (no blocking)

### 2.2 Security
- NFR-04: All API routes shall be protected by JWT authentication (except public routes)
- NFR-05: Role-based access control shall be enforced on every protected route
- NFR-06: CNIC images, ID images, and bank receipts shall be stored in private Cloudinary folders (signed URLs only)
- NFR-07: Customer personal data shall not be accessible to partner portal
- NFR-08: All inputs shall be validated using Zod before processing
- NFR-09: Auth routes shall have rate limiting (max 5 attempts per 15 minutes per IP)
- NFR-10: ~~Stripe webhook signature verification~~ — deferred until a card gateway is added; any future payment webhook must verify its signature

### 2.3 Reliability
- NFR-11: Scheduled jobs (order expiry, reminders, late fees, defaults) shall be idempotent — re-running a job shall not double-apply fees or notifications
- NFR-12: Overdue and rejected installment payments shall trigger automated notifications
- NFR-13: Order price shall be immutable after creation, enforced at DB level by a Postgres trigger
- NFR-21: All money amounts shall be stored and calculated as whole-rupee integers (no floating point)

### 2.4 Usability
- NFR-14: Customer platform shall be fully mobile responsive
- NFR-15: Partner portal shall work on desktop browsers
- NFR-16: All forms shall show clear validation errors
- NFR-17: Verification status shall always be visible to customer

### 2.5 Scalability
- NFR-18: Backend shall be stateless to allow horizontal scaling
- NFR-19: Database queries shall be optimized with proper indexes
- NFR-20: Redis caching shall be used for frequently accessed data (product catalog)

---

## 3. Business Rules

| Rule ID | Rule |
|---|---|
| BR-01 | Customer must be verified before placing any order |
| BR-02 | First installment must be paid before order is confirmed |
| BR-03 | Product price is locked at order creation — never changes |
| BR-04 | Student markup is 7% — General public markup is 10% |
| BR-05 | Service fee is Rs. 1,500 flat on all orders |
| BR-06 | Installment plans are 3 months or 6 months only |
| BR-07 | Partner must upload minimum 4 images per product |
| BR-08 | Partner price changes do not affect existing orders |
| BR-09 | Out-of-stock products are hidden from customer catalog |
| BR-10 | Blacklisted customers (row in `blacklist` table) cannot place new orders |
| BR-11 | Late fee of Rs. 500 applied at 7 days overdue; guarantor contacted; admin alerted |
| BR-12 | Additional Rs. 1,000 penalty at 15 days overdue; legal-notice flag raised |
| BR-13 | Products must be admin-approved before appearing in catalog |
| BR-14 | Partner can only view their own products and orders, with no customer personal data |
| BR-15 | Reminders sent 3 days before and on the due date; warning sent at 3 days overdue |
| BR-16 | At 30 days overdue the installment is `defaulted` and the customer is blacklisted |
| BR-17 | Unpaid pending orders are cancelled 48 hours after creation |
| BR-18 | Installments are whole rupees; the last installment absorbs any remainder |
| BR-19 | General public signup is off at launch (feature flag); students first |
| BR-20 | Admin product edits are audited and the partner is notified |

---

## 4. User Stories

### Customer
- As a customer, I want to browse products without signing up so I can decide if the platform is right for me
- As a student, I want to sign up with my university credentials so I can get a discounted markup
- As a customer, I want to see my exact monthly payment before placing an order
- As a customer, I want to pay my first installment by bank transfer and upload the receipt so my order gets confirmed quickly
- As a customer, I want to track my order in real time so I know when to expect delivery
- As a customer, I want to receive payment reminders so I never miss an installment

### Partner
- As a partner, I want to add my products with full details so customers can see exactly what they're getting
- As a partner, I want to update my product prices daily so my listings are always accurate
- As a partner, I want to see incoming orders so I can prepare items on time
- As a partner, I want to update order tracking so customers are informed

### Admin
- As an admin, I want to verify customer identities manually so I can prevent fraud
- As an admin, I want to approve partner products before they go live so quality is maintained
- As an admin, I want a queue of uploaded receipts so I can confirm payments quickly
- As an admin, I want to track all payments so I can identify and follow up on defaulters
- As an admin, I want to see platform analytics so I can make informed business decisions
