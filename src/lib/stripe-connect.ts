import { headers } from "next/headers";
import type Stripe from "stripe";
import { decryptSecret } from "@/lib/club-secrets";
import { prisma } from "@/lib/prisma";
import { cardRail, type CardRail } from "@/lib/stripe-connect-mode";
import {
  cleanStripeEnv,
  getStripeWithKey,
  isPlaceholderStripeKey,
  isValidStripeSecretKey,
} from "@/lib/stripe";
import { currentClubId, platformBaseUrl, runWithClub } from "@/lib/tenant";

export type ConnectAccountState = {
  accountId: string;
  chargesEnabled: boolean;
  payoutsEnabled: boolean;
  detailsSubmitted: boolean;
  payoutLast4: string;
};

const emptyConnect: ConnectAccountState = {
  accountId: "",
  chargesEnabled: false,
  payoutsEnabled: false,
  detailsSubmitted: false,
  payoutLast4: "",
};

const connectSelect = {
  stripeAccountId: true,
  stripeChargesEnabled: true,
  stripePayoutsEnabled: true,
  stripeDetailsSubmitted: true,
  stripePayoutLast4: true,
} as const;

export function platformStripeSecret() {
  const key = cleanStripeEnv(process.env.STRIPE_CONNECT_SECRET_KEY);
  if (!key || isPlaceholderStripeKey(key) || !isValidStripeSecretKey(key)) {
    return null;
  }
  return key;
}

export function platformWebhookSecret() {
  const secret = cleanStripeEnv(process.env.STRIPE_CONNECT_WEBHOOK_SECRET);
  if (secret.length < 10 || /placeholder|changeme/i.test(secret)) return null;
  return secret;
}

export function getPlatformStripe() {
  const key = platformStripeSecret();
  if (!key) throw new Error("STRIPE_CONNECT_SECRET_KEY fehlt.");
  return getStripeWithKey(key);
}

export function getConnectClient(accountId: string) {
  const key = platformStripeSecret();
  if (!key) throw new Error("STRIPE_CONNECT_SECRET_KEY fehlt.");
  return getStripeWithKey(key, accountId);
}

function stateFromConfig(config: {
  stripeAccountId: string | null;
  stripeChargesEnabled: boolean;
  stripePayoutsEnabled: boolean;
  stripeDetailsSubmitted: boolean;
  stripePayoutLast4: string;
} | null): ConnectAccountState {
  if (!config?.stripeAccountId) return emptyConnect;
  return {
    accountId: config.stripeAccountId,
    chargesEnabled: config.stripeChargesEnabled,
    payoutsEnabled: config.stripePayoutsEnabled,
    detailsSubmitted: config.stripeDetailsSubmitted,
    payoutLast4: config.stripePayoutLast4,
  };
}

export async function connectAccountForSection(
  sectionId: string | null | undefined,
) {
  if (!sectionId) return emptyConnect;
  const config = await prisma.sectionPaymentConfig.findUnique({
    where: { sectionId },
    select: connectSelect,
  });
  return stateFromConfig(config);
}

async function sectionIdsForLookup() {
  const clubId = await currentClubId();
  const sections = await prisma.section.findMany({
    where: clubId ? { clubId } : undefined,
    select: { id: true },
  });
  return sections.map((section) => section.id);
}

export async function currentClubHasConnectAccount() {
  const clubId = await currentClubId();
  if (!clubId) return false;
  const ids = await sectionIdsForLookup();
  if (ids.length === 0) return false;
  const row = await prisma.sectionPaymentConfig.findFirst({
    where: { sectionId: { in: ids }, stripeAccountId: { not: null } },
    select: { sectionId: true },
  });
  return Boolean(row);
}

export async function anyConnectAccount() {
  const clubId = await currentClubId();
  if (clubId) return currentClubHasConnectAccount();
  const row = await prisma.sectionPaymentConfig.findFirst({
    where: { stripeAccountId: { not: null } },
    select: { sectionId: true },
  });
  return Boolean(row);
}

