# QistTech — Risk Register

## Risk Rating Matrix

| Likelihood | Impact | Risk Level |
|---|---|---|
| High + High | 🔴 Critical |
| High + Medium | 🟠 High |
| Medium + High | 🟠 High |
| Medium + Medium | 🟡 Medium |
| Low + Any | 🟢 Low |

---

## Risk Register

---

### 🔴 Critical Risks

---

#### RISK-01 — Customer Default on Installments
| Field | Detail |
|---|---|
| **Description** | Customer receives product but stops paying monthly installments |
| **Likelihood** | High |
| **Impact** | High — direct financial loss |
| **Trigger** | Student loses allowance, family financial crisis, bad faith |

**Mitigation:**
- Collect first installment BEFORE sourcing product (commitment filter)
- Manual verification reduces bad actors at signup
- Guarantor (parent/guardian) contact on file for escalation
- Automated escalation: reminders (day −3, day 0) → warning (day +3) → Rs. 500 fee + guarantor (day +7) → +Rs. 1,000 + legal-notice flag (day +15) → default + blacklist (day +30)
- Start with low-value products to limit per-order exposure
- Maintain blacklist to prevent repeat defaulters
- No auto-charge in MVP (bank transfer only), so reminders carry more weight — monitor on-time rate closely

**Contingency:**
- Contact guarantor at Day 7
- Send formal legal notice letter at Day 15
- Write off small amounts; pursue recovery for large defaults
- Use default data to improve future credit assessment

---

#### RISK-02 — Partner Fails to Source Product
| Field | Detail |
|---|---|
| **Description** | Partner cannot arrange a product after customer order is confirmed |
| **Likelihood** | Medium |
| **Impact** | High — customer trust damaged, operational disruption |
| **Trigger** | Market shortage, supplier issues, partner negligence |

**Mitigation:**
- Partner contract includes obligation to source within 48 hours
- Penalty clause in contract for failure to deliver confirmed orders
- Verify product availability informally with partner before confirming order to customer
- Never confirm order to customer before partner acknowledgment

**Contingency:**
- Immediately notify customer with honest timeline update
- Offer alternative similar product from catalog
- If unavailable — full refund of first installment within 24 hours
- Apply contract penalty to partner

---

#### RISK-03 — Fraudulent Verification Documents
| Field | Detail |
|---|---|
| **Description** | Customer submits fake CNIC or edited student ID to get approved |
| **Likelihood** | Medium |
| **Impact** | High — financial loss + legal exposure |
| **Trigger** | Bad actor attempts to obtain product with no intent to pay |

**Mitigation:**
- Manual review of every document by trained team member
- Selfie with CNIC cross-checked against ID photo
- University email OTP verification for students
- Phone OTP verification for all users
- Red flag checklist (edited images, mismatched details)

**Contingency:**
- Immediate blacklist upon fraud detection
- Report to authorities if significant fraud
- Future: NADRA API integration for automated CNIC validation

---

### 🟠 High Risks

---

#### RISK-04 — Partner Delivers Wrong / Defective Product
| Field | Detail |
|---|---|
| **Description** | Product delivered to customer does not match listing specs or is defective |
| **Likelihood** | Medium |
| **Impact** | High — customer dispute, trust damage, potential refund |
| **Trigger** | Partner error, misleading listing, transit damage |

**Mitigation:**
- Your team does physical quality check before delivery
- Product images on platform show exact item (uploaded by partner)
- Partner contract states product must match listing exactly
- Partner provides warranty — defects are partner's responsibility

**Contingency:**
- Accept return within 48 hours if product doesn't match listing
- Contact partner — partner obligated to replace under contract
- Escalate to admin for resolution
- If partner refuses — suspend partner account

---

#### RISK-05 — Manual Payment Collection (Bank Transfer Only)
| Field | Detail |
|---|---|
| **Description** | MVP has no card gateway or auto-charge; every installment depends on the customer transferring manually and an admin confirming the receipt |
| **Likelihood** | Medium |
| **Impact** | High — late collections, fake/edited receipts, admin review backlog |
| **Trigger** | Customers forget to pay, forged receipt screenshots, admin unavailable |

**Mitigation:**
- Automated reminders at day −3 and day 0, warnings from day +3
- Admin cross-checks every receipt against the bank statement before confirming
- Record bank reference numbers; reject duplicates
- Receipt review SLA (e.g. within 4 working hours)
- Card gateway (local PK gateway or Stripe via foreign entity) on the post-MVP roadmap

**Contingency:**
- Blacklist and report customers who submit forged receipts
- Add a local gateway (JazzCash / Easypaisa / Safepay) early if late-payment rates exceed target
- Add part-time finance support if the receipt queue backs up

---

#### RISK-06 — Product Quality Inconsistency (Used Items)
| Field | Detail |
|---|---|
| **Description** | Used laptop condition worse than listed grade; customer dissatisfied |
| **Likelihood** | Medium |
| **Impact** | High — returns, reputation damage, trust loss |
| **Trigger** | Partner inaccurate grading, item deteriorates before delivery |

**Mitigation:**
- Standard grading criteria defined and shared with partner
- Your team physically inspects every item before delivery
- Minimum 4 images required — customer sees exact item before ordering
- Partner warranty covers hardware defects post-delivery

