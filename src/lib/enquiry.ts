// What someone sends from the public website, checked before it's saved.
// The same limits are enforced by the enquiries table itself.
import { normalizePhone } from "@/lib/phone";

export type EnquiryKind = "demo" | "question";
export type EnquiryField = "name" | "estate" | "contact" | "homes" | "message";
export type EnquiryValues = Record<EnquiryField, string>;

export const EMPTY_ENQUIRY: EnquiryValues = { name: "", estate: "", contact: "", homes: "", message: "" };

export const ENQUIRY_LIMITS: Record<EnquiryField, number> = {
  name: 100,
  estate: 150,
  contact: 150,
  homes: 60,
  message: 2000,
};

const LABELS: Record<EnquiryField, string> = {
  name: "Your name",
  estate: "The estate name",
  contact: "Your email or phone",
  homes: "The number of homes",
  message: "Your message",
};

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function readEnquiry(formData: FormData): EnquiryValues {
  const read = (field: EnquiryField) => {
    const value = formData.get(field);
    return typeof value === "string" ? value.replace(/\0/g, "").trim() : "";
  };
  return {
    name: read("name"),
    estate: read("estate"),
    contact: read("contact"),
    homes: read("homes"),
    message: read("message"),
  };
}

export function checkEnquiry(kind: EnquiryKind, values: EnquiryValues): Partial<Record<EnquiryField, string>> {
  const errors: Partial<Record<EnquiryField, string>> = {};

  if (!values.name) errors.name = "Enter your name.";
  if (kind === "demo" && !values.estate) errors.estate = "Enter the name of your estate or organisation.";
  if (kind === "question" && !values.message) errors.message = "Tell us what you'd like to know.";

  if (!values.contact) {
    errors.contact = "Enter an email address or phone number so we can reply.";
  } else if (!EMAIL.test(values.contact) && !normalizePhone(values.contact)) {
    errors.contact = values.contact.includes("@")
      ? "Check the email address. It should look like name@example.com."
      : "Check the number. Start with + and the country code, or 07 for Zimbabwe.";
  }

  for (const field of Object.keys(ENQUIRY_LIMITS) as EnquiryField[]) {
    if (values[field].length > ENQUIRY_LIMITS[field]) {
      errors[field] = `${LABELS[field]} is too long. Keep it under ${ENQUIRY_LIMITS[field].toLocaleString("en-GB")} characters.`;
    }
  }
  return errors;
}

/** The chat someone can open with us after sending the form. */
export function enquiryWhatsAppMessage(kind: EnquiryKind, values: Pick<EnquiryValues, "name" | "estate">): string {
  const from = values.estate ? `${values.name} from ${values.estate}` : values.name;
  return kind === "demo"
    ? `Hello, this is ${from}. I've just asked for a Vaultex demo on your website.`
    : `Hello, this is ${from}. I've just sent you a question on the Vaultex website.`;
}
