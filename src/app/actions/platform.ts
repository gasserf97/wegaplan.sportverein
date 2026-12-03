"use server";

import { randomBytes } from "node:crypto";
import { hash } from "bcryptjs";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { encryptSecret } from "@/lib/club-secrets";
import { issueEmailVerification } from "@/lib/email-verification";
import {
  clearPlatformSession,
  createPlatformEnterToken,
  getPlatformAdmin,
  loginPlatformAdmin,
  setPlatformSession,
} from "@/lib/platform-auth";
import { prisma } from "@/lib/prisma";
import { incompleteProfilePlaceholders } from "@/lib/profile";
import { platformDomain, supportsClubSubdomains } from "@/lib/host";
import {
  clearClubHostCache,
  clubPublicUrl,
  platformBaseUrl,
  requestHostHeader,
  runWithClub,
} from "@/lib/tenant";
import { sendClubSampleMails } from "@/lib/club-sample-mails";
import {
  ClubDeleteStripeError,
  deleteClubRecord,
} from "@/lib/delete-club";
import { CLUB_SAMPLE_MAIL_TO } from "@/lib/club-sample-mails-shared";
import {
  allocateUniqueUsername,
  usernameCandidateFromEmail,
} from "@/lib/username";

function isUsablePublicOrigin(value: string) {
  try {
    const url = new URL(value);
    const host = url.hostname.toLowerCase();
    return host !== "0.0.0.0" && host !== "::" && host !== "[::]";
  } catch {
    return false;
  }
}

export type PlatformState = { error: string } | null;

const SLUG = /^[a-z0-9](?:[a-z0-9-]{0,38}[a-z0-9])?$/;

/** DNS-tauglich: Umlaute → ae/oe/ue, sonst nur a-z, 0-9, Bindestrich. */
function normalizeSlug(raw: string) {
  return raw
    .trim()
    .toLowerCase()
    .replace(/ä/g, "ae")
    .replace(/ö/g, "oe")
    .replace(/ü/g, "ue")
    .replace(/ß/g, "ss")
    .replace(/[^a-z0-9-]+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-+|-+$/g, "");
}

function keepSecret(next: string, previous: string, clear: boolean) {
  if (clear) return "";
  const value = next.trim();
  if (!value) return previous;
  return encryptSecret(value);
}

async function requirePlatform() {
  const admin = await getPlatformAdmin();
  if (!admin) return null;
  return admin;
}

export async function platformLoginAction(
  _prev: PlatformState,
  formData: FormData,
): Promise<PlatformState> {
  const login = String(formData.get("login") ?? "");
  const password = String(formData.get("password") ?? "");
  const admin = await loginPlatformAdmin(login, password);
  if (!admin) return { error: "Anmeldung fehlgeschlagen." };
  await setPlatformSession(admin);
  redirect("/vereine");
}

export async function platformLogoutAction() {
  await clearPlatformSession();
  redirect("/vereine");
}

export async function createClubAction(
  _prev: PlatformState,
  formData: FormData,
): Promise<PlatformState> {
  const actor = await requirePlatform();
  if (!actor) return { error: "Bitte anmelden." };

  const name = String(formData.get("name") ?? "").trim();
  const slug = normalizeSlug(String(formData.get("slug") ?? ""));
  const adminEmail = String(formData.get("adminEmail") ?? "").trim().toLowerCase();

  if (name.length < 2) return { error: "Bitte einen Vereinsnamen angeben." };
  if (!SLUG.test(slug)) {
    return {
      error:
        "Subdomain: nur a–z, 0–9 und Bindestrich (z. B. voellan statt völlan).",
    };
  }
  if (!adminEmail.includes("@") || adminEmail.length < 5) {
    return { error: "Bitte die E-Mail des ersten Admins angeben." };
  }

  const taken = await prisma.club.findUnique({ where: { slug }, select: { id: true } });
  if (taken) return { error: "Diese Subdomain ist schon vergeben." };

  let clubId = "";
  try {
    const club = await prisma.club.create({
      data: {
        name,
        slug,
        settings: {
          create: { impressumUrl: "" },
        },
      },
      select: { id: true },
    });
    clubId = club.id;

    const invite = await runWithClub(club.id, () =>
      createAndInviteClubAdmin({
        clubId: club.id,
        slug,
        email: adminEmail,
      }),
    );

    if ("error" in invite && invite.error) {
      clearClubHostCache();
      return {
        error: `Verein wurde angelegt, aber die Einladung an ${adminEmail} schlug fehl: ${invite.error}`,
      };
    }
  } catch {
    if (clubId) {
      try {
        await prisma.club.delete({ where: { id: clubId } });
      } catch {
        /* ignore cleanup */
      }
    }
    return {
      error:
        "Verein konnte nicht angelegt werden. Die E-Mail ist in diesem Verein vielleicht schon belegt.",
    };
  }

  clearClubHostCache();
  redirect("/vereine");
}

