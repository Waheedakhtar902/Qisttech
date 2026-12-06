# Prompt: QistTech homepage redesign

Design and build a new homepage for **QistTech**, a Buy Now Pay Later store for quality-checked laptops, phones and tablets in Lahore, Pakistan. Customers pay in **3 or 6 monthly installments**, with no credit card or bank account needed. The audience is **university students first**, mostly on phones. The page must earn trust fast: we ask for their CNIC and monthly payments, so it should feel modern but calm and honest, never pushy.

## Tech stack (use exactly this)

- **Next.js 16 App Router** with TypeScript (strict) and **Cache Components on**. Any client component that uses `useSearchParams`, `useParams` or `usePathname` must sit inside `<Suspense>`.
- **Tailwind CSS v4** and **shadcn/ui** (style "radix-nova", Radix primitives). The installed components are Button, Card, Badge, Alert, Input, Label, Select, Field, Separator, Skeleton, Spinner, Table, Textarea, Dialog, ToggleGroup, Pagination and Sonner. Add others from shadcn if needed.
- **Icons:** lucide-react, outline style. No emoji.
- **Font:** Geist (already loaded as `font-sans`); Geist Mono only for numbers in tables if needed.
- Use **theme tokens only**, never raw hex or Tailwind palette colors such as `text-green-600`.
- The homepage is a **server component**. Keep it static except one small live section (Latest products, below), which goes behind `<Suspense>` with a skeleton fallback.

## Theme: "Indigo Tech"

| Token (Tailwind class) | Value | Use for |
|---|---|---|
| `primary` / `primary-foreground` | #4F46E5 indigo / white | Main CTAs, links, key numbers, the "Tech" in the logo |
| `highlight` / `highlight-foreground` | #06B6D4 cyan / #082F49 | Small accents only: condition badges, a highlight word, small icons. **Never white text on cyan.** |
| `background` | #F7F7FB | Page background |
| `card` | #FFFFFF | Cards and surfaces |
| `foreground` | #14132B | Body text |
| `muted-foreground` | #55546E | Secondary text |
| `secondary` / `accent` | #EEEDFC indigo tint | Soft panels, section backgrounds, hover |
| `border` | #E2E1EE | Dividers and card borders |
| `success` / `success-muted` | #047857 / #E3F4EC | "Verified", "Paid" |
| `warning` / `warning-muted` | #92400E / #FEF3C7 | "Under review", "Due soon" |
| `destructive` | #B91C1C | Errors |

Radius is about 10px (`rounded-lg`/`rounded-xl`). Use soft borders and very light shadows. Keep it mostly white and indigo-tinted, with cyan as the rare spark.

**Logo:** the wordmark "Qist**Tech**" in bold Geist, with "Tech" in `text-primary`. No logo image exists yet.

**Avoid:** gradient washes, glassmorphism, neon glow, cards with a colored left border, stock photos of smiling people, 3D blobs, and any design copied from an existing store or app.

## Facts the page must use (don't invent others)

- Plans: **3 or 6 months**. The first installment is paid upfront to confirm the order; the rest are paid monthly.
- Cost:
  - Students: price + **7%** + **Rs. 1,500** service fee.
  - Everyone else: price + **10%** + Rs. 1,500.
  - Worked example: a Rs. 80,000 laptop for a student comes to Rs. 87,100 total, which is **Rs. 14,516/month for 6 months** or **Rs. 29,033/month for 3 months**.
- Payment is by **bank transfer**: the customer uploads the receipt and we confirm it. Card payments are not available.
- The **price is locked** when you order and never goes up.
- **Every item is quality-checked by our team** before delivery. Partner shops provide the warranty.
- Products are laptops, phones and tablets, mostly **Rs. 50,000 – 100,000**, new or graded used (New, Grade A, Grade B, Grade C).
- **Delivery is in Lahore only** for now.
- **Signup is open to university students only** at launch: university email ending in `.edu.pk`, student ID, CNIC, selfie, and a parent or guardian as guarantor. General public signup is "coming soon".
- Verification is done by hand, usually **within 24 hours**.
- Late payments: reminders before the due date; a **Rs. 500** late fee after 7 days, and **Rs. 1,000 more** after 15. State this plainly in the FAQ; hiding fees destroys trust.

**No made-up numbers, reviews, partner logos or press quotes.** We have no customers yet. Where social proof would go, use a clearly marked placeholder such as `[Customer review — add after launch]`, or leave it out.

## Page structure (mobile-first; design for 390px first, then 1280px)

1. **Header** (sticky, white, bottom border): the logo, nav links "Browse" (`/products`), "How it works" (`#how-it-works`) and "FAQ" (`#faq`), then "Sign in" (ghost button) and "Sign up" (primary). On phones, collapse the nav into a sheet menu and keep "Sign up" visible.

