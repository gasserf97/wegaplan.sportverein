import { createHash, randomBytes } from "node:crypto";
import type { User } from "@/generated/prisma/client";
import { jwtVerify, errors as JoseErrors } from "jose";
import { prisma } from "@/lib/prisma";
import {
  sendAccountInviteEmail,
  sendVerificationEmail,
  verificationLink,
} from "@/lib/mail";

const VERIFY_HOURS = 48;
const PURPOSE = "email_verify";

function getAuthSecret() {
  const secret = process.env.AUTH_SECRET;
  if (!secret) {
    throw new Error("AUTH_SECRET fehlt.");
  }
  return new TextEncoder().encode(secret);
}

/** Token aus URL/E-Mail säubern. */
export function normalizeVerifyToken(raw: string | null | undefined) {
  if (!raw) return "";
  return raw
    .trim()
    .replace(/^<|>$/g, "")
    .replace(/[),.;]+$/g, "")
    .trim();
}

export type EmailVerificationResult = {
  email: string;
  confirmUrl: string;
  sent: boolean;
  error?: string;
};

export type VerifyTokenLookup =
  | { status: "ok"; user: User }
  | { status: "missing" }
  | { status: "expired" }
  | { status: "used" };

/** Legacy JWT in der URL – Fingerprint wie bei früherer Ausstellung. */
function tokenFingerprint(token: string) {
  return createHash("sha256").update(token).digest("base64url");
}

/**
 * Kurzer Hex-Token ohne Punkte. JWTs in der URL werden von Mail-Programmen
 * oft an den Punkten abgeschnitten, der Link ist dann „ungültig“.
 */
function createVerifyToken() {
  // 16 Bytes: die komplette URL bleibt unter 76 Zeichen, damit sie in
  // Text-Mails nicht umbrochen und dadurch abgeschnitten wird.
  return randomBytes(16).toString("hex");
}

function hashVerifyToken(token: string) {
  return createHash("sha256").update(token).digest("hex");
}

function isLegacyJwt(token: string) {
  return token.split(".").length === 3;
}

export async function findUserByVerifyToken(token: string) {
  const result = await lookupVerifyToken(token);
  return result.status === "ok" ? result.user : null;
}

export async function lookupVerifyToken(
  rawToken: string,
): Promise<VerifyTokenLookup> {
  const token = normalizeVerifyToken(rawToken);
  if (!token) return { status: "missing" };

  if (!isLegacyJwt(token)) {
    const user = await prisma.user.findUnique({
      where: { emailVerifyToken: hashVerifyToken(token) },
    });
    if (!user || !user.canLogin) return { status: "missing" };
    if (
      !user.emailVerifyExpiresAt ||
      user.emailVerifyExpiresAt.getTime() <= Date.now()
    ) {
      return { status: "expired" };
    }
    return { status: "ok", user };
  }

  try {
    const { payload } = await jwtVerify(token, getAuthSecret());
    if (payload.purpose !== PURPOSE || typeof payload.sub !== "string") {
      return { status: "missing" };
    }

    const user = await prisma.user.findUnique({
      where: { id: payload.sub },
    });
    if (!user || !user.canLogin) {
      return { status: "missing" };
    }

    if (
      user.emailVerifyExpiresAt &&
      user.emailVerifyExpiresAt.getTime() < Date.now()
    ) {
      return { status: "expired" };
    }

    const stored = user.emailVerifyToken?.trim() ?? "";
    if (!stored) {
      // Bereits verbraucht oder nie ausgestellt.
      return user.emailVerifiedAt ? { status: "used" } : { status: "missing" };
    }

    const fingerprint = tokenFingerprint(token);
    const jti = typeof payload.jti === "string" ? payload.jti : "";
    // Aktuell: Hash des JWT. Legacy vor dem Fix: "jwt:<userId>".
    const matches =
      stored === fingerprint ||
      stored === `jwt:${payload.sub}` ||
      (jti.length > 0 && stored === `jti:${jti}`);
    if (!matches) {
      return { status: "used" };
    }

    return { status: "ok", user };
  } catch (error) {
    if (
      error instanceof JoseErrors.JWTExpired ||
      (error instanceof Error && error.name === "JWTExpired")
    ) {
      return { status: "expired" };
    }
    console.warn("Verify-JWT ungültig", {
      tokenLength: token.length,
      name: error instanceof Error ? error.name : "unknown",
    });
    return { status: "missing" };
  }
}

async function issueLink(
  userId: string,
  email: string,
  nextPath: string | undefined,
  send: (confirmUrl: string) => Promise<{ sent: boolean; message?: string }>,
  clubSlug?: string,
): Promise<EmailVerificationResult> {
  const token = createVerifyToken();
  await prisma.user.update({
    where: { id: userId },
    data: {
      emailVerifyToken: hashVerifyToken(token),
      emailVerifyExpiresAt: new Date(Date.now() + VERIFY_HOURS * 60 * 60 * 1000),
    },
  });

  const confirmUrl = await verificationLink(token, nextPath, clubSlug);
  const delivery = await send(confirmUrl);
  if (delivery.sent) {
    return { email, confirmUrl, sent: true };
  }
  return {
    email,
    confirmUrl,
    sent: false,
    error: delivery.message,
  };
}

export async function issueEmailVerification(
  userId: string,
  nextPath?: string,
  options?: { clubSlug?: string },
): Promise<EmailVerificationResult> {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { email: true },
  });
  if (!user) throw new Error("Benutzer nicht gefunden.");

  const result = await issueLink(
    userId,
    user.email,
    nextPath,
    (url) => sendVerificationEmail(user.email, url),
    options?.clubSlug,
  );
  if (!result.sent) {
    console.error("Bestätigungsmail", user.email, result.error);
  }
  return result;
}

/** Familien-Einladung: Account angelegt + Link zum Passwort setzen. */
export async function issueAccountInvite(
  userId: string,
  nextPath?: string,
  options?: { clubSlug?: string },
): Promise<EmailVerificationResult> {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { email: true, name: true },
  });
  if (!user) throw new Error("Benutzer nicht gefunden.");

  const result = await issueLink(
    userId,
    user.email,
    nextPath,
    (url) => sendAccountInviteEmail(user.email, user.name, url),
    options?.clubSlug,
  );
  if (!result.sent) {
    console.error("Einladungsmail", user.email, result.error);
  }
  return result;
}

export async function verifyEmailToken(token: string) {
  const lookup = await lookupVerifyToken(token);
  if (lookup.status !== "ok") return null;

  return prisma.user.update({
    where: { id: lookup.user.id },
    data: {
      emailVerifiedAt: new Date(),
      emailVerifyToken: null,
      emailVerifyExpiresAt: null,
    },
  });
}