/** Neuen Haupt-Admin wie bei der öffentlichen Registrierung anlegen und einladen. */
async function createAndInviteClubAdmin(input: {
  clubId: string;
  slug: string;
  email: string;
}) {
  const username = await allocateUniqueUsername(
    usernameCandidateFromEmail(input.email),
  );
  const placeholders = incompleteProfilePlaceholders(
    randomBytes(8).toString("hex"),
  );
  const user = await prisma.user.create({
    data: {
      clubId: input.clubId,
      username,
      email: input.email,
      ...placeholders,
      passwordHash: await hash(randomBytes(32).toString("hex"), 10),
      role: "ADMIN",
      canLogin: true,
      emailVerifiedAt: null,
    },
    select: { id: true },
  });
  const issued = await issueEmailVerification(user.id, "/konto/familie", {
    clubSlug: input.slug,
  });
  if (!issued.sent) {
    return {
      error:
        issued.error ??
        "Bestätigungs-E-Mail konnte nicht gesendet werden. Bitte zentralen E-Mail-Versand prüfen und Einladung erneut senden.",
      userId: user.id,
    };
  }
  return { ok: true as const, userId: user.id, email: input.email };
}

export async function resendClubAdminInviteAction(clubId: string) {
  const actor = await requirePlatform();
  if (!actor) redirect("/vereine");
  const club = await prisma.club.findUnique({
    where: { id: clubId },
    select: { id: true, slug: true },
  });
  if (!club) redirect("/vereine");

  const result = await runWithClub(club.id, async () => {
    const admin = await prisma.user.findFirst({
      where: { role: "ADMIN", canLogin: true },
      orderBy: { createdAt: "asc" },
      select: {
        id: true,
        email: true,
        emailVerifiedAt: true,
        emailVerifyToken: true,
      },
    });
    if (!admin) return { error: "Kein Admin in diesem Verein." };
    if (admin.emailVerifiedAt && !admin.emailVerifyToken) {
      return { error: "Der Admin hat die Registrierung bereits abgeschlossen." };
    }
    const issued = await issueEmailVerification(admin.id, "/konto/familie", {
      clubSlug: club.slug,
    });
    if (!issued.sent) {
      return {
        error:
          issued.error ??
          "Bestätigungs-E-Mail konnte nicht gesendet werden.",
      };
    }
    return { ok: true as const, email: admin.email };
  });

  if ("error" in result) {
    redirect(`/vereine/${clubId}?invite=error`);
  }
  redirect(`/vereine/${clubId}?invite=sent`);
}

export async function addClubAdminAction(
  clubId: string,
  _prev: PlatformState,
  formData: FormData,
): Promise<PlatformState> {
  const actor = await requirePlatform();
  if (!actor) return { error: "Bitte anmelden." };

  const email = String(formData.get("adminEmail") ?? "").trim().toLowerCase();
  if (!email.includes("@") || email.length < 5) {
    return { error: "Bitte die E-Mail des Haupt-Admins angeben." };
  }

  const club = await prisma.club.findUnique({
    where: { id: clubId },
    select: { id: true, slug: true },
  });
  if (!club) return { error: "Verein nicht gefunden." };

  const result = await runWithClub(club.id, async () => {
    const existing = await prisma.user.findFirst({
      where: { email: { equals: email, mode: "insensitive" } },
      select: {
        id: true,
        role: true,
        canLogin: true,
        emailVerifiedAt: true,
        emailVerifyToken: true,
      },
    });

    if (existing) {
      if (existing.role === "ADMIN" && existing.canLogin) {
        if (existing.emailVerifiedAt && !existing.emailVerifyToken) {
          return {
            error: "Diese E-Mail ist bereits Haupt-Admin und fertig registriert.",
          };
        }
        const issued = await issueEmailVerification(existing.id, "/konto/familie", {
          clubSlug: club.slug,
        });
        if (!issued.sent) {
          return {
            error:
              issued.error ??
              "Bestätigungs-E-Mail konnte nicht gesendet werden.",
          };
        }
        return { ok: true as const, resent: true };
      }

      await prisma.user.update({
        where: { id: existing.id },
        data: {
          role: "ADMIN",
          canLogin: true,
          emailVerifiedAt: null,
          emailVerifyToken: null,
          emailVerifyExpiresAt: null,
        },
      });
      const issued = await issueEmailVerification(existing.id, "/konto/familie", {
        clubSlug: club.slug,
      });
      if (!issued.sent) {
        return {
          error:
            issued.error ??
            "Haupt-Admin wurde gesetzt, aber die E-Mail konnte nicht gesendet werden.",
        };
      }
      return { ok: true as const };
    }

    return createAndInviteClubAdmin({
      clubId: club.id,
      slug: club.slug,
      email,
    });
  });

  if ("error" in result && result.error) {
    return { error: result.error };
  }
  redirect(`/vereine/${clubId}?invite=sent`);
}

