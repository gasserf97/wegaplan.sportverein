import { randomBytes } from "node:crypto";
import { hash } from "bcryptjs";
import {
  familyEmailPlaceholder,
  isFamilyEmailPlaceholder,
  isPendingTaxId,
  joinPersonName,
  parsePhone,
} from "@/lib/profile";
import { prisma } from "@/lib/prisma";
import { requireCurrentClubId } from "@/lib/tenant";
import { readMemberSheet } from "@/lib/xlsx-read";
import {
  allocateUniqueUsername,
  normalizeUsername,
  usernameCandidateFromEmail,
} from "@/lib/username";
import {
  chooseHolders,
  matchExisting,
  prepareRows,
  type ExistingUser,
  type MemberImportResult,
  type PreparedRow,
} from "@/lib/member-import-parse";

export {
  MEMBER_IMPORT_HEADERS,
  memberImportTemplateBuffer,
  prepareRows,
} from "@/lib/member-import-parse";
export type {
  MemberImportNotice,
  MemberImportResult,
} from "@/lib/member-import-parse";

export async function importMembersFromBuffer(
  buffer: Buffer,
): Promise<MemberImportResult> {
  const grid = readMemberSheet(buffer).rows;
  return importMemberGrid(grid);
}

export async function importMemberGrid(
  grid: string[][],
): Promise<MemberImportResult> {
  const clubId = await requireCurrentClubId();
  const prepared = prepareRows(grid);
  const notices = prepared.notices;
  const skippedRows = new Set(notices.map((item) => item.row));
  const groups = new Map<string, PreparedRow[]>();
  for (const row of prepared.rows) {
    if (!row.familyKey) continue;
    const list = groups.get(row.familyKey) ?? [];
    list.push(row);
    groups.set(row.familyKey, list);
  }
  const holderByKey = new Map<string, PreparedRow>();
  for (const [key, group] of groups) {
    const holder = chooseHolders(group, notices);
    if (!holder) {
      for (const row of group) skippedRows.add(row.row);
      continue;
    }
    if (holder.canLogin === false) {
      notices.push({
        row: holder.row,
        message: "Der Kontoinhaber braucht einen Login.",
      });
      for (const row of group) skippedRows.add(row.row);
      continue;
    }
    holderByKey.set(key, holder);
  }

  const usable = prepared.rows.filter((row) => !skippedRows.has(row.row));
  for (const row of usable) {
    if (!row.firstName || !row.lastName) {
      notices.push({ row: row.row, message: "Vorname und Nachname fehlen." });
      skippedRows.add(row.row);
    }
  }
  const ready = usable.filter((row) => !skippedRows.has(row.row));

  const existing = await prisma.user.findMany({
    select: {
      id: true,
      email: true,
      taxId: true,
      username: true,
      name: true,
      managedById: true,
      _count: { select: { dependents: true } },
    },
  });
  const known: ExistingUser[] = existing.map((user) => ({
    id: user.id,
    email: user.email,
    taxId: user.taxId,
    username: user.username,
    name: user.name,
    managedById: user.managedById,
    dependentCount: user._count.dependents,
  }));

  const resolved = new Map<
    number,
    { row: PreparedRow; id: string; created: boolean }
  >();
  let created = 0;
  let updated = 0;

  for (const row of ready) {
    const match = matchExisting(row, known);
    if ("error" in match && match.error) {
      notices.push({ row: row.row, message: match.error });
      continue;
    }
    const current = match.user;
    if (!current && !row.birthDate) {
      notices.push({
        row: row.row,
        message: "Neue Personen brauchen ein Geburtsdatum.",
      });
      continue;
    }
    const wantsLogin = row.canLogin !== false;
    if (!current && wantsLogin && !row.email) {
      notices.push({
        row: row.row,
        message: "Mit Login braucht die Person eine E-Mail.",
      });
      continue;
    }
    if (row.email && !row.email.includes("@")) {
      notices.push({ row: row.row, message: "E-Mail ist ungültig." });
      continue;
    }
    let phone = "";
    if (row.phone) {
      const parsedPhone = parsePhone(row.phone);
      if (!parsedPhone) {
        notices.push({ row: row.row, message: "Telefonnummer ist ungültig." });
        continue;
      }
      phone = parsedPhone;
    }

    try {
      if (current) {
        await prisma.user.update({
          where: { id: current.id },
          data: {
            name: joinPersonName(row.firstName, row.lastName),
            ...(row.email && !isFamilyEmailPlaceholder(row.email)
              ? { email: row.email }
              : {}),
            ...(phone ? { phone } : {}),
            ...(row.taxId && !isPendingTaxId(row.taxId)
              ? { taxId: row.taxId }
              : {}),
            ...(row.street ? { street: row.street } : {}),
            ...(row.postalCode ? { postalCode: row.postalCode } : {}),
            ...(row.city ? { city: row.city } : {}),
            ...(row.birthDate ? { birthDate: row.birthDate } : {}),
            ...(row.gender ? { gender: row.gender } : {}),
            ...(row.canLogin == null ? {} : { canLogin: row.canLogin }),
          },
        });
        current.name = joinPersonName(row.firstName, row.lastName);
        if (row.email) current.email = row.email;
        if (row.taxId) current.taxId = row.taxId;
        updated += 1;
        resolved.set(row.row, { row, id: current.id, created: false });
        continue;
      }

      const usernameBase = row.username
        ? normalizeUsername(row.username)
        : row.email
          ? usernameCandidateFromEmail(row.email)
          : usernameCandidateFromEmail(
              `${row.firstName}.${row.lastName}@mitglied.local`,
            );
      const username = await allocateUniqueUsername(usernameBase);
      const email = row.email || familyEmailPlaceholder(username);
      const taxId =
        row.taxId ||
        `PEND${randomBytes(8).toString("hex").toUpperCase()}`.slice(0, 16);
      const user = await prisma.user.create({
        data: {
          clubId,
          username,
          name: joinPersonName(row.firstName, row.lastName),
          email,
          phone,
          taxId,
          street: row.street,
          postalCode: row.postalCode,
          city: row.city,
          birthDate: row.birthDate!,
          ...(row.gender ? { gender: row.gender } : {}),
          passwordHash: await hash(randomBytes(24).toString("hex"), 10),
          canLogin: wantsLogin,
          emailVerifiedAt: new Date(),
        },
      });
      known.push({
        id: user.id,
        email: user.email,
        taxId: user.taxId,
        username: user.username,
        name: user.name,
        managedById: null,
        dependentCount: 0,
      });
      created += 1;
      resolved.set(row.row, { row, id: user.id, created: true });
    } catch (error) {
      const message =
        error instanceof Error ? error.message : "Speichern fehlgeschlagen.";
      notices.push({
        row: row.row,
        message: message.includes("Unique constraint")
          ? "E-Mail oder Benutzername ist bereits vergeben."
          : "Speichern fehlgeschlagen.",
      });
    }
  }

  let linked = 0;
  for (const item of resolved.values()) {
    const { row } = item;
    const user = known.find((entry) => entry.id === item.id);
    if (!user) continue;
    let rootId: string | null = null;
    if (row.familyKey) {
      const holder = holderByKey.get(row.familyKey);
      const holderResolved = holder ? resolved.get(holder.row) : undefined;
      if (!holder || !holderResolved) {
        notices.push({
          row: row.row,
          message:
            "Der Kontoinhaber dieser Familiennummer wurde nicht gespeichert.",
        });
        continue;
      }
      if (holder.row === row.row) {
        if (user.managedById) {
          notices.push({
            row: row.row,
            message:
              "Kontoinhaber gehört schon zu einer anderen Familie und bleibt dort.",
          });
        }
        continue;
      }
      rootId = holderResolved.id;
    } else if (row.familyOf) {
      rootId = resolveFamilyOf(row.familyOf, resolved, known);
      if (!rootId) {
        notices.push({
          row: row.row,
          message: `Familienkonto „${row.familyOf}“ ist nicht eindeutig auffindbar.`,
        });
        continue;
      }
    } else {
      continue;
    }
    if (rootId === user.id) continue;
    if (user.dependentCount > 0) {
      notices.push({
        row: row.row,
        message:
          "Person hat selbst Angehörige und wird nicht in eine andere Familie verschoben.",
      });
      continue;
    }
    if (user.managedById && user.managedById !== rootId) {
      notices.push({
        row: row.row,
        message:
          "Person gehört schon zu einer anderen Familie und wird nicht umgehängt.",
      });
      continue;
    }
    if (user.managedById === rootId) continue;
    await prisma.user.update({
      where: { id: user.id },
      data: { managedById: rootId },
    });
    user.managedById = rootId;
    const root = known.find((entry) => entry.id === rootId);
    if (root) root.dependentCount += 1;
    linked += 1;
  }

  notices.sort((a, b) => a.row - b.row);
  return { created, updated, linked, notices };
}

function resolveFamilyOf(
  label: string,
  resolved: Map<number, { row: PreparedRow; id: string }>,
  known: ExistingUser[],
) {
  const needle = label.trim().toLowerCase();
  const imported = [...resolved.values()].filter((item) => {
    const name = joinPersonName(
      item.row.firstName,
      item.row.lastName,
    ).toLowerCase();
    return (
      name === needle ||
      item.row.email === needle ||
      item.row.username.toLowerCase() === needle
    );
  });
  if (imported.length === 1) return imported[0]!.id;
  if (imported.length > 1) return null;
  const stored = known.filter((user) => {
    return (
      user.email.toLowerCase() === needle ||
      user.username.toLowerCase() === needle ||
      user.name.trim().toLowerCase() === needle
    );
  });
  if (stored.length === 1) return stored[0]!.id;
  return null;
}
