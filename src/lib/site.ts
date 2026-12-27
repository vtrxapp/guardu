// Facts about the business that the public website shows.

export const SITE_URL = (
  process.env.NEXT_PUBLIC_SITE_URL || // "||": .env.example leaves it empty, which means unset
  (process.env.VERCEL_PROJECT_PRODUCTION_URL
    ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`
    : "http://localhost:3000")
).replace(/\/$/, "");

// Shown publicly once filled in; anything left null simply doesn't appear.
// WhatsApp is the full international number, e.g. "+263771234567".
export const CONTACT: { whatsapp: string | null; email: string | null } = {
  whatsapp: null,
  email: null,
};

export const SOCIAL_LINKS: { label: string; href: string }[] = [];

// Real words from real estates, with their permission. The section on the
// homepage appears by itself once there is one here.
export const TESTIMONIALS: { quote: string; name: string; role: string; estate: string }[] = [];

// Turn this on once a lawyer has checked the privacy policy and terms. Until
// then both pages say they are drafts.
export const LEGAL_PAGES_CHECKED = false;