export async function updateClubAdminAction(
  clubId: string,
  userId: string,
  _prev: PlatformState,
  formData: FormData,
): Promise<PlatformState> {
  const actor = await requirePlatform();
  if (!actor) return { error: "Bitte anmelden." };

  const name = String(formData.get("name") ?? "").trim();
  const email = String(formData.get("email") ?? "").trim().toLowerCase();
  if (name.length < 2) return { error: "Bitte einen Namen angeben." };
  if (!email.includes("@") || email.length < 5) {
    return { error: "Bitte eine gültige E-Mail angeben." };
  }

  const club = await prisma.club.findUnique({
    where: { id: clubId },
    select: { id: true, slug: true },
  });
  if (!club) return { error: "Verein nicht gefunden." };

  const result = await runWithClub(club.id, async () => {
    const user = await prisma.user.findFirst({
      where: { id: userId, clubId: club.id },
      select: { id: true, email: true, canLogin: true, role: true },
    });
    if (!user || user.role !== "ADMIN") {
      return { error: "Haupt-Admin nicht gefunden." };
    }

    const emailChanged = user.email.trim().toLowerCase() !== email;
    if (emailChanged) {
      const taken = await prisma.user.findFirst({
        where: {
          email: { equals: email, mode: "insensitive" },
          NOT: { id: userId },
        },
        select: { id: true },
      });
      if (taken) return { error: "Diese E-Mail ist in diesem Verein bereits vergeben." };
    }

    await prisma.user.update({
      where: { id: userId },
      data: {
        name,
        email,
        canLogin: true,
        ...(emailChanged
          ? {
              emailVerifiedAt: null,
              emailVerifyToken: null,
              emailVerifyExpiresAt: null,
            }
          : {}),
      },
    });

    if (emailChanged) {
      const issued = await issueEmailVerification(userId, "/konto/familie", {
        clubSlug: club.slug,
      });
      if (!issued.sent) {
        return {
          error:
            issued.error ??
            "Gespeichert, aber die Bestätigungs-E-Mail konnte nicht gesendet werden.",
        };
      }
      return { ok: true as const, invited: true };
    }

    return { ok: true as const };
  });

  if ("error" in result && result.error) {
    return { error: result.error };
  }
  if ("invited" in result && result.invited) {
    redirect(`/vereine/${clubId}?invite=sent`);
  }
  redirect(`/vereine/${clubId}?admin=saved`);
}

export async function deleteClubAction(
  clubId: string,
): Promise<{ error: string }> {
  const actor = await requirePlatform();
  if (!actor) return { error: "Bitte anmelden." };

  const id = String(clubId ?? "").trim();
  if (!id) return { error: "Verein nicht gefunden." };

  const club = await prisma.club.findUnique({
    where: { id },
    select: { id: true },
  });
  if (!club) return { error: "Verein nicht gefunden." };

  try {
    await deleteClubRecord(club.id);
  } catch (error) {
    console.error("Verein löschen", club.id, error);
    if (error instanceof ClubDeleteStripeError) {
      return {
        error:
          "Laufende Kartenzahlungen konnten bei Stripe nicht beendet werden.",
      };
    }
    return { error: "Der Verein konnte nicht gelöscht werden." };
  }

  revalidatePath("/vereine");
  redirect("/vereine?club=geloescht");
}

