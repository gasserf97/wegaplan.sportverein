"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { resetClubAccountingBookingsAction } from "@/app/actions/accounting";
import { useI18n } from "@/components/locale-provider";
import { Button } from "@/components/ui/button";

/** Superadmin-only: kompletter Reset von Buchhaltung, Kursanmeldungen und Abos. */
export function ResetAccountingExclusionsButton() {
  const { t } = useI18n();
  const router = useRouter();
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  return (
    <div className="grid max-w-sm gap-1">
      <Button
        type="button"
        variant="destructive"
        size="sm"
        disabled={pending}
        onClick={() => {
          if (!window.confirm(t("accounting.resetBookingsConfirm"))) {
            return;
          }
          if (!window.confirm(t("accounting.resetBookingsConfirm2"))) {
            return;
          }
          setError(null);
          setMessage(null);
          start(async () => {
            const result = await resetClubAccountingBookingsAction();
            if (result.error) {
              setError(result.error);
              return;
            }
            setMessage(
              t("accounting.resetBookingsDone", {
                enrollments: String(result.enrollments ?? 0),
                subscriptions: String(result.subscriptions ?? 0),
              }),
            );
            router.refresh();
          });
        }}
      >
        {pending ? t("common.pleaseWait") : t("accounting.resetBookings")}
      </Button>
      {error ? <p className="text-xs text-destructive">{error}</p> : null}
      {message ? <p className="text-xs text-muted-foreground">{message}</p> : null}
      <p className="text-xs text-muted-foreground">
        {t("accounting.resetBookingsHint")}
      </p>
    </div>
  );
}
