"use client";

import { useState, useTransition } from "react";
import { deleteClubAction } from "@/app/actions/platform";

export function PlatformDeleteClubButton({
  clubId,
  clubName,
  compact = false,
}: {
  clubId: string;
  clubName: string;
  compact?: boolean;
}) {
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);

  return (
    <div className={compact ? "grid gap-1" : "grid gap-2"}>
      <button
        type="button"
        disabled={pending}
        className={
          compact
            ? "inline-flex h-8 items-center rounded-md border border-destructive/40 px-3 text-sm text-destructive disabled:opacity-60"
            : "inline-flex h-9 items-center justify-center rounded-md border border-destructive/40 px-4 text-sm text-destructive disabled:opacity-60"
        }
        onClick={() => {
          if (
            !window.confirm(
              `Verein „${clubName}“ wirklich vollständig löschen? Mitglieder, Kurse, Buchungen und die Subdomain gehen dabei verloren.`,
            )
          ) {
            return;
          }
          if (
            !window.confirm(
              `Letzte Bestätigung: „${clubName}“ unwiderruflich löschen?`,
            )
          ) {
            return;
          }
          setError(null);
          start(async () => {
            const result = await deleteClubAction(clubId);
            if (result?.error) setError(result.error);
          });
        }}
      >
        {pending ? "Bitte warten…" : compact ? "Löschen" : "Verein löschen"}
      </button>
      {error ? <p className="text-sm text-destructive">{error}</p> : null}
    </div>
  );
}