export async function deleteClubAdminAction(input: {
  clubId: string;
  userId: string;
}) {
  const actor = await requirePlatform();
  if (!actor) redirect("/vereine");

  const clubId = String(input?.clubId ?? "").trim();
  const userId = String(input?.userId ?? "").trim();
  if (!clubId || !userId) {
    redirect("/vereine");
  }

  const club = await prisma.club.findUnique({
    where: { id: clubId },
    select: { id: true },
  });
  if (!club) redirect("/vereine");

  const result = await runWithClub(club.id, async () => {
    // Explizit clubId: auf der Plattform ist der Tenant-Kontext sonst leicht leer,
    // und ein reines id+role-Lookup ohne Verein kann fehlschlagen bzw. mehrdeutig sein.
    const user = await prisma.user.findFirst({
      where: { id: userId, clubId: club.id },
      select: {
        id: true,
        role: true,
        _count: { select: { dependents: true } },
      },
    });
    if (!user || user.role !== "ADMIN") {
      return { error: "Haupt-Admin nicht gefunden." };
    }

    const adminCount = await prisma.user.count({
      where: { clubId: club.id, role: "ADMIN" },
    });
    if (adminCount <= 1) {
      return {
        error:
          "Der letzte Haupt-Admin kann nicht gelöscht werden. Bitte zuerst einen weiteren einladen.",
      };
    }

    if (user._count.dependents > 0) {
      return {
        error:
          "Dieses Konto hat noch Familienmitglieder. Bitte zuerst die Angehörigen löschen.",
      };
    }

    const pendingRefundCount = await prisma.pendingRefundTransfer.count({
      where: { userId: user.id, status: "PENDING" },
    });
    if (pendingRefundCount > 0) {
      return {
        error:
          "Es gibt noch offene Rücküberweisungen für diese Person.",
      };
    }

    try {
      const { hasStripeAccess } = await import("@/lib/stripe");
      if (await hasStripeAccess()) {
        const { isStripeSubscriptionGone, syncStripeRecurringToLocalAutoRenew } =
          await import("@/lib/stripe-subscription-cancel");
        const subscriptions = await prisma.subscription.findMany({
          where: {
            userId: user.id,
            OR: [
              { stripeSubscriptionId: { not: null } },
              { stripeSessionId: { not: null } },
            ],
          },
          select: {
            id: true,
            periodEnd: true,
            stripeSubscriptionId: true,
            stripeSessionId: true,
          },
        });
        for (const subscription of subscriptions) {
          try {
            await syncStripeRecurringToLocalAutoRenew({
              ...subscription,
              autoRenew: false,
            });
          } catch (error) {
            if (!isStripeSubscriptionGone(error)) throw error;
          }
        }
      }
    } catch (error) {
      console.error("Stripe beim Haupt-Admin-Löschen", user.id, error);
      return {
        error:
          "Laufende Kartenzahlungen konnten bei Stripe nicht beendet werden.",
      };
    }

    await prisma.user.delete({ where: { id: user.id } });
    return { ok: true as const };
  });

  if ("error" in result && result.error) {
    redirect(
      `/vereine/${club.id}?admin=error&m=${encodeURIComponent(result.error)}`,
    );
  }
  redirect(`/vereine/${club.id}?admin=deleted`);
}

export async function resendClubAdminInviteForUserAction(input: {
  clubId: string;
  userId: string;
}) {
  const actor = await requirePlatform();
  if (!actor) redirect("/vereine");
  const clubId = String(input?.clubId ?? "").trim();
  const userId = String(input?.userId ?? "").trim();
  if (!clubId || !userId) redirect("/vereine");

  const club = await prisma.club.findUnique({
    where: { id: clubId },
    select: { id: true, slug: true },
  });
  if (!club) redirect("/vereine");

  const result = await runWithClub(club.id, async () => {
    const admin = await prisma.user.findFirst({
      where: { id: userId, clubId: club.id, canLogin: true },
      select: {
        id: true,
        role: true,
        emailVerifiedAt: true,
        emailVerifyToken: true,
      },
    });
    if (!admin || admin.role !== "ADMIN") {
      return { error: "Haupt-Admin nicht gefunden." };
    }
    if (admin.emailVerifiedAt && !admin.emailVerifyToken) {
      return { error: "Die Registrierung ist bereits abgeschlossen." };
    }
    const issued = await issueEmailVerification(admin.id, "/konto/familie", {
      clubSlug: club.slug,
    });
    if (!issued.sent) {
      return {
        error:
          issued.error ?? "Bestätigungs-E-Mail konnte nicht gesendet werden.",
      };
    }
    return { ok: true as const };
  });

  if ("error" in result) {
    redirect(`/vereine/${club.id}?invite=error`);
  }
  redirect(`/vereine/${club.id}?invite=sent`);
}

