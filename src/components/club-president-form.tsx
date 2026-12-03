"use client";

import { useActionState } from "react";
import {
  updateClubPresident,
  type ClubPresidentState,
} from "@/app/actions/club";

const initialState: ClubPresidentState = {};

export function ClubPresidentForm({ presidentName }: { presidentName: string }) {
  const [state, formAction, pending] = useActionState(
    updateClubPresident,
    initialState,
  );

  return (
    <form action={formAction} className="mt-8 space-y-4">
      <label className="block text-sm font-medium" htmlFor="presidentName">
        Name des Präsidenten
      </label>
      <input
        id="presidentName"
        name="presidentName"
        defaultValue={presidentName}
        required
        minLength={2}
        maxLength={80}
        autoComplete="name"
        className="h-10 w-full rounded-lg border border-border bg-background px-3 text-sm"
      />
      <p className="text-sm text-muted-foreground">
        Der Name steht im Text und links über dem Stempel auf der Einzahlungsbestätigung.
      </p>
      {state.error ? (
        <p className="text-sm text-destructive">{state.error}</p>
      ) : null}
      {state.saved ? (
        <p className="text-sm text-primary">Gespeichert. Neue Bestätigungen verwenden diesen Namen.</p>
      ) : null}
      <button
        type="submit"
        disabled={pending}
        className="inline-flex h-10 items-center justify-center rounded-lg bg-primary px-4 text-sm font-medium text-primary-foreground disabled:opacity-60"
      >
        {pending ? "Speichern…" : "Speichern"}
      </button>
    </form>
  );
}
