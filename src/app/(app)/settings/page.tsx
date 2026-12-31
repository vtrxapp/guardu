import { MessageCircle } from "lucide-react";
import { requireProfile } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { Button } from "@/components/button";
import { ThemeSetting } from "@/components/theme-toggle";
import { FormError, PasswordField } from "@/components/form-fields";
import { buildWhatsAppLink, COMPANY_PHONE } from "@/lib/whatsapp";
import { changePassword, removeAvatar, uploadAvatar } from "./actions";
import { ContactDetailsForm } from "./contact-details-form";
import { AvatarUploadForm } from "./avatar-upload-form";
import { PushNotificationsToggle } from "./push-notifications-toggle";

const ROLE_NAMES: Record<string, string> = {
  resident: "Resident",
  guard: "Guard",
  manager: "Manager",
};

const card = "flex flex-col gap-4 rounded-[26px] bg-card p-5";
const heading = "text-lg font-semibold";
const note = "mt-0.5 text-[15px] text-navy/65";

function supportMessage(details: { role: string; estateName: string; fullName: string }): string {
  return `Hi, this is ${details.fullName} (${ROLE_NAMES[details.role] ?? details.role}) at ${details.estateName}. I need help with:\n\n`;
}

export default async function SettingsPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const { profile, estateName, email } = await requireProfile();
  const { error } = await searchParams;

  let supportWhatsappLink: string | null = null;
  let supportUnavailableReason: string | null = null;

  if (profile.role === "manager") {
    supportWhatsappLink = buildWhatsAppLink(
      COMPANY_PHONE,
      supportMessage({ role: profile.role, estateName, fullName: profile.full_name }),
    );
  } else {
    const supabase = await createClient();
    const { data: managers } = await supabase
      .from("profiles")
      .select("phone")
      .eq("estate_id", profile.estate_id)
      .eq("role", "manager");
    const managerPhone = (managers ?? []).find((m) => m.phone)?.phone ?? null;
    if (managerPhone) {
      supportWhatsappLink = buildWhatsAppLink(
        managerPhone,
        supportMessage({ role: profile.role, estateName, fullName: profile.full_name }),
      );
    } else {
      supportUnavailableReason = "Your estate manager hasn't added a phone number yet. Ask them to add one in Settings.";
    }
  }

  const isResident = profile.role === "resident";

  return (
    <div className="flex flex-col gap-3">
      <FormError>{error}</FormError>
      <div className="grid items-start gap-3 md:grid-cols-2">
        <div className="flex flex-col gap-3">
          <section className={card}>
            <AvatarUploadForm
              name={profile.full_name}
              note={`${ROLE_NAMES[profile.role]} at ${estateName}`}
              avatarUrl={profile.avatar_url}
              uploadAction={uploadAvatar}
              removeAction={removeAvatar}
            />
          </section>

          <section className={`${card} theme-choice`}>
            <div>
              <h2 className={heading}>Light or dark</h2>
              <p className={note}>My device follows your phone or computer.</p>
            </div>
            <ThemeSetting />
          </section>

          {isResident ? (
            <section className={card}>
              <div>
                <h2 className={heading}>Contact details</h2>
                <p className={note}>Your login email, and the phone number your manager and the guards see.</p>
              </div>
              <ContactDetailsForm email={email} phone={profile.phone ?? ""} />
            </section>
          ) : null}

          <section className={card}>
            <div>
              <h2 className={heading}>Need help?</h2>
              <p className={note}>
                {profile.role === "manager" ? "Message us on WhatsApp." : "Message your estate manager on WhatsApp."}
              </p>
            </div>
            {supportWhatsappLink ? (
              <a
                href={supportWhatsappLink}
                target="_blank"
                rel="noopener noreferrer"
                className="flex h-12 items-center justify-center gap-2 rounded-full bg-well px-5 text-base font-semibold transition-transform duration-100 active:scale-[0.98]"
              >
                <MessageCircle className="h-5 w-5" aria-hidden="true" />
                Contact support
              </a>
            ) : (
              <p className="text-[15px] font-medium text-danger">{supportUnavailableReason}</p>
            )}
          </section>
        </div>

        <div className="flex flex-col gap-3">
          {isResident ? (
            <section className={card}>
              <PushNotificationsToggle />
            </section>
          ) : null}

          <section className={card}>
            <div>
              <h2 className={heading}>Change password</h2>
              <p className={`${note} break-words`}>Signed in as {email}</p>
            </div>
            <form action={changePassword} className="flex flex-col gap-4">
              <PasswordField
                label="New password"
                name="password"
                required
                minLength={8}
                autoComplete="new-password"
                hint="At least 8 characters."
              />
              <PasswordField
                label="Confirm new password"
                name="confirm_password"
                required
                minLength={8}
                autoComplete="new-password"
              />
              <Button type="submit" loadingText="Updating...">
                Update password
              </Button>
            </form>
          </section>
        </div>
      </div>
    </div>
  );
}