export async function sectionCardRail(
  sectionId: string | null | undefined,
): Promise<CardRail> {
  const { resolveSectionStripeSecretKey } = await import("@/lib/section-payments");
  const key = await resolveSectionStripeSecretKey(sectionId);
  const account = await connectAccountForSection(sectionId);
  return cardRail({
    accountId: account.accountId,
    chargesEnabled: account.chargesEnabled,
    legacyReady: Boolean(key && isValidStripeSecretKey(key)),
  });
}

/** Clients für Nachschlagen: Connect-Konten der Sektionen, danach Legacy-Schlüssel. */
export async function stripeClientsForLookup(): Promise<Stripe[]> {
  const clients: Stripe[] = [];
  const seenAccounts = new Set<string>();
  const ids = await sectionIdsForLookup();
  if (platformStripeSecret() && ids.length > 0) {
    const rows = await prisma.sectionPaymentConfig.findMany({
      where: { sectionId: { in: ids }, stripeAccountId: { not: null } },
      select: { stripeAccountId: true },
    });
    for (const row of rows) {
      const id = row.stripeAccountId?.trim() ?? "";
      if (!id || seenAccounts.has(id)) continue;
      seenAccounts.add(id);
      clients.push(getConnectClient(id));
    }
  }

  const { listAllStripeSecretKeys } = await import("@/lib/section-payments");
  for (const key of await listAllStripeSecretKeys()) {
    clients.push(getStripeWithKey(key));
  }
  return clients;
}

async function sectionIdForAccount(account: Stripe.Account) {
  const fromMeta = account.metadata?.sectionId?.trim() ?? "";
  const existing = await prisma.sectionPaymentConfig.findFirst({
    where: { stripeAccountId: account.id },
    select: { sectionId: true },
  });
  return existing?.sectionId || fromMeta;
}

export async function saveConnectAccount(account: Stripe.Account) {
  const sectionId = await sectionIdForAccount(account);
  if (!sectionId) return null;
  const section = await prisma.section.findUnique({
    where: { id: sectionId },
    select: { id: true },
  });
  if (!section) return null;
  return prisma.sectionPaymentConfig.upsert({
    where: { sectionId },
    create: {
      sectionId,
      stripeAccountId: account.id,
      stripeChargesEnabled: Boolean(account.charges_enabled),
      stripePayoutsEnabled: Boolean(account.payouts_enabled),
      stripeDetailsSubmitted: Boolean(account.details_submitted),
    },
    update: {
      stripeAccountId: account.id,
      stripeChargesEnabled: Boolean(account.charges_enabled),
      stripePayoutsEnabled: Boolean(account.payouts_enabled),
      stripeDetailsSubmitted: Boolean(account.details_submitted),
    },
  });
}

function sectionBank(config: {
  bankAccountHolder: string;
  bankIban: string;
} | null) {
  const holder = config?.bankAccountHolder.trim() ?? "";
  const iban = decryptSecret(config?.bankIban ?? "").replace(/\s/g, "").toUpperCase();
  if (iban.length < 15 || !holder) return null;
  return { holder, iban, last4: iban.slice(-4) };
}

async function persistPayoutLast4(sectionId: string, last4: string) {
  await prisma.sectionPaymentConfig.update({
    where: { sectionId },
    data: { stripePayoutLast4: last4 },
  });
  return last4;
}

function bankLast4FromList(
  accounts: Stripe.ApiList<Stripe.BankAccount | Stripe.Card>,
  preferredLast4?: string,
) {
  if (preferredLast4) {
    const match = accounts.data.find(
      (item) => "last4" in item && item.last4 === preferredLast4,
    );
    if (match && "last4" in match && match.last4) return match.last4;
  }
  const current =
    accounts.data.find(
      (item) =>
        "last4" in item &&
        "default_for_currency" in item &&
        item.default_for_currency,
    ) ?? accounts.data.find((item) => "last4" in item);
  return current && "last4" in current ? current.last4 ?? "" : "";
}

