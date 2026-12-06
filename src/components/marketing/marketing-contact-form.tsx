"use client";

import { useActionState } from "react";
import {
  submitMarketingContactAction,
  type MarketingContactState,
} from "@/app/actions/marketing-contact";

const initialState: MarketingContactState = { ok: false };

export function MarketingContactForm() {
  const [state, formAction, pending] = useActionState(
    submitMarketingContactAction,
    initialState,
  );

  return (
    <form action={formAction} className="grid gap-4">
      <div className="grid gap-4 sm:grid-cols-2">
        <label className="grid gap-1.5 text-base">
          <span className="font-medium">Name</span>
          <input
            name="name"
            required
            maxLength={120}
            autoComplete="name"
            className="h-12 rounded-md border border-[var(--wc-ink)]/15 bg-white px-3 outline-none ring-[var(--wc-pine)] focus:ring-2"
          />
        </label>
        <label className="grid gap-1.5 text-base">
          <span className="font-medium">E-Mail</span>
          <input
            name="email"
            type="email"
            required
            maxLength={200}
            autoComplete="email"
            className="h-12 rounded-md border border-[var(--wc-ink)]/15 bg-white px-3 outline-none ring-[var(--wc-pine)] focus:ring-2"
          />
        </label>
      </div>
      <label className="grid gap-1.5 text-base">
        <span className="font-medium">Verein (optional)</span>
        <input
          name="club"
          maxLength={160}
          className="h-12 rounded-md border border-[var(--wc-ink)]/15 bg-white px-3 outline-none ring-[var(--wc-pine)] focus:ring-2"
        />
      </label>
      <label className="grid gap-1.5 text-base">
        <span className="font-medium">Nachricht</span>
        <textarea
          name="message"
          required
          maxLength={4000}
          rows={6}
          className="rounded-md border border-[var(--wc-ink)]/15 bg-white px-3 py-2 outline-none ring-[var(--wc-pine)] focus:ring-2"
        />
      </label>
      {/* Honeypot */}
      <input
        type="text"
        name="company"
        tabIndex={-1}
        autoComplete="off"
        className="hidden"
        aria-hidden
      />
      {state.message ? (
        <p
          className={
            state.ok
              ? "text-base text-[var(--wc-pine)]"
              : "text-base text-[var(--wc-signal)]"
          }
          role="status"
        >
          {state.message}
        </p>
      ) : null}
      <button
        type="submit"
        disabled={pending}
        className="inline-flex h-14 w-fit items-center rounded-md bg-[var(--wc-signal)] px-6 text-lg font-semibold text-white disabled:opacity-60"
      >
        {pending ? "Wird gesendet…" : "Nachricht senden"}
      </button>
    </form>
  );
}