2. **Hero**:
   - **Headline:** for example "Your next laptop, in easy monthly payments." Put one or two words in `text-primary`.
   - **Subline:** "Quality-checked laptops, phones and tablets. Pay over 3 or 6 months. No credit card needed."
   - **Buttons:** "Browse products" (primary, large) and "How it works" (outline).
   - **Trust row** of three small icon + text items: No credit card · Quality-checked · Price locked at order.
   - **Visual:** a mock **plan card** instead of a photo. It shows a product placeholder box, "Rs. 80,000", a 3 / 6 month toggle, and "Rs. 14,516 / month" in large primary text with "Student plan" under it. Use an indigo-tint panel behind it and at most one cyan accent.
   - On phones the card sits below the text.

3. **Latest products** (live from the API, the only dynamic section):
   - Title "Fresh in the catalog" with a "View all →" link to `/products`.
   - 4 cards on desktop, a horizontal scroll row on phones.
   - Fetch with `serverGet<CatalogPage>("/catalog/products?sort=newest&page=1")` and show the first 8.
   - Reuse the existing `ProductCard` (square photo, cyan condition badge, category and brand, name, price, "Pay over 3 or 6 months").
   - Fallback: 4 skeleton cards. Empty state: "New products are on their way."

4. **How it works** (`id="how-it-works"`): 4 numbered steps in a row on desktop, stacked on phones, each with an icon, title and one sentence.
   1. Sign up with your university email.
   2. Get verified (CNIC, student ID, selfie, guarantor; usually within 24 hours).
   3. Pick a product and a 3 or 6 month plan, then pay the first installment by bank transfer.
   4. We quality-check it and deliver in Lahore; pay the rest monthly.

5. **What it costs** (a transparent pricing explainer on an indigo-tint `secondary` section):
   - Show the formula visually as three chips, `Price` + `7% markup` + `Rs. 1,500 fee`, then "= total ÷ 3 or 6".
   - Add a mini table for the Rs. 80,000 example: student vs everyone else, 3 vs 6 months.
     - Student: 3 months Rs. 29,033, 6 months Rs. 14,516.
     - Everyone else: total Rs. 89,500, so 3 months Rs. 29,833 and 6 months Rs. 14,916.
   - Use tabular numbers.
   - Note: "No interest surprises. Your total is fixed the day you order."

6. **Why QistTech** (3–4 short benefit cards): Quality-checked before delivery · Price locked forever · No credit card or bank account · Made for students (lower markup).

7. **FAQ** (`id="faq"`): an accordion (add shadcn Accordion) with 6–8 questions. Who can sign up? · What documents do I need? · Why do you need a guarantor? · How do I pay each month? · What happens if I pay late? (state the fees exactly) · Is the product new or used? (explain the grades) · Where do you deliver? · What if the product is faulty? (the partner warranty and our quality check).

8. **Final call to action** (a primary-colored band, white text): "Ready when you are." Include a "Create student account" button (white on primary) and a "Browse products" link.

9. **Footer**: the logo with a one-line description, links (Browse, How it works, FAQ, Sign in, Sign up), "Lahore, Pakistan", contact `[support email]` and `[WhatsApp number]` placeholders, and © QistTech.

## Routing change

The full catalog with filters (currently on `/` in `web/src/app/page.tsx`, with `CatalogFilters` and `CatalogResults`) moves to **`/products`**, unchanged. The new marketing homepage replaces `/`. Update the header link and the "All products" back link on `/products/[id]` to point to `/products`.

## Quality bar

- **Accessibility:**
  - Use real `<a>`/`<Link>` and `<button>` elements, with visible focus rings (`ring-ring/50`).
  - Text contrast must be 4.5:1 or better. Muted text belongs on white or `#F7F7FB` only.
  - Touch targets must be 44px or larger.
  - Headings in order: one `h1`, then section `h2`s.
  - Icons are `aria-hidden` when decorative.
- **Copy:** plain English for a 19-year-old in Lahore: short sentences, "you", "Rs." amounts with commas, and no finance jargon ("APR", "credit line"). Use `formatRupees()` from `@qisttech/shared` for money.
- **Performance:** the hero and static sections render without client JS. Only the mobile menu, the hero's plan toggle and the FAQ accordion may be client components.
- **Metadata:** set page `metadata` (title and description) for SEO.
- **Files:** put each section in `web/src/components/home/` (for example `hero.tsx` and `how-it-works.tsx`) and keep `app/page.tsx` short.
- **Done means:** `pnpm --filter web typecheck`, `pnpm lint` and `pnpm --filter web build` all pass.
