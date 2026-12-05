import Link from "next/link";
import {
  platformLoginAction,
  platformLogoutAction,
  createClubAction,
  openClubAdminAction,
  savePlatformMailAction,
} from "@/app/actions/platform";
import { ensurePlatformAdmin, getPlatformAdmin } from "@/lib/platform-auth";
import { getPlatformSettings } from "@/lib/club-settings";
import { prisma } from "@/lib/prisma";
import { clubPublicUrlLabel, requestHostHeader, supportsClubSubdomains } from "@/lib/tenant";
import { PlatformDeleteClubButton } from "@/components/platform-delete-club-button";
import { PlatformForm } from "@/components/platform-form";
import { publicDatabaseErrorCode } from "@/lib/database-error";
import { isShowcaseMode } from "@/lib/showcase";

export const dynamic = "force-dynamic";

export default async function ClubsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  try {
    await ensurePlatformAdmin();
  } catch (error) {
    console.error("Vereine: Datenbank nicht bereit", error);
    return <DatabaseUnavailable code={publicDatabaseErrorCode(error)} />;
  }
  const admin = await getPlatformAdmin();
  const host = await requestHostHeader().catch(() => "");
  const params = await searchParams;
  const mailSaved = params.mail === "gespeichert";
  const clubDeleted = params.club === "geloescht";

  if (!admin) {
    return (
      <main className="mx-auto grid min-h-full w-full max-w-md gap-6 px-4 py-16">
        <div>
          <p className="text-xs font-semibold tracking-[0.18em] text-primary uppercase">
            Betreiber
          </p>
          <h1 className="mt-2 text-4xl">Vereine</h1>
          <p className="mt-2 text-sm text-muted-foreground">
            Nur für den Super-Admin. Der erste Zugang kommt aus
            PLATFORM_ADMIN_USERNAME und PLATFORM_ADMIN_PASSWORD.
          </p>
          {isShowcaseMode() ? (
            <p className="mt-3 text-sm text-muted-foreground">
              Interessenten sehen die Vereins-Demo unter{" "}
              <Link href="/" className="text-primary underline-offset-4 hover:underline">
                der Startseite
              </Link>
              , nicht hier.
            </p>
          ) : null}
        </div>
        <PlatformForm
          action={platformLoginAction}
          submitLabel="Anmelden"
          fields={[
            { name: "login", label: "Benutzername oder E-Mail" },
            { name: "password", label: "Passwort", type: "password" },
          ]}
        />
      </main>
    );
  }

  const [clubs, platformMail] = await Promise.all([
    prisma.club.findMany({
      orderBy: { name: "asc" },
      include: {
        hosts: true,
        _count: { select: { users: true } },
      },
    }),
    getPlatformSettings(),
  ]);

  return (
    <main className="mx-auto grid w-full max-w-3xl gap-10 px-4 py-12">
      <div className="flex items-start justify-between gap-4">
        <div>
          <p className="text-xs font-semibold tracking-[0.18em] text-primary uppercase">
            Betreiber
          </p>
          <h1 className="mt-2 text-4xl">Vereine</h1>
          <p className="mt-2 text-sm text-muted-foreground">
            Angemeldet als {admin.name}. Einstellungen und Schlüssel sind nur hier sichtbar.
          </p>
          {clubDeleted ? (
            <p className="mt-3 text-sm text-primary">Verein wurde gelöscht.</p>
          ) : null}
        </div>
        <form action={platformLogoutAction}>
          <button type="submit" className="text-sm underline-offset-4 hover:underline">
            Abmelden
          </button>
        </form>
      </div>

      <details
        className="group rounded-xl border border-border bg-card"
        open={mailSaved || undefined}
      >
        <summary className="flex cursor-pointer list-none items-center justify-between gap-3 px-5 py-4 marker:content-none [&::-webkit-details-marker]:hidden">
          <div className="min-w-0">
            <h2 className="text-2xl">Zentraler E-Mail-Versand</h2>
            <p className="mt-1 text-sm text-muted-foreground">
              Alle Vereine versenden darüber. Im Posteingang steht der Absender-Name
              des Vereins, die Absender-Adresse bleibt diese zentrale Mail.
            </p>
          </div>
          <span className="shrink-0 text-sm text-muted-foreground group-open:hidden">
            Anzeigen
          </span>
          <span className="hidden shrink-0 text-sm text-muted-foreground group-open:inline">
            Einklappen
          </span>
        </summary>
        <div className="border-t border-border px-5 py-4">
          <p className="text-sm text-muted-foreground">
            Brevo und vereinseigene Mail-Schlüssel werden nicht mehr verwendet.
          </p>
          {mailSaved ? (
            <p className="mt-3 text-sm text-primary">Mail-Einstellungen gespeichert.</p>
          ) : null}
          <div className="mt-4">
            <PlatformForm
              action={savePlatformMailAction}
              submitLabel="Mail speichern"
              checks={[
                { name: "clearSmtp", label: "SMTP-Passwort löschen" },
              ]}
              fields={[
                {
                  name: "mailFrom",
                  label: "Absender-Adresse",
                  defaultValue: platformMail.mailFrom,
                  hint: "z. B. info@wegaclub.com – der Absender-Name des Vereins wird davor gesetzt",
                },
                {
                  name: "smtpHost",
                  label: "SMTP-Host",
                  defaultValue: platformMail.smtpHost,
                  hint: "Titan/GoDaddy: smtpout.secureserver.net",
                },
                {
                  name: "smtpPort",
                  label: "SMTP-Port",
                  defaultValue: platformMail.smtpPort || "465",
                  hint: "Titan/GoDaddy: 465",
                },
                {
                  name: "smtpUser",
                  label: "SMTP-Benutzer",
                  defaultValue: platformMail.smtpUser,
                  hint: "Volle Postfach-Adresse, z. B. info@wegaclub.com",
                },
                {
                  name: "smtpPass",
                  label: "SMTP-Passwort",
                  type: "password",
                  hint: platformMail.smtpPass
                    ? "Gespeichert. Leer lassen zum Behalten. Titan: Postfach-Passwort, nicht GoDaddy-Konto."
                    : "Pflicht. Titan: Postfach-Passwort, nicht das GoDaddy-Konto-Passwort.",
                },
              ]}
            />
          </div>
        </div>
      </details>

      <ul className="grid gap-3">
        {clubs.map((club) => (
          <li key={club.id} className="rounded-xl border border-border bg-card p-4">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <p className="font-medium">
                  {club.name}{" "}
                  {!club.active ? (
                    <span className="text-sm text-muted-foreground">(inaktiv)</span>
                  ) : null}
                </p>
                <p className="text-sm text-muted-foreground">
                  {clubPublicUrlLabel(club.slug, host)} · {club._count.users} Benutzer
                </p>
                {club.hosts.length > 0 ? (
                  <p className="text-xs text-muted-foreground">
                    Zusatz-Hosts: {club.hosts.map((item) => item.host).join(", ")}
                  </p>
                ) : null}
              </div>
              <div className="flex flex-wrap gap-2">
                <a
                  href={`/vereine/${club.id}`}
                  className="inline-flex h-8 items-center rounded-md border border-border px-3 text-sm"
                >
                  Einstellungen
                </a>
                <form action={openClubAdminAction.bind(null, club.id)}>
                  <button
                    type="submit"
                    className="inline-flex h-8 items-center rounded-md bg-primary px-3 text-sm text-primary-foreground"
                  >
                    Als Admin öffnen
                  </button>
                </form>
                <PlatformDeleteClubButton
                  clubId={club.id}
                  clubName={club.name}
                  compact
                />
              </div>
            </div>
          </li>
        ))}
      </ul>

      <section className="rounded-xl border border-border bg-card p-5">
        <h2 className="text-2xl">Neuen Verein anlegen</h2>
        <p className="mt-1 text-sm text-muted-foreground">
          Slug und E-Mail des ersten Admins. Der Admin erhält wie bei der normalen
          Registrierung einen Bestätigungslink und setzt danach selbst Passwort und Stammdaten.
          Zahlungen und Mail pflegen Sie in den Einstellungen.
          {!supportsClubSubdomains()
            ? " Ohne eigene Domain läuft die Vereins-App vorerst als Vorschau auf dieser Host-Adresse (Als Admin öffnen)."
            : null}
        </p>
        <div className="mt-4">
          <PlatformForm
            action={createClubAction}
            submitLabel="Verein anlegen"
            fields={[
              { name: "name", label: "Vereinsname" },
              {
                name: "slug",
                label: "Subdomain",
                hint: "nur a–z, z. B. voellan (aus völlan)",
              },
              {
                name: "adminEmail",
                label: "E-Mail des ersten Admins",
                type: "email",
                hint: "Bestätigungscode / Link wie bei der Registrierung",
              },
            ]}
          />
        </div>
      </section>
    </main>
  );
}

function DatabaseUnavailable({ code }: { code: string }) {
  return (
    <main className="mx-auto grid min-h-full w-full max-w-md gap-4 px-4 py-16">
      <p className="text-xs font-semibold tracking-[0.18em] text-primary uppercase">
        Betreiber
      </p>
      <h1 className="text-4xl">Vereine</h1>
      <p className="text-sm text-muted-foreground">
        Die Datenbank dieses Servers ist nicht bereit ({code}).
      </p>
    </main>
  );
}