export async function openClubAdminAction(clubId: string) {
  const actor = await requirePlatform();
  if (!actor) redirect("/vereine");
  const club = await prisma.club.findUnique({
    where: { id: clubId },
    select: { slug: true, active: true },
  });
  if (!club?.active) redirect("/vereine");
  const admin = await prisma.user.findFirst({
    where: { clubId, role: "ADMIN" },
    orderBy: { createdAt: "asc" },
    select: { id: true },
  });
  if (!admin) redirect(`/vereine/${clubId}`);
  const token = await createPlatformEnterToken({
    userId: admin.id,
    platformAdminId: actor.id,
  });
  const host = await requestHostHeader();
  // Same-Host-Vorschau auf der Plattform-URL; mit Subdomain auf {slug}.{domain}.
  // Nie Render-Bind-Adresse 0.0.0.0:10000 verwenden.
  const preferred = supportsClubSubdomains()
    ? clubPublicUrl(club.slug, host)
    : await platformBaseUrl();
  const fallbackDomain = platformDomain() || "wegaplan.onrender.com";
  const origin = isUsablePublicOrigin(preferred)
    ? preferred
    : `https://${fallbackDomain}`;
  const url = new URL("/api/platform/enter", origin);
  url.searchParams.set("token", token);
  url.searchParams.set("club", club.slug);
  redirect(url.toString());
}

export async function savePlatformMailAction(
  _prev: PlatformState,
  formData: FormData,
): Promise<PlatformState> {
  const actor = await requirePlatform();
  if (!actor) return { error: "Bitte anmelden." };

  const { getPlatformSettings } = await import("@/lib/club-settings");
  const previous = await getPlatformSettings();
  const mailFrom = String(formData.get("mailFrom") ?? "").trim();
  const smtpHost = String(formData.get("smtpHost") ?? "").trim();
  const smtpPort = String(formData.get("smtpPort") ?? "").trim() || "465";
  const smtpUser = String(formData.get("smtpUser") ?? "").trim();
  const clearSmtp = formData.get("clearSmtp") === "on";
  const smtpPass = keepSecret(
    String(formData.get("smtpPass") ?? ""),
    previous.smtpPass,
    clearSmtp,
  );
  if (!smtpHost || !smtpUser || !mailFrom.includes("@")) {
    return {
      error:
        "Absender-Adresse, SMTP-Host und SMTP-Benutzer ausfüllen.",
    };
  }
  if (!smtpPass) {
    return {
      error:
        "SMTP-Passwort eintragen. Ein leeres Feld speichert keines, wenn noch keines hinterlegt war.",
    };
  }

  await prisma.$transaction(async (tx) => {
    await tx.platformSettings.upsert({
      where: { id: "default" },
      create: {
        id: "default",
        mailProvider: "smtp",
        mailFrom,
        brevoApiKey: "",
        resendApiKey: "",
        smtpHost,
        smtpPort,
        smtpUser,
        smtpPass,
      },
      update: {
        mailProvider: "smtp",
        mailFrom,
        brevoApiKey: "",
        resendApiKey: "",
        smtpHost,
        smtpPort,
        smtpUser,
        smtpPass,
      },
    });
    // Vereine haben keinen eigenen Versand mehr – alte Keys leeren.
    await tx.clubSettings.updateMany({
      data: {
        mailProvider: "",
        mailFrom: "",
        brevoApiKey: "",
        resendApiKey: "",
        smtpHost: "",
        smtpPort: "",
        smtpUser: "",
        smtpPass: "",
      },
    });
  });

  redirect("/vereine?mail=gespeichert");
}

