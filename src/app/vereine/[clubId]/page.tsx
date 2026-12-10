import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import {
  addClubAdminAction,
  saveClubModulesAction,
  saveClubSettingsAction,
  saveSectionPaymentAction,
} from "@/app/actions/platform";
import {
  PlatformClubAdmins,
  type PlatformClubAdmin,
} from "@/components/platform-club-admins";
import { PlatformForm } from "@/components/platform-form";
import { PlatformClubSampleMails } from "@/components/platform-club-sample-mails";
import { PlatformDeleteClubButton } from "@/components/platform-delete-club-button";
import { PlatformResetClubBookingsButton } from "@/components/platform-reset-club-bookings-button";
import { formatIban } from "@/lib/bank-transfer";
import { decryptSecret } from "@/lib/club-secrets";
import { getPlatformAdmin } from "@/lib/platform-auth";
import { displayUserName } from "@/lib/profile";
import { prisma } from "@/lib/prisma";
import { clubPublicUrl, runWithClub } from "@/lib/tenant";

export const dynamic = "force-dynamic";

export default async function ClubSettingsPage({
  params,
  searchParams,
}: {
  params: Promise<{ clubId: string }>;
  searchParams: Promise<{
    invite?: string;
    admin?: string;
    stripe?: string;
    m?: string;
    section?: string;
  }>;
}) {
  const admin = await getPlatformAdmin();
  if (!admin) redirect("/vereine");
  const { clubId } = await params;
  const {
    invite,
    admin: adminNotice,
    stripe,
    m,
    section: stripeSectionId,
  } = await searchParams;
  const club = await prisma.club.findUnique({
    where: { id: clubId },
    include: {
      settings: true,
      hosts: true,
      sections: {
        orderBy: { sortOrder: "asc" },
        include: { paymentConfig: true },
      },
    },
  });
  if (!club || !club.settings) notFound();
  const settings = club.settings;
  const save = saveClubSettingsAction.bind(null, club.id);
  const saveModules = saveClubModulesAction.bind(null, club.id);
  const clubAdmins = await runWithClub(club.id, () =>
    prisma.user.findMany({
      where: { clubId: club.id, role: "ADMIN" },
      orderBy: { createdAt: "asc" },
      select: {
        id: true,
        name: true,
        email: true,
        emailVerifiedAt: true,
        emailVerifyToken: true,
      },
    }),
  );
  const admins: PlatformClubAdmin[] = clubAdmins.map((entry) => ({
    id: entry.id,
    name: displayUserName(entry.name) || entry.email,
    email: entry.email,
    invitePending: !entry.emailVerifiedAt || Boolean(entry.emailVerifyToken),
  }));
  const webhookUrl = `${clubPublicUrl(club.slug)}/api/stripe/webhook`;
  const stripeNotice =
    stripe === "zurueck"
      ? "Stripe-Status dieser Sektion wurde übernommen."
      : stripe === "no-platform-key"
        ? "STRIPE_CONNECT_SECRET_KEY fehlt in der Umgebung des Betreibers."
        : stripe === "missing-iban"
          ? "Zuerst Kontoinhaber und IBAN dieser Sektion speichern."
          : stripe === "missing"
            ? "Sektion nicht gefunden."
            : stripe === "stripe"
              ? m || "Stripe hat die Anfrage abgelehnt."
              : "";

  return (
    <main className="mx-auto grid w-full max-w-3xl gap-10 px-4 py-12">
      <div>
        <Link href="/vereine" className="text-sm text-primary underline-offset-4 hover:underline">
          Alle Vereine
        </Link>
        <h1 className="mt-3 text-4xl">{club.name}</h1>
        <p className="mt-2 text-sm text-muted-foreground">
          Diese Werte gelten nur für diesen Verein. Leere Geheimnis-Felder bleiben unverändert.
        </p>
        {invite === "sent" ? (
          <p className="mt-3 text-sm text-primary">
            Bestätigungs-E-Mail an den Haupt-Admin wurde gesendet.
          </p>
        ) : null}
        {invite === "error" ? (
          <p className="mt-3 text-sm text-destructive">
            Einladung konnte nicht gesendet werden. Bitte den zentralen E-Mail-Versand
            unter Vereine prüfen und erneut versuchen.
          </p>
        ) : null}
        {adminNotice === "saved" ? (
          <p className="mt-3 text-sm text-primary">Haupt-Admin wurde gespeichert.</p>
        ) : null}
        {adminNotice === "deleted" ? (
          <p className="mt-3 text-sm text-primary">Haupt-Admin wurde gelöscht.</p>
        ) : null}
        {adminNotice === "error" ? (
          <p className="mt-3 text-sm text-destructive">
            {m || "Haupt-Admin konnte nicht gelöscht werden."}
          </p>
        ) : null}
      </div>

      <section className="rounded-xl border border-border bg-card p-5">
        <h2 className="text-2xl">Verein</h2>
        <p className="mt-1 text-sm text-muted-foreground">
          Der Versand läuft über den zentralen E-Mail-Versand. Die Absender-Adresse
          bleibt die zentrale Mail. Der Absender-Name steht im Posteingang davor.
        </p>
        <div className="mt-4">
          <PlatformForm
            action={save}
            submitLabel="Einstellungen speichern"
            checks={[
              { name: "active", label: "Verein aktiv", defaultChecked: club.active },
            ]}
            fields={[
              { name: "name", label: "Name", defaultValue: club.name },
              {
                name: "mailSenderName",
                label: "Absender-Name",
                defaultValue: settings.mailSenderName,
                hint: "Leer = Name auf Belegen, sonst der Vereinsname.",
              },
              {
                name: "slug",
                label: "Subdomain",
                defaultValue: club.slug,
                hint: "nur a–z, Umlaute werden zu ae/oe/ue",
              },
              {
                name: "hosts",
                label: "Zusätzliche Hosts",
                defaultValue: club.hosts.map((host) => host.host).join(", "),
                hint: "Komma-getrennt, z. B. verein.wegaclub.com",
              },
              { name: "impressumUrl", label: "Impressum-URL", defaultValue: settings.impressumUrl },
              {
                name: "registrationBackupEmail",
                label: "Backup-E-Mail",
                defaultValue: settings.registrationBackupEmail,
              },
              {
                name: "supportTicketNotifyEmail",
                label: "Ticket-Benachrichtigung",
                defaultValue: settings.supportTicketNotifyEmail,
              },
              { name: "stripeFeePercent", label: "Stripe-Gebühr Prozent", defaultValue: settings.stripeFeePercent },
              { name: "stripeFeeFixedCents", label: "Stripe-Gebühr Fixbetrag in Cent", defaultValue: settings.stripeFeeFixedCents },
            ]}
          />
        </div>
      </section>

      <section className="rounded-xl border border-border bg-card p-5">
        <h2 className="text-2xl">Sektionen</h2>
        <p className="mt-1 text-sm text-muted-foreground">
          Fuhrpark, Tennis und Volleyball sind für diesen Verein aktiv. Haken
          entfernen blendet den Bereich in der Navigation und auf den Seiten aus.
        </p>
        <div className="mt-4">
          <PlatformForm
            action={saveModules}
            submitLabel="Sektionen speichern"
            fields={[]}
            checks={[
              {
                name: "fleetEnabled",
                label: "Fuhrpark",
                defaultChecked: settings.fleetEnabled,
              },
              {
                name: "tennisEnabled",
                label: "Tennis",
                defaultChecked: settings.tennisEnabled,
              },
              {
                name: "volleyballEnabled",
                label: "Volleyball",
                defaultChecked: settings.volleyballEnabled,
              },
            ]}
          />
        </div>
      </section>

      <section className="grid gap-4">
        <h2 className="text-2xl">Zahlungen je Sektion</h2>
        <p className="text-sm text-muted-foreground">
          Jede Sektion hat ihr eigenes Stripe-Konto. Legen Sie es im
          Stripe-Dashboard als normales Konto an und tragen Sie hier den Secret
          Key und das Webhook-Geheimnis ein. Die IBAN gilt für Überweisungen.
        </p>
        <p className="text-xs text-muted-foreground">
          Webhook in jedem dieser Konten:{" "}
          <code className="break-all text-foreground">{webhookUrl}</code>. Events:{" "}
          <code>checkout.session.completed</code>,{" "}
          <code>checkout.session.expired</code>,{" "}
          <code>payment_intent.succeeded</code>, <code>invoice.paid</code>.
        </p>
        {club.sections.length === 0 ? (
          <p className="text-sm text-muted-foreground">
            Noch keine Sektionen. Der Vereins-Admin legt sie an, danach tragen Sie hier die IBAN ein.
          </p>
        ) : (
          club.sections.map((section) => {
            const config = section.paymentConfig;
            const iban = decryptSecret(config?.bankIban ?? "");
            const accountId = config?.stripeAccountId ?? "";
            const hasOwnKey = Boolean(config?.stripeSecretKey);
            const chargesEnabled = Boolean(config?.stripeChargesEnabled);
            const payoutLast4 = config?.stripePayoutLast4 ?? "";
            const ibanLast4 = iban.replace(/\s/g, "").slice(-4);
            const payoutMismatch = Boolean(
              payoutLast4 && ibanLast4 && payoutLast4 !== ibanLast4,
            );
            return (
              <div
                id={`section-${section.id}`}
                key={section.id}
                className="scroll-mt-6 rounded-xl border border-border bg-card p-5"
              >
                <h3 className="text-lg">{section.name}</h3>
                <p className="mt-1 text-xs text-muted-foreground">
                  IBAN {iban ? "gespeichert" : "fehlt"}
                  {hasOwnKey
                    ? " · eigenes Stripe-Konto hinterlegt"
                    : " · noch kein Secret Key"}
                </p>
                {stripeSectionId === section.id && stripeNotice ? (
                  <p className="mt-2 text-sm text-primary">{stripeNotice}</p>
                ) : null}
                {accountId ? (
                  <p className="mt-2 text-xs text-muted-foreground">
                    Konto <code>{accountId}</code>
                    {config?.stripePayoutsEnabled ? ", Auszahlung aktiv" : ", Auszahlung noch nicht aktiv"}
                    {payoutLast4 ? `, Kontoende ${payoutLast4}` : ""}.
                  </p>
                ) : null}
                {payoutMismatch ? (
                  <p className="mt-2 text-xs text-amber-700">
                    Stripe zahlt auf ein anderes Konto als die IBAN dieser Sektion.
                  </p>
                ) : null}
                {accountId && !hasOwnKey ? (
                  <p className="mt-2 text-xs text-muted-foreground">
                    Ein verbundenes Konto liegt noch vor
                    {chargesEnabled ? " und nimmt Kartenzahlungen an" : ""}. Sobald
                    der Secret Key gespeichert ist, gilt das normale Konto.
                  </p>
                ) : null}
                {!iban ? (
                  <p className="mt-2 text-xs text-muted-foreground">
                    Kontoinhaber und IBAN brauchen Überweisungen. Kartenzahlung
                    braucht zusätzlich den Secret Key.
                  </p>
                ) : null}
                <div className="mt-3">
                  <PlatformForm
                    action={saveSectionPaymentAction.bind(null, section.id)}
                    submitLabel="Zahlungsdaten speichern"
                    fields={[
                      {
                        name: "bankAccountHolder",
                        label: "Kontoinhaber",
                        defaultValue: config?.bankAccountHolder ?? "",
                      },
                      {
                        name: "bankIban",
                        label: "IBAN",
                        defaultValue: iban ? formatIban(iban) : "",
                      },
                      {
                        name: "stripeSecretKey",
                        label: "Stripe Secret Key",
                        type: "password",
                        hint: hasOwnKey
                          ? "Gespeichert. Leer lassen zum Behalten."
                          : "sk_… oder rk_… aus dem normalen Stripe-Konto dieser Sektion.",
                      },
                      {
                        name: "stripeWebhookSecret",
                        label: "Stripe Webhook Secret",
                        type: "password",
                        hint: config?.stripeWebhookSecret
                          ? "Gespeichert. Leer lassen zum Behalten."
                          : "whsec_… vom Webhook in diesem Stripe-Konto.",
                      },
                    ]}
                  />
                </div>
              </div>
            );
          })
        )}
      </section>

      <section className="rounded-xl border border-destructive/30 bg-card p-5">
        <h2 className="text-2xl">Daten zurücksetzen</h2>
        <p className="mt-2 text-sm text-muted-foreground">
          Setzt Kursanmeldungen, Abos/Mitgliedschaften, Platz-/Fahrzeugbuchungen und
          die Buchhaltung dieses Vereins zurück. Nur für Superadmin – ohne Simulation.
        </p>
        <div className="mt-4">
          <PlatformResetClubBookingsButton
            clubId={club.id}
            clubName={club.name}
          />
        </div>
      </section>

      <section className="rounded-xl border border-border bg-card p-5">
        <h2 className="text-2xl">Email Tests</h2>
        <p className="mt-2 text-sm text-muted-foreground">
          Beispiel-Mitgliedskarte und Beispiel-Einzahlungsbestätigung an
          fabian@wegaplan.com, mit dem Erscheinungsbild dieses Vereins.
        </p>
        <div className="mt-4">
          <PlatformClubSampleMails clubId={club.id} clubName={club.name} />
        </div>
      </section>

      <section className="rounded-xl border border-destructive/30 bg-card p-5">
        <h2 className="text-2xl">Verein löschen</h2>
        <p className="mt-2 text-sm text-muted-foreground">
          Entfernt diesen Verein vollständig: Mitglieder, Kurse, Buchungen,
          Zahlungsdaten und die Subdomain. Nur für Superadmin.
        </p>
        <div className="mt-4">
          <PlatformDeleteClubButton clubId={club.id} clubName={club.name} />
        </div>
      </section>

      <section className="rounded-xl border border-border bg-card p-5">
        <h2 className="text-2xl">Haupt-Admins</h2>
        <p className="mt-2 text-sm text-muted-foreground">
          Als Superadmin können Sie Haupt-Admins bearbeiten und löschen. Neue Admins
          erhalten denselben Bestätigungslink wie bei der normalen Registrierung.
        </p>
        <PlatformClubAdmins clubId={club.id} admins={admins} />
        <div className="mt-6 border-t border-border pt-4">
          <h3 className="text-lg">Haupt-Admin einladen</h3>
          <div className="mt-3">
            <PlatformForm
              action={addClubAdminAction.bind(null, club.id)}
              submitLabel="Haupt-Admin einladen"
              fields={[
                {
                  name: "adminEmail",
                  label: "E-Mail",
                  type: "email",
                  hint: "Bestätigungslink wie bei der Registrierung",
                },
              ]}
            />
          </div>
        </div>
      </section>
    </main>
  );
}
