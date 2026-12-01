"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { resetClubAccountingBookingsAction } from "@/app/actions/accounting";

export function PlatformResetClubBookingsButton({
  clubId,
  clubName,
}: {
  clubId: string;
  clubName: string;
}) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  return (
    <div className="grid gap-2">
      <button
        type="button"
        disabled={pending}
        className="inline-flex h-9 items-center justify-center rounded-md border border-destructive/40 px-4 text-sm text-destructive disabled:opacity-60"
        onClick={() => {
          if (
            !window.confirm(
              `Wirklich ALLE Kursanmeldungen, Abos, Platz-/Fahrzeugbuchungen und Buchhaltungseinträge von „${clubName}“ löschen? Das kann nicht rückgängig gemacht werden.`,
            )
          ) {
            return;
          }
          if (
            !window.confirm(
              `Letzte Bestätigung für „${clubName}“: Kursanmeldungen, Mitgliedschaften/Abos und Buchhaltung jetzt unwiderruflich zurücksetzen?`,
            )
          ) {
            return;
          }
          setError(null);
          setMessage(null);
          start(async () => {
            const result = await resetClubAccountingBookingsAction(clubId);
            if (result.error) {
              setError(result.error);
              return;
            }
            setMessage(
              `Zurückgesetzt: ${result.enrollments ?? 0} Kursanmeldungen, ${result.subscriptions ?? 0} Abos, ${result.courtReservations ?? 0} Platz-, ${result.deviceReservations ?? 0} Fahrzeugbuchungen.`,
            );
            router.refresh();
          });
        }}
      >
        {pending ? "Bitte warten…" : "Buchhaltung & Anmeldungen zurücksetzen"}
      </button>
      {error ? <p className="text-sm text-destructive">{error}</p> : null}
      {message ? <p className="text-sm text-primary">{message}</p> : null}
      <p className="text-xs text-muted-foreground">
        Nur Superadmin. Löscht Kursanmeldungen, Abos, Platz-/Fahrzeugbuchungen und
        die Buchhaltung. Kurse, Abo-Vorlagen und Mitglieder bleiben.
      </p>
    </div>
  );
}