export async function saveClubSettingsAction(
  clubId: string,
  _prev: PlatformState,
  formData: FormData,
): Promise<PlatformState> {
  const actor = await requirePlatform();
  if (!actor) return { error: "Bitte anmelden." };

  const club = await prisma.club.findUnique({
    where: { id: clubId },
    include: { settings: true, hosts: true },
  });
  if (!club || !club.settings) return { error: "Verein nicht gefunden." };

  const name = String(formData.get("name") ?? "").trim();
  const slug = normalizeSlug(String(formData.get("slug") ?? ""));
  if (name.length < 2) return { error: "Name fehlt." };
  if (!SLUG.test(slug)) {
    return {
      error:
        "Subdomain: nur a–z, 0–9 und Bindestrich (z. B. voellan statt völlan).",
    };
  }
  if (slug !== club.slug) {
    const taken = await prisma.club.findUnique({ where: { slug }, select: { id: true } });
    if (taken) return { error: "Diese Subdomain ist schon vergeben." };
  }

  const mailSenderName = String(formData.get("mailSenderName") ?? "")
    .replace(/[\r\n<>"]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  if (mailSenderName.length > 120) {
    return { error: "Absender-Name darf höchstens 120 Zeichen haben." };
  }

  const hosts = String(formData.get("hosts") ?? "")
    .split(/[\s,;]+/)
    .map((item) => item.trim().toLowerCase().replace(/:\d+$/, ""))
    .filter(Boolean);

  await prisma.$transaction(async (tx) => {
    await tx.club.update({
      where: { id: clubId },
      data: {
        name,
        slug,
        active: formData.get("active") === "on",
      },
    });
    await tx.clubHost.deleteMany({ where: { clubId } });
    if (hosts.length > 0) {
      await tx.clubHost.createMany({
        data: hosts.map((host) => ({ clubId, host })),
      });
    }
    await tx.clubSettings.update({
      where: { clubId },
      data: {
        configuredAt: new Date(),
        mailProvider: "",
        mailFrom: "",
        brevoApiKey: "",
        resendApiKey: "",
        smtpHost: "",
        smtpPort: "",
        smtpUser: "",
        smtpPass: "",
        registrationBackupEmail: String(formData.get("registrationBackupEmail") ?? "").trim(),
        supportTicketNotifyEmail: String(formData.get("supportTicketNotifyEmail") ?? "").trim(),
        stripeFeePercent: String(formData.get("stripeFeePercent") ?? "").trim(),
        stripeFeeFixedCents: String(formData.get("stripeFeeFixedCents") ?? "").trim(),
        showcaseMode: false,
        impressumUrl: String(formData.get("impressumUrl") ?? "").trim(),
        mailSenderName,
      },
    });
  });

  clearClubHostCache();
  redirect(`/vereine/${clubId}`);
}

export async function saveClubModulesAction(
  clubId: string,
  _prev: PlatformState,
  formData: FormData,
): Promise<PlatformState> {
  const actor = await requirePlatform();
  if (!actor) return { error: "Bitte anmelden." };

  const club = await prisma.club.findUnique({
    where: { id: clubId },
    select: { id: true, settings: { select: { clubId: true } } },
  });
  if (!club?.settings) return { error: "Verein nicht gefunden." };

  await prisma.clubSettings.update({
    where: { clubId },
    data: {
      fleetEnabled: formData.get("fleetEnabled") === "on",
      tennisEnabled: formData.get("tennisEnabled") === "on",
      volleyballEnabled: formData.get("volleyballEnabled") === "on",
    },
  });

  redirect(`/vereine/${clubId}`);
}

export async function saveSectionPaymentAction(
  sectionId: string,
  _prev: PlatformState,
  formData: FormData,
): Promise<PlatformState> {
  const actor = await requirePlatform();
  if (!actor) return { error: "Bitte anmelden." };
  const section = await prisma.section.findUnique({
    where: { id: sectionId },
    include: { paymentConfig: true },
  });
  if (!section) return { error: "Sektion nicht gefunden." };
  const previous = section.paymentConfig;
  await prisma.sectionPaymentConfig.upsert({
    where: { sectionId },
    create: {
      sectionId,
      bankAccountHolder: String(formData.get("bankAccountHolder") ?? "").trim(),
      bankIban: encryptSecret(String(formData.get("bankIban") ?? "")),
      stripeSecretKey: encryptSecret(String(formData.get("stripeSecretKey") ?? "")),
      stripeWebhookSecret: encryptSecret(String(formData.get("stripeWebhookSecret") ?? "")),
    },
    update: {
      bankAccountHolder: String(formData.get("bankAccountHolder") ?? "").trim(),
      bankIban: encryptSecret(String(formData.get("bankIban") ?? "")),
      stripeSecretKey: keepSecret(
        String(formData.get("stripeSecretKey") ?? ""),
        previous?.stripeSecretKey ?? "",
        formData.get("clearStripe") === "on",
      ),
      stripeWebhookSecret: keepSecret(
        String(formData.get("stripeWebhookSecret") ?? ""),
        previous?.stripeWebhookSecret ?? "",
        formData.get("clearWebhook") === "on",
      ),
    },
  });
  const { syncSectionPayoutBank } = await import("@/lib/stripe-connect");
  await syncSectionPayoutBank(sectionId).catch((error) => {
    console.error("Stripe Auszahlungskonto", sectionId, error);
  });
  redirect(`/vereine/${section.clubId}#section-${sectionId}`);
}

function stripeReturnPath(
  clubId: string,
  sectionId: string,
  code: string,
  detail?: string,
) {
  const params = new URLSearchParams({ stripe: code, section: sectionId });
  if (detail) params.set("m", detail);
  return `/vereine/${clubId}?${params.toString()}#section-${sectionId}`;
}

async function sectionClubId(sectionId: string) {
  const section = await prisma.section.findUnique({
    where: { id: sectionId },
    select: { clubId: true },
  });
  return section?.clubId ?? null;
}

export async function openSectionStripeOnboardingAction(sectionId: string) {
  const actor = await requirePlatform();
  if (!actor) redirect("/vereine");
  const clubId = await sectionClubId(sectionId);
  if (!clubId) redirect("/vereine");
  const { beginSectionStripeOnboarding } = await import("@/lib/stripe-connect");
  const result = await beginSectionStripeOnboarding(sectionId);
  if ("url" in result) redirect(result.url);
  redirect(stripeReturnPath(clubId, sectionId, result.code, result.detail));
}

export async function openSectionStripeDashboardAction(sectionId: string) {
  const actor = await requirePlatform();
  if (!actor) redirect("/vereine");
  const clubId = await sectionClubId(sectionId);
  if (!clubId) redirect("/vereine");
  const { sectionStripeDashboardLink } = await import("@/lib/stripe-connect");
  const result = await sectionStripeDashboardLink(sectionId);
  if ("url" in result) redirect(result.url);
  redirect(stripeReturnPath(clubId, sectionId, result.code, result.detail));
}

export async function refreshSectionStripeStatusAction(sectionId: string) {
  const actor = await requirePlatform();
  if (!actor) redirect("/vereine");
  const clubId = await sectionClubId(sectionId);
  if (!clubId) redirect("/vereine");
  const { refreshSectionConnectStatus } = await import("@/lib/stripe-connect");
  try {
    await refreshSectionConnectStatus(sectionId);
  } catch (error) {
    console.error("Stripe Connect Status", sectionId, error);
    redirect(
      stripeReturnPath(clubId, sectionId, "stripe", "Status konnte nicht geladen werden."),
    );
  }
  redirect(stripeReturnPath(clubId, sectionId, "zurueck"));
}

export async function sendClubSampleMailsAction(clubId: string): Promise<{
  error?: string;
  message?: string;
}> {
  const actor = await requirePlatform();
  if (!actor) return { error: "Bitte anmelden." };

  const club = await prisma.club.findUnique({
    where: { id: clubId },
    select: { id: true, slug: true },
  });
  if (!club) return { error: "Verein nicht gefunden." };

  const result = await runWithClub(club.id, () => sendClubSampleMails(club.slug));

  if (result.card.sent && result.confirmation.sent) {
    return {
      message: `Beispiel-Mitgliedskarte und Beispiel-Einzahlungsbestätigung an ${CLUB_SAMPLE_MAIL_TO} gesendet.`,
    };
  }
  const cardMsg = result.card.sent
    ? "Mitgliedskarte gesendet"
    : `Mitgliedskarte: ${result.card.message}`;
  const confirmationMsg = result.confirmation.sent
    ? "Einzahlungsbestätigung gesendet"
    : `Einzahlungsbestätigung: ${result.confirmation.message}`;
  return { error: `${cardMsg}. ${confirmationMsg}.` };
}