**Contingency:**
- Accept return within 48 hours if grade misrepresented
- Partner replaces or refunds
- Repeated issues → suspend partner listing rights

---

### 🟡 Medium Risks

---

#### RISK-07 — Low Student Adoption
| Field | Detail |
|---|---|
| **Description** | Students don't sign up or trust the platform enough to place orders |
| **Likelihood** | Medium |
| **Impact** | Medium — slow growth, missed revenue targets |
| **Trigger** | Lack of brand awareness, trust issues with new platform |

**Mitigation:**
- Student ambassador program at universities
- Offer first-order discount or reduced service fee
- Get student union endorsement from one university
- Showcase verified reviews from early customers

**Contingency:**
- Pivot marketing strategy to general public earlier than planned
- Reduce markup temporarily to attract first customers
- Partner with university bookshops or IT departments

---

#### RISK-08 — Operational Overload (Manual Processes)
| Field | Detail |
|---|---|
| **Description** | Too many manual verifications and order confirmations overwhelm small team |
| **Likelihood** | Medium |
| **Impact** | Medium — slow processing, poor customer experience |
| **Trigger** | Sudden demand spike beyond team capacity |

**Mitigation:**
- Set processing SLA (verification within 24 hours, order confirmation within 4 hours)
- Build admin dashboard to streamline manual tasks
- Hire part-time operations support if demand grows

**Contingency:**
- Temporarily pause new signups until backlog clears
- Prioritize order confirmations over new verifications
- Fast-track NADRA API integration to automate CNIC checks

---

#### RISK-09 — Regulatory / Legal Risk
| Field | Detail |
|---|---|
| **Description** | BNPL lending activity may require State Bank of Pakistan (SBP) license |
| **Likelihood** | Low-Medium |
| **Impact** | High — forced shutdown if non-compliant |
| **Trigger** | SBP tightening fintech regulations in Pakistan |

**Mitigation:**
- Operate as a "deferred payment / installment service" rather than a lender in early stage
- Consult a fintech lawyer before full launch
- Monitor SBP fintech policy updates regularly
- Structure agreements as sales contracts with payment terms

**Contingency:**
- Obtain NBFC or EMI license if required
- Restructure model if regulations demand it
- Partner with a licensed NBFC to operate under their umbrella

---

#### RISK-10 — Data Security Breach
| Field | Detail |
|---|---|
| **Description** | Customer CNIC data, personal info, or payment data is compromised |
| **Likelihood** | Low |
| **Impact** | High — legal liability, trust destruction |
| **Trigger** | Weak auth, SQL injection, compromised API keys |

**Mitigation:**
- All inputs validated with Zod
- JWT expiry enforced (24 hours)
- CNIC images in private Cloudinary folders (not public URLs)
- Environment variables for all secrets (never hardcoded)
- Rate limiting on auth endpoints
- HTTPS enforced everywhere

**Contingency:**
- Immediately notify affected users
- Rotate all API keys and secrets
- Conduct security audit
- Report to relevant authorities if required

---

### 🟢 Low Risks

---

#### RISK-11 — Delivery Rider Reliability
| Field | Detail |
|---|---|
| **Description** | Own rider unavailable or unreliable for deliveries |
| **Likelihood** | Low |
| **Impact** | Medium — delayed deliveries |

**Mitigation:** Hire reliable rider with clear SLA; keep TCS/Leopards as backup for urgent deliveries

---

#### RISK-12 — Partner Portal Misuse
| Field | Detail |
|---|---|
| **Description** | Partner lists misleading products or inflates prices |
| **Likelihood** | Low |
| **Impact** | Medium — customer complaints, trust issues |

**Mitigation:** Admin approval required for every new product; monitor pricing vs market rates

---

#### RISK-13 — Third-Party Service Downtime
| Field | Detail |
|---|---|
| **Description** | Cloudinary, Resend, or Twilio goes down |
| **Likelihood** | Low |
| **Impact** | Low-Medium — temporary disruption |

**Mitigation:** Queue notifications and retry on failure; graceful error handling in UI; monitor service status pages

---

## Risk Summary Table

| Risk ID | Description | Level | Owner |
|---|---|---|---|
| RISK-01 | Customer default | 🔴 Critical | Operations |
| RISK-02 | Partner fails to source | 🔴 Critical | Operations |
| RISK-03 | Fraudulent documents | 🔴 Critical | Admin team |
| RISK-04 | Wrong/defective product | 🟠 High | Operations |
| RISK-05 | Manual payment collection | 🟠 High | Finance |
| RISK-06 | Product quality inconsistency | 🟠 High | Operations |
| RISK-07 | Low student adoption | 🟡 Medium | Marketing |
| RISK-08 | Operational overload | 🟡 Medium | Operations |
| RISK-09 | Regulatory risk | 🟡 Medium | Management |
| RISK-10 | Data security breach | 🟡 Medium | Tech team |
| RISK-11 | Rider reliability | 🟢 Low | Operations |
| RISK-12 | Partner portal misuse | 🟢 Low | Admin team |
| RISK-13 | Third-party downtime | 🟢 Low | Tech team |