/** Liest das Auszahlungskonto über den Secret Key der Sektion (normales Stripe-Konto). */
async function syncPayoutLast4FromSectionKey(
  sectionId: string,
  secretKey: string,
  preferredLast4: string,
  knownAccountId?: string,
) {
  const stripe = getStripeWithKey(secretKey);
  let accountId = knownAccountId?.trim() ?? "";
  if (!accountId) {
    // Eigenes Konto: /v1/account (Singular) liefert die acct_… der Secret-Keys.
    const me = (await stripe.rawRequest("GET", "/v1/account")) as {
      id?: string;
    };
    accountId = me.id?.trim() ?? "";
  }
  if (!accountId) return "";
  const existing = await stripe.accounts.listExternalAccounts(accountId, {
    object: "bank_account",
    limit: 10,
  });
  // Auch leer speichern, sonst bleibt ein altes Kontoende (z. B. aus Connect) stehen.
  return persistPayoutLast4(
    sectionId,
    bankLast4FromList(existing, preferredLast4),
  );
}

/** Liest das Stripe-Auszahlungskonto der Sektion (nicht die Überweisungs-IBAN). */
export async function syncSectionPayoutBank(sectionId: string) {
  const config = await prisma.sectionPaymentConfig.findUnique({
    where: { sectionId },
  });
  const bank = sectionBank(config);
  if (!bank) return config?.stripePayoutLast4 ?? "";

  const sectionKey = cleanStripeEnv(decryptSecret(config?.stripeSecretKey ?? ""));
  if (sectionKey && isValidStripeSecretKey(sectionKey)) {
    try {
      // Eigenes Konto: Auszahlungsende vom Sektions-Key lesen (nicht Connect-Altbestand).
      return await syncPayoutLast4FromSectionKey(
        sectionId,
        sectionKey,
        bank.last4,
        config?.stripeAccountId ?? "",
      );
    } catch (error) {
      console.error("Stripe Auszahlungskonto (Sektions-Key)", sectionId, error);
    }
    // Bei Fehler kein Connect-Fallback – veraltetes Ende löschen, wenn es nicht zur IBAN passt.
    if (config?.stripePayoutLast4 && config.stripePayoutLast4 !== bank.last4) {
      await persistPayoutLast4(sectionId, "");
      return "";
    }
    return config?.stripePayoutLast4 ?? "";
  }

  const accountId = config?.stripeAccountId ?? "";
  if (!accountId || !platformStripeSecret()) {
    return config?.stripePayoutLast4 ?? "";
  }
  const stripe = getPlatformStripe();
  try {
    const existing = await stripe.accounts.listExternalAccounts(accountId, {
      object: "bank_account",
      limit: 10,
    });
    const found = existing.data.find(
      (item) => "last4" in item && item.last4 === bank.last4,
    );
    if (found && "id" in found) {
      if ("default_for_currency" in found && !found.default_for_currency) {
        await stripe.accounts.updateExternalAccount(accountId, found.id, {
          default_for_currency: true,
        });
      }
      return persistPayoutLast4(sectionId, bank.last4);
    }
    try {
      await stripe.accounts.createExternalAccount(accountId, {
        external_account: {
          object: "bank_account",
          country: bank.iban.slice(0, 2),
          currency: "eur",
          account_number: bank.iban,
          account_holder_name: bank.holder,
          account_holder_type: "company",
        },
        default_for_currency: true,
      });
      return persistPayoutLast4(sectionId, bank.last4);
    } catch (error) {
      const last4 = bankLast4FromList(existing, bank.last4);
      if (last4) await persistPayoutLast4(sectionId, last4);
      console.error("Stripe Auszahlungskonto", sectionId, error);
      return last4;
    }
  } catch (error) {
    console.error("Stripe Auszahlungskonto", sectionId, error);
    return config?.stripePayoutLast4 ?? "";
  }
}

export async function refreshSectionConnectStatus(sectionId: string) {
  const state = await connectAccountForSection(sectionId);
  if (!state.accountId || !platformStripeSecret()) return state;
  const account = await getPlatformStripe().accounts.retrieve(state.accountId);
  await saveConnectAccount(account);
  await syncSectionPayoutBank(sectionId);
  return connectAccountForSection(sectionId);
}

