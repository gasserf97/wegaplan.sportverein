/** Prisma-Code wie P2021, ohne Verbindungszeichenfolge. */
export function publicDatabaseErrorCode(error: unknown) {
  if (error && typeof error === "object" && "code" in error) {
    const code = (error as { code?: unknown }).code;
    if (typeof code === "string" && /^P\d{4}$/.test(code)) return code;
  }
  const text =
    error instanceof Error ? `${error.name} ${error.message}` : String(error);
  return text.match(/\bP\d{4}\b/)?.[0] ?? "DB";
}
