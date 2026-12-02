"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { setSubscriptionCheckedOff } from "@/app/actions/subscription-checkoff";

export function SubscriptionCheckoff({
  subscriptionId,
  checked,
  memberName,
  checkLabel,
  detail,
}: {
  subscriptionId: string;
  checked: boolean;
  memberName: string;
  checkLabel: string;
  detail: string | null;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [override, setOverride] = useState<boolean | null>(null);
  const [error, setError] = useState<string | null>(null);
  const shown = override ?? checked;

  return (
    <div className="flex items-start gap-2">
      <input
        type="checkbox"
        className="mt-0.5 h-4 w-4 accent-primary"
        checked={shown}
        disabled={pending}
        aria-label={`${memberName} ${checkLabel}`}
        onChange={(event) => {
          const next = event.target.checked;
          setOverride(next);
          setError(null);
          startTransition(async () => {
            const result = await setSubscriptionCheckedOff(subscriptionId, next);
            if ("error" in result) {
              setOverride(null);
              setError(result.error);
              return;
            }
            router.refresh();
          });
        }}
      />
      {shown && detail ? (
        <span className="text-xs text-muted-foreground">{detail}</span>
      ) : null}
      {error ? <span className="text-xs text-destructive">{error}</span> : null}
    </div>
  );
}
