import type { Metadata } from "next";
import { EnquiryForm } from "../enquiry-form";
import { EnquiryPage } from "../enquiry-page";

export const metadata: Metadata = {
  title: "Request a demo",
  description: "See Vaultex from the resident’s phone, the guard’s tablet and the manager’s desk.",
  alternates: { canonical: "/request-a-demo" },
};

const COVERED = ["Inviting a visitor and sending the code", "Checking it at the gate, with and without a code", "Finding a visit in the log", "What setting up your estate involves"];

export default function RequestADemoPage() {
  return (
    <EnquiryPage
      title="See Vaultex at work"
      intro="Tell us a little about your estate and we’ll arrange a time to show you."
      aside={
        <div className="max-lg:hidden">
          <h2 className="mt-12 text-[20px] font-medium">What we’ll cover</h2>
          <ul className="mt-3 max-w-[440px] text-[17px] text-[#c6d0e0]">
            {COVERED.map((item) => (
              <li key={item} className="border-t border-white/20 py-3.5">
                {item}
              </li>
            ))}
          </ul>
        </div>
      }
    >
      <EnquiryForm kind="demo" />
    </EnquiryPage>
  );
}
