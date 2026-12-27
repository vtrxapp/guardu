import type { Metadata } from "next";
import { LegalPage } from "../legal-page";

export const metadata: Metadata = {
  title: "Privacy policy",
  description: "What Vaultex keeps, why, and who can see it.",
  alternates: { canonical: "/privacy" },
};

export default function PrivacyPage() {
  return (
    <LegalPage
      title="Privacy policy"
      updated="27 December 2026"
      intro="This explains what Vaultex keeps about people who use this website, people who live and work on an estate that uses Vaultex, and people who visit one."
      sections={[
        {
          title: "If you send us a message from this website",
          body: (
            <p>
              We keep your name, your estate or organisation, the email or phone number you give, how many homes you tell us about, and your message. We use them to reply to you, and for nothing else. So that nobody can flood the form, we also keep a scrambled version of your internet address, never the address itself. You don’t need an account to look at this website, and we don’t run advertising trackers on it.
            </p>
          ),
        },
        {
          title: "If your estate uses Vaultex",
          body: (
            <>
              <p>For residents, guards and managers we keep:</p>
              <ul>
                <li>your name, role, estate and, for residents, your house</li>
                <li>your email address and phone number, and a profile picture if you add one</li>
                <li>visitor passes you create, and visitors you choose to save</li>
                <li>for guards, the shifts you work and the checks you make</li>
                <li>if you turn on notifications, what your device needs to receive them</li>
              </ul>
            </>
          ),
        },
        {
          title: "If you visit an estate that uses Vaultex",
          body: (
            <p>
              The resident who invites you may enter your name, phone number and number plate. The gate keeps a record of when you were let in or turned away, for which house, which guard checked, and when you left if that was logged.
            </p>
          ),
        },
        {
          title: "Who can see it",
          body: (
            <>
              <p>
                Residents see their own visitors. Guards see what they need to check people at the gate. Managers see the records of their own estate. One estate can’t see another’s.
              </p>
              <p>
                Companies that provide our database and hosting store this information for us. A code sent on WhatsApp passes through WhatsApp, under its own privacy policy. We don’t sell personal information.
              </p>
            </>
          ),
        },
        {
          title: "How long we keep it",
          body: <p>Estate records are kept while the estate uses Vaultex, unless its manager asks for them to be removed sooner. Messages from this website are kept until we have finished dealing with them.</p>,
        },
        {
          title: "Cookies",
          body: <p>Vaultex uses cookies to keep you signed in and to remember which estate you chose on the sign-in page. It doesn’t use cookies for advertising.</p>,
        },
        {
          title: "Your choices",
          body: <p>You can ask what we hold about you, ask for it to be corrected, or ask for it to be deleted. If it belongs to an estate’s records, your estate manager may need to agree first.</p>,
        },
      ]}
    />
  );
}
