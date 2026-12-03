import { familyEmailPlaceholder } from "@/lib/profile";

/** Eigenständiges Mitglied: kein Familienkonto. Ohne Zugang ist die E-Mail optional. */
export function standaloneMemberAccess(input: {
  noPlatformAccess: boolean;
  email: string;
  username: string;
}):
  | { error: string }
  | { canLogin: boolean; email: string; managedById: null } {
  const email = input.email.trim().toLowerCase();
  if (!input.noPlatformAccess && !email) {
    return {
      error: "Für den Plattformzugang bitte eine E-Mail-Adresse angeben.",
    };
  }
  return {
    canLogin: !input.noPlatformAccess,
    email:
      input.noPlatformAccess && !email
        ? familyEmailPlaceholder(input.username)
        : email,
    managedById: null,
  };
}