/** Origin des Betreibers. Lokal bleibt der Port erhalten (127.0.0.1:4521). */
async function operatorOrigin() {
  try {
    const headerList = await headers();
    const raw =
      headerList.get("x-forwarded-host") ||
      headerList.get("x-club-host") ||
      headerList.get("host") ||
      "";
    const host = (raw.split(",")[0] ?? "").trim().toLowerCase();
    const name = host.replace(/:\d+$/, "");
    const local =
      name === "localhost" || name === "127.0.0.1" || name.endsWith(".localhost");
    if (host && local) return `http://${host}`;
    const { isPlatformHost } = await import("@/lib/host");
    if (host && isPlatformHost(host)) return `https://${name}`;
  } catch {
    // außerhalb einer Anfrage
  }
  return (await platformBaseUrl()).replace(/\/+$/, "");
}

export async function connectWebhookUrl() {
  return `${await operatorOrigin()}/api/stripe/webhook`;
}

function safeStripeDetail(error: unknown) {
  const err = error as { message?: string; raw?: { message?: string } };
  return (err.raw?.message || err.message || "Stripe hat die Anfrage abgelehnt.")
    .replace(/\b(sk|rk|pk)_(test|live)_[A-Za-z0-9]+/g, "Stripe-Schlüssel")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 400);
}

async function accountLink(accountId: string, clubId: string, sectionId: string) {
  const base = await operatorOrigin();
  const refreshUrl = `${base}/vereine/${clubId}/stripe/${sectionId}/erneuern`;
  const returnUrl = `${base}/vereine/${clubId}/stripe/${sectionId}/zurueck`;
  const stripe = getPlatformStripe();
  // v1-Links funktionieren mit v2-Konten und sind für den Browser-Redirect robuster.
  try {
    return await stripe.accountLinks.create({
      account: accountId,
      refresh_url: refreshUrl,
      return_url: returnUrl,
      type: "account_onboarding",
      collection_options: { fields: "eventually_due" },
    });
  } catch (error) {
    console.warn("Stripe AccountLink v1", accountId, safeStripeDetail(error));
    return stripe.v2.core.accountLinks.create(
      {
        account: accountId,
        use_case: {
          type: "account_onboarding",
          account_onboarding: {
            configurations: ["merchant"],
            refresh_url: refreshUrl,
            return_url: returnUrl,
          },
        },
      },
      { apiVersion: "2026-11-18.preview" },
    );
  }
}

function isUnsupportedConnectConfig(error: unknown) {
  const message = String(
    (error as { raw?: { message?: string }; message?: string })?.raw?.message ||
      (error as { message?: string })?.message ||
      "",
  ).toLowerCase();
  return (
    message.includes("account configuration is not supported") ||
    message.includes("not supported for this account") ||
    message.includes("unsupported combination")
  );
}

type ConnectCreateShape = {
  dashboard: "express" | "full";
  fees: "stripe" | "application";
  losses: "stripe" | "application";
  apiVersion?: string;
  key: string;
};

/** Reihenfolge: Gebühren und Verluste bei Stripe, sonst Express-Klassik. */
const CONNECT_CREATE_SHAPES: ConnectCreateShape[] = [
  {
    key: "express-stripe",
    dashboard: "express",
    fees: "stripe",
    losses: "stripe",
    apiVersion: "2026-11-18.preview",
  },
  {
    key: "full-stripe",
    dashboard: "full",
    fees: "stripe",
    losses: "stripe",
  },
  {
    key: "express-application",
    dashboard: "express",
    fees: "application",
    losses: "application",
  },
];

