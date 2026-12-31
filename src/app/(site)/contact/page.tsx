import type { Metadata } from "next";
import { spacedPhone } from "@/lib/phone";
import { CONTACT } from "@/lib/site";
import { buildWhatsAppLink } from "@/lib/whatsapp";
import { EnquiryForm } from "../enquiry-form";
import { EnquiryPage } from "../enquiry-page";

export const metadata: Metadata = {
  title: "Contact",
  description: "Ask us anything about Vaultex.",
  alternates: { canonical: "/contact" },
};

export default function ContactPage() {
  const ways = [
    ...(CONTACT.whatsapp ? [{ label: "WhatsApp", text: spacedPhone(CONTACT.whatsapp), href: buildWhatsAppLink(CONTACT.whatsapp, "Hello Vaultex") }] : []),
    ...(CONTACT.email ? [{ label: "Email", text: CONTACT.email, href: `mailto:${CONTACT.email}` }] : []),
  ];

  return (
    <EnquiryPage
      title="Ask us anything"
      intro="A question about how it works, what it needs or whether it suits your estate. If you already use Vaultex and need help, your estate manager is the quickest person to ask."
      aside={
        ways.length > 0 ? (
          <dl className="mt-12 text-[18px]">
            {ways.map((way) => (
              <div key={way.label} className="mb-5">
                <dt className="text-white/75">{way.label}</dt>
                <dd>
                  <a href={way.href} className="flex min-h-11 items-center underline underline-offset-4">
                    {way.text}
                  </a>
                </dd>
              </div>
            ))}
          </dl>
        ) : null
      }
    >
      <EnquiryForm kind="question" />
    </EnquiryPage>
  );
}
