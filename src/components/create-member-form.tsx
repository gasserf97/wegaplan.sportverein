"use client";

import { useActionState, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  createMemberAction,
  type MemberFormState,
} from "@/app/actions/members";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { GenderField } from "@/components/gender-field";
import { TaxIdField } from "@/components/tax-id-field";

export function CreateMemberForm({
  accountAddress,
}: {
  accountAddress: {
    street: string;
    postalCode: string;
    city: string;
  } | null;
}) {
  const router = useRouter();
  const [state, formAction, pending] = useActionState<MemberFormState, FormData>(
    createMemberAction,
    null,
  );

  useEffect(() => {
    if (state && "ok" in state) router.refresh();
  }, [state, router]);

  const draft = state && "error" in state ? state.fields : undefined;
  const formKey =
    state && "ok" in state ? "saved" : draft ? "error" : "new";
  const [noPlatformAccess, setNoPlatformAccess] = useState(
    () => draft?.noPlatformAccess ?? true,
  );
  const [useAccountAddress, setUseAccountAddress] = useState(
    () => draft?.useAccountAddress ?? false,
  );
  const [open, setOpen] = useState(false);
  const hasAccountAddress = Boolean(
    accountAddress?.street.trim() &&
      accountAddress.postalCode.trim() &&
      accountAddress.city.trim(),
  );
  const addressLabel = hasAccountAddress
    ? `${accountAddress!.street}, ${accountAddress!.postalCode} ${accountAddress!.city}`
    : null;

  return (
    <section className="mt-6 rounded-2xl border border-border bg-card">
      <h2 className="text-xl">
        <button
          type="button"
          aria-expanded={open}
          aria-controls="create-member-panel"
          onClick={() => setOpen((value) => !value)}
          className="flex w-full items-center justify-between gap-3 px-5 py-4 text-left"
        >
          Mitglied anlegen
          <span
            aria-hidden
            className={`text-muted-foreground transition-transform ${open ? "rotate-180" : ""}`}
          >
            ▾
          </span>
        </button>
      </h2>
      {open ? (
    <form
      id="create-member-panel"
      key={formKey}
      action={formAction}
      className="px-5 pb-5"
    >
      <p className="text-sm text-muted-foreground">
        Eigenständige Person, kein Familienkonto. Ohne Zugang kann sie sich
        nicht anmelden. E-Mail ist dann optional, Bestätigungen gehen an die
        buchende Person.
      </p>
      <div className="mt-4 grid items-start gap-3 sm:grid-cols-2">
        <label className="flex items-start gap-2 text-sm sm:col-span-2">
          <input
            type="checkbox"
            name="noPlatformAccess"
            checked={noPlatformAccess}
            onChange={(event) => setNoPlatformAccess(event.target.checked)}
            className="mt-0.5 size-4 accent-primary"
          />
          <span>
            Kein Zugang zur Plattform
            <span className="mt-0.5 block text-xs text-muted-foreground">
              {noPlatformAccess
                ? "Die Person bleibt eigenständig und erhält keine Einladung."
                : "E-Mail ist Pflicht. Beim Speichern geht die Einladung raus, das Passwort legt die Person selbst fest."}
            </span>
          </span>
        </label>
        <div className="grid gap-2">
          <Label htmlFor="create-firstName" required>
            Vorname
          </Label>
          <Input
            id="create-firstName"
            name="firstName"
            autoComplete="given-name"
            defaultValue={draft?.firstName}
            required
          />
        </div>
        <div className="grid gap-2">
          <Label htmlFor="create-lastName" required>
            Nachname
          </Label>
          <Input
            id="create-lastName"
            name="lastName"
            autoComplete="family-name"
            defaultValue={draft?.lastName}
            required
          />
        </div>
        <div className="grid gap-2">
          <Label htmlFor="create-birth" required>
            Geburtsdatum
          </Label>
          <Input
            id="create-birth"
            name="birthDate"
            type="date"
            defaultValue={draft?.birthDate}
            required
          />
        </div>
        <GenderField id="create-gender" defaultValue={draft?.gender} />
        <div className="grid gap-2">
          <Label htmlFor="create-email" required={!noPlatformAccess}>
            E-Mail
          </Label>
          <Input
            id="create-email"
            name="email"
            type="email"
            defaultValue={draft?.email}
            required={!noPlatformAccess}
          />
        </div>
        <div className="grid gap-2">
          <Label htmlFor="create-phone" required={!noPlatformAccess}>
            Mobiltelefon
          </Label>
          <Input
            id="create-phone"
            name="phone"
            type="tel"
            defaultValue={draft?.phone}
            required={!noPlatformAccess}
          />
        </div>
        <div className="sm:col-span-2">
          <TaxIdField
            id="create-tax"
            label="Steuernummer / Codice fiscale"
            defaultValue={draft?.taxId}
          />
        </div>
        <div className="grid gap-3 sm:col-span-2">
          {hasAccountAddress ? (
            <label className="flex items-start gap-2 text-sm">
              <input
                type="checkbox"
                name="useAccountAddress"
                checked={useAccountAddress}
                onChange={(event) => setUseAccountAddress(event.target.checked)}
                className="mt-0.5 size-4 accent-primary"
              />
              <span>
                Adresse des aktuell angemeldeten Haupt-Admins übernehmen
                <span className="mt-0.5 block text-xs text-muted-foreground">
                  {addressLabel}
                </span>
              </span>
            </label>
          ) : null}
          {!useAccountAddress || !hasAccountAddress ? (
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="grid gap-2 sm:col-span-2">
                <Label htmlFor="create-street" required>
                  Straße und Hausnummer
                </Label>
                <Input
                  id="create-street"
                  name="street"
                  defaultValue={draft?.street}
                  required
                />
              </div>
              <div className="grid gap-2">
                <Label htmlFor="create-postal" required>
                  Postleitzahl
                </Label>
                <Input
                  id="create-postal"
                  name="postalCode"
                  defaultValue={draft?.postalCode}
                  required
                />
              </div>
              <div className="grid gap-2">
                <Label htmlFor="create-city" required>
                  Wohnort
                </Label>
                <Input
                  id="create-city"
                  name="city"
                  defaultValue={draft?.city}
                  required
                />
              </div>
            </div>
          ) : null}
        </div>
        <div className="flex flex-col gap-2 sm:col-span-2 sm:flex-row sm:items-center">
          <Button type="submit" disabled={pending}>
            {pending ? "Anlegen…" : "Mitglied anlegen"}
          </Button>
          {state && "error" in state ? (
            <p className="text-sm text-destructive">{state.error}</p>
          ) : null}
          {state && "ok" in state ? (
            <p className="text-sm text-muted-foreground">Mitglied angelegt.</p>
          ) : null}
        </div>
      </div>
    </form>
      ) : null}
    </section>
  );
}