async function createSectionConnectAccount(
  stripe: ReturnType<typeof getPlatformStripe>,
  input: {
    sectionId: string;
    clubId: string;
    sectionName: string;
    displayName: string;
    email: string;
  },
) {
  const contact =
    input.email.includes("@") && !input.email.endsWith(".local")
      ? { contact_email: input.email }
      : {};
  let lastError: unknown;
  for (const shape of CONNECT_CREATE_SHAPES) {
    try {
      return await stripe.v2.core.accounts.create(
        {
          ...contact,
          display_name: input.displayName,
          dashboard: shape.dashboard,
          identity: {
            country: "it",
            entity_type: "company",
            business_details: { registered_name: input.displayName },
          },
          configuration: {
            merchant: {
              capabilities: {
                card_payments: { requested: true },
              },
            },
          },
          defaults: {
            currency: "eur",
            responsibilities: {
              fees_collector: shape.fees,
              losses_collector: shape.losses,
            },
          },
          metadata: {
            clubId: input.clubId,
            sectionId: input.sectionId,
            sectionName: input.sectionName,
            connectShape: shape.key,
          },
          include: ["configuration.merchant", "identity", "requirements"],
        },
        {
          idempotencyKey: `connect-section-v4-${shape.key}-${input.sectionId}`,
          ...(shape.apiVersion ? { apiVersion: shape.apiVersion } : {}),
        },
      );
    } catch (error) {
      lastError = error;
      if (!isUnsupportedConnectConfig(error)) throw error;
      console.warn("Stripe Connect shape rejected", shape.key, safeStripeDetail(error));
    }
  }
  throw lastError instanceof Error
    ? lastError
    : new Error("Stripe hat keine passende Konto-Konfiguration akzeptiert.");
}

export async function beginSectionStripeOnboarding(sectionId: string): Promise<
  | { url: string }
  | { code: "no-platform-key" | "missing" | "missing-iban" | "stripe"; detail?: string }
> {
  if (!platformStripeSecret()) return { code: "no-platform-key" };
  const section = await prisma.section.findUnique({
    where: { id: sectionId },
    include: { club: true, paymentConfig: true },
  });
  if (!section) return { code: "missing" };
  if (!sectionBank(section.paymentConfig)) return { code: "missing-iban" };

  const stripe = getPlatformStripe();
  try {
    let accountId = section.paymentConfig?.stripeAccountId ?? null;
    if (!accountId) {
      const admin = await runWithClub(section.clubId, () =>
        prisma.user.findFirst({
          where: { role: "ADMIN", canLogin: true },
          orderBy: { createdAt: "asc" },
          select: { email: true },
        }),
      );
      const email = admin?.email?.trim().toLowerCase() ?? "";
      const displayName = `${section.club.name} – ${section.name}`;
      const created = await createSectionConnectAccount(stripe, {
        sectionId: section.id,
        clubId: section.clubId,
        sectionName: section.name,
        displayName,
        email,
      });
      accountId = created.id;
      await saveConnectAccount(await stripe.accounts.retrieve(accountId));
    }

    const ready =
      Boolean(section.paymentConfig?.stripeChargesEnabled) &&
      Boolean(section.paymentConfig?.stripeDetailsSubmitted);
    // IBAN erst nach der Stripe-Einrichtung anhängen, sonst kann die
    // Hosted-Onboarding-Seite von Stripe leer bleiben.
    if (ready) {
      await syncSectionPayoutBank(section.id);
      try {
        const login = await stripe.accounts.createLoginLink(accountId);
        return { url: login.url };
      } catch (error) {
        console.error("Stripe Express Login", sectionId, error);
      }
    }
    const link = await accountLink(accountId, section.clubId, section.id);
    return { url: link.url };
  } catch (error) {
    console.error("Stripe Connect Onboarding", sectionId, error);
    return { code: "stripe", detail: safeStripeDetail(error) };
  }
}

export async function sectionStripeDashboardLink(sectionId: string): Promise<
  | { url: string }
  | { code: "no-platform-key" | "missing" | "missing-iban" | "stripe"; detail?: string }
> {
  if (!platformStripeSecret()) return { code: "no-platform-key" };
  const state = await connectAccountForSection(sectionId);
  if (!state.accountId) return { code: "missing" };
  try {
    const login = await getPlatformStripe().accounts.createLoginLink(state.accountId);
    return { url: login.url };
  } catch (error) {
    console.error("Stripe Express Dashboard", sectionId, error);
    return beginSectionStripeOnboarding(sectionId);
  }
}
