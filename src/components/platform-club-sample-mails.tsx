"use client";

import { useState, useTransition } from "react";
import { sendClubSampleMailsAction } from "@/app/actions/platform";
import { CLUB_SAMPLE_MAIL_TO } from "@/lib/club-sample-mails-shared";

export function PlatformClubSampleMails({
  clubId,
  clubName,
}: {
  clubId: string;
  clubName: string;
}) {
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  return (
    <div className="grid gap-2">
      <button
        type="button"
        disabled={pending}
        className="inline-flex h-9 items-center justify-center rounded-md border border-border bg-background px-4 text-sm disabled:opacity-60"
        onClick={() => {
          setError(null);
          setMessage(null);
          start(async () => {
            const result = await sendClubSampleMailsAction(clubId);
            if (result.error) {
              setError(result.error);
              return;
            }
            setMessage(result.message ?? "Gesendet.");
          });
        }}
      >
        {pending
          ? "Senden…"
          : `Beispiel-Mails an ${CLUB_SAMPLE_MAIL_TO} senden`}
      </button>
      {error ? <p className="text-sm text-destructive">{error}</p> : null}
      {message ? <p className="text-sm text-primary">{message}</p> : null}
      <p className="text-xs text-muted-foreground">
        Geht mit Logo, Farben, Stempel und Texten von {clubName}. Die Mails sind
        als Beispiel gekennzeichnet.
      </p>
    </div>
  );
}
