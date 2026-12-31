import { COMPANY_PHONE } from "@/lib/whatsapp";

// Facts about the business that the public website shows.

// Shown publicly once filled in; anything left null simply doesn't appear.
// WhatsApp is the full international number, e.g. "+263771234567".
// These are ZvikoLabz's, who build Vaultex: the ones on zvikolabz.dev.
export const CONTACT: { whatsapp: string | null; email: string | null } = {
  whatsapp: COMPANY_PHONE,
  email: "zvikolabz@outlook.com",
};

export const SOCIAL_LINKS: { label: string; href: string }[] = [];

// Real words from real estates, with their permission. The section on the
// homepage appears by itself once there is one here.
export const TESTIMONIALS: { quote: string; name: string; role: string; estate: string }[] = [];

// Turn this on once a lawyer has checked the privacy policy and terms. Until
// then both pages say they are drafts.
export const LEGAL_PAGES_CHECKED = false;
