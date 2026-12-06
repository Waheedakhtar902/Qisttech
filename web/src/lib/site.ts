/**
 * Company details shown on the website (footer, Contact, Terms).
 * Replace the [bracketed] placeholders before launch — they are deliberately obvious.
 */
export const site = {
  name: "QistTech",
  legalName: "[Registered company name]",
  city: "Lahore, Pakistan",
  address: "[Office address], Lahore",
  supportEmail: "[support email]",
  whatsapp: "[WhatsApp number]",
  phone: "[Phone number]",
  hours: "[Support hours, e.g. Mon–Sat, 10am–7pm]",
  termsUpdated: "[Date]",
  /** Where customers transfer installments. */
  bank: {
    accountTitle: "[Account title]",
    bankName: "[Bank name]",
    accountNumber: "[Account number]",
    iban: "[IBAN]",
  },
} as const;
