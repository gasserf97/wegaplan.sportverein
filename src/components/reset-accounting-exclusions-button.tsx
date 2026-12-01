"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { resetAccountingExclusionsAction } from "@/app/actions/accounting";
import { useI18n } from "@/components/locale-provider";
import { Button } from "@/components/ui/button";

export function ResetAccountingExclusionsButton({
  exclusionCount,
}: {
  exclusionCount: number;
}) {
  const { t } = useI18n();
  const router = useRouter();
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  return (
    <div className="grid gap-1">
      <Button
        type="button"
        variant="outline"
        size="sm"
        disabled={pending || exclusionCount <= 0}
        title={
          exclusionCount <= 0
            ? t("accounting.resetExclusionsEmpty")
            : undefined
        }
        onClick={() => {
          if (
            !window.confirm(
              t("accounting.resetExclusionsConfirm", {
                count: String(exclusionCount),
              }),
            )
          ) {
            return;
          }
          setError(null);
          setMessage(null);
          start(async () => {
            const result = await resetAccountingExclusionsAction();
            if (result.error) {
              setError(result.error);
              return;
            }
            setMessage(
              t("accounting.resetExclusionsDone", {
                count: String(result.restored ?? 0),
              }),
            );
            router.refresh();
          });
        }}
      >
        {pending
          ? t("common.pleaseWait")
          : t("accounting.resetExclusions", {
              count: String(exclusionCount),
            })}
      </Button>
      {error ? <p className="text-xs text-destructive">{error}</p> : null}
      {message ? <p className="text-xs text-muted-foreground">{message}</p> : null}
      <p className="text-xs text-muted-foreground">
        {t("accounting.resetExclusionsHint")}
      </p>
    </div>
  );
}
