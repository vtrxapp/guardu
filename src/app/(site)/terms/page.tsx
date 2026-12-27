import type { Metadata } from "next";
import { LegalPage } from "../legal-page";

export const metadata: Metadata = {
  title: "Terms",
  description: "The terms for using Vaultex.",
  alternates: { canonical: "/terms" },
};

export default function TermsPage() {
  return (
    <LegalPage
      title="Terms"
      updated="27 December 2026"
      intro="These terms cover the use of this website and of the Vaultex app. An estate that signs up may also have its own written agreement with us, and that agreement comes first where the two differ."
      sections={[
        {
          title: "What Vaultex does",
          body: (
            <p>
              Vaultex helps residents invite visitors, helps guards check them, and keeps a record for estate managers. It supports the people running a gate. It doesn’t replace them, and it doesn’t guarantee that an estate will be free of crime, loss or injury.
            </p>
          ),
        },
        {
          title: "Your account",
          body: <p>Accounts are set up by your estate manager. Keep your password to yourself, change any temporary password you’re given, and tell your manager if you think someone else has used your account.</p>,
        },
        {
          title: "Using it fairly",
          body: (
            <ul>
              <li>Only invite people you want to be let in, with details that are true.</li>
              <li>Only add someone’s phone number or number plate for a visit.</li>
              <li>Don’t try to get into another person’s account or another estate’s records.</li>
              <li>Don’t try to overload, copy or break the service.</li>
            </ul>
          ),
        },
        {
          title: "What the estate decides",
          body: <p>Who may enter is up to the estate, its residents and its guards. The estate is responsible for its own rules, its guards and its gate equipment.</p>,
        },
        {
          title: "When it’s unavailable",
          body: <p>Vaultex needs an internet connection. We work to keep it running but can’t promise it always will be, so every gate should have a way to carry on without it.</p>,
        },
        {
          title: "Changes",
          body: <p>We may change these terms as Vaultex changes. The date at the top shows when they were last updated.</p>,
        },
      ]}
    />
  );
}
