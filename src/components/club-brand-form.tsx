"use client";

import { useActionState, useEffect, useState } from "react";
import {
  updateClubBrandAction,
  updateClubStampAction,
  type ClubLogoState,
} from "@/app/actions/club-profile";
import type {
  ClubBrand,
  PaymentConfirmationScope,
} from "@/lib/club-brand-shared";
import {
  DEFAULT_PAYMENT_CONFIRMATION_LEGAL_NOTES,
  DEFAULT_PAYMENT_CONFIRMATION_TITLE,
} from "@/lib/club-brand-shared";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";

type CatalogItem = { id: string; title: string };

function ConfirmationScopeFields({
  prefix,
  label,
  scope,
  courses,
  plans,
}: {
  prefix: string;
  label: string;
  scope: PaymentConfirmationScope;
  courses: CatalogItem[];
  plans: CatalogItem[];
}) {
  const [appliesToAll, setAppliesToAll] = useState(scope.appliesToAll);

  return (
    <div className="grid gap-2 rounded-xl border border-border/70 bg-muted/20 p-3">
      <label className="flex items-start gap-2 text-sm">
        <input
          type="checkbox"
          name={`${prefix}AppliesToAll`}
          checked={appliesToAll}
          onChange={(event) => setAppliesToAll(event.target.checked)}
          className="mt-0.5 size-4 accent-primary"
        />
        <span>
          {label}: für alle Kurse und Abos
          <span className="mt-0.5 block text-xs text-muted-foreground">
            Abwählen, um nur ausgewählte Angebote zu treffen.
          </span>
        </span>
      </label>
      {!appliesToAll ? (
        <div className="grid gap-3 sm:grid-cols-2">
          <fieldset className="grid gap-2">
            <legend className="text-xs font-medium text-muted-foreground">
              Kurse
            </legend>
            {courses.length === 0 ? (
              <p className="text-xs text-muted-foreground">Keine Kurse.</p>
            ) : (
              <ul className="grid max-h-40 gap-1.5 overflow-y-auto pr-1">
                {courses.map((course) => (
                  <li key={course.id}>
                    <label className="flex items-start gap-2 text-sm">
                      <input
                        type="checkbox"
                        name={`${prefix}CourseId`}
                        value={course.id}
                        defaultChecked={scope.courseIds.includes(course.id)}
                        className="mt-0.5 size-4 accent-primary"
                      />
                      <span>{course.title}</span>
                    </label>
                  </li>
                ))}
              </ul>
            )}
          </fieldset>
          <fieldset className="grid gap-2">
            <legend className="text-xs font-medium text-muted-foreground">
              Abos
            </legend>
            {plans.length === 0 ? (
              <p className="text-xs text-muted-foreground">Keine Abos.</p>
            ) : (
              <ul className="grid max-h-40 gap-1.5 overflow-y-auto pr-1">
                {plans.map((plan) => (
                  <li key={plan.id}>
                    <label className="flex items-start gap-2 text-sm">
                      <input
                        type="checkbox"
                        name={`${prefix}PlanId`}
                        value={plan.id}
                        defaultChecked={scope.planIds.includes(plan.id)}
                        className="mt-0.5 size-4 accent-primary"
                      />
                      <span>{plan.title}</span>
                    </label>
                  </li>
                ))}
              </ul>
            )}
          </fieldset>
        </div>
      ) : null}
    </div>
  );
}

function SavedNote({ state }: { state: ClubLogoState }) {
  if (state && "error" in state) {
    return <p className="text-sm text-destructive">{state.error}</p>;
  }
  if (state && "ok" in state) {
    return <p className="text-sm text-primary">Gespeichert.</p>;
  }
  return null;
}

export function ClubStampForm({
  stampUrl,
  fallbackUrl,
}: {
  stampUrl: string | null;
  fallbackUrl: string | null;
}) {
  const [state, formAction, pending] = useActionState<ClubLogoState, FormData>(
    updateClubStampAction,
    null,
  );
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [trackedState, setTrackedState] = useState(state);
  const saved = state != null && "ok" in state;

  if (state !== trackedState) {
    setTrackedState(state);
    if (saved) setPreviewUrl(null);
  }

  useEffect(() => {
    return () => {
      if (previewUrl) URL.revokeObjectURL(previewUrl);
    };
  }, [previewUrl]);

  const shown = previewUrl ?? stampUrl ?? fallbackUrl;

  return (
    <form action={formAction} className="grid gap-3">
      <p className="text-xs text-muted-foreground">
        Der Stempel erscheint nur auf der Einzahlungsbestätigung, links unter
        dem Präsidenten. JPG, PNG oder WebP, höchstens 2 MB. Auf dem PDF werden
        JPG und PNG verwendet.
      </p>
      {shown ? (
        <img
          src={shown}
          alt="Stempel-Vorschau"
          className="h-24 w-auto max-w-full rounded-md bg-background object-contain object-left p-1 ring-1 ring-foreground/10"
        />
      ) : (
        <p className="text-sm text-muted-foreground">
          Noch kein Stempel. Die Einzahlungsbestätigung bleibt ohne Stempel.
        </p>
      )}
      {!stampUrl && fallbackUrl ? (
        <p className="text-xs text-muted-foreground">
          Angezeigt wird der eingebaute Stempel, solange keiner hochgeladen ist.
        </p>
      ) : null}
      <div className="grid gap-2 sm:max-w-sm">
        <Label htmlFor="club-stamp">Stempel-Datei</Label>
        <Input
          id="club-stamp"
          name="stamp"
          type="file"
          accept="image/jpeg,image/png,image/webp,.jpg,.jpeg,.png,.webp"
          className="text-sm"
          disabled={pending}
          onChange={(event) => {
            const file = event.target.files?.[0];
            setPreviewUrl((current) => {
              if (current) URL.revokeObjectURL(current);
              return file ? URL.createObjectURL(file) : null;
            });
          }}
        />
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <Button type="submit" name="intent" value="save" size="sm" disabled={pending}>
          {pending ? "Speichern…" : "Stempel speichern"}
        </Button>
        {stampUrl ? (
          <Button
            type="submit"
            name="intent"
            value="remove"
            size="sm"
            variant="outline"
            disabled={pending}
          >
            Stempel entfernen
          </Button>
        ) : null}
      </div>
      <SavedNote state={state} />
    </form>
  );
}

function ColorField({
  name,
  label,
  defaultValue,
}: {
  name: string;
  label: string;
  defaultValue: string;
}) {
  return (
    <label className="flex items-center gap-3 text-sm">
      <input
        type="color"
        name={name}
        defaultValue={defaultValue}
        aria-label={label}
        className="h-9 w-12 cursor-pointer rounded-md border border-border bg-background p-1"
      />
      <span>{label}</span>
    </label>
  );
}

export function ClubBrandForm({
  brand,
  courses,
  plans,
}: {
  brand: ClubBrand;
  courses: CatalogItem[];
  plans: CatalogItem[];
}) {
  const [state, formAction, pending] = useActionState<ClubLogoState, FormData>(
    updateClubBrandAction,
    null,
  );

  return (
    <form action={formAction} className="grid gap-4">
      <p className="text-xs text-muted-foreground">
        Diese Angaben stehen auf der Mitgliedskarte, in der
        Einzahlungsbestätigung, auf der Tennis-Quittung und im Datenschutz.
        Der Aufbau der Schreiben bleibt, nur die Werte werden eingesetzt. Leere
        Felder nutzen den Vereinsnamen bzw. keine Angabe. Die Sektionsfarben
        bleiben eigene Farben.
      </p>
      <div className="grid gap-3 sm:grid-cols-2">
        <Field name="letterName" label="Name auf Belegen" defaultValue={brand.name} />
        <Field name="namePrimary" label="Briefkopf, erste Zeile" defaultValue={brand.namePrimary} />
        <Field name="nameSecondary" label="Briefkopf, zweite Zeile" defaultValue={brand.nameSecondary} />
        <Field name="president" label="Präsident" defaultValue={brand.president} />
        <Field name="street" label="Straße" defaultValue={brand.street} />
        <Field name="postalCode" label="PLZ" defaultValue={brand.postalCode} />
        <Field name="city" label="Ort" defaultValue={brand.city} />
        <Field name="province" label="Provinz" defaultValue={brand.province} />
        <Field name="taxId" label="Steuernummer" defaultValue={brand.taxId} />
        <Field name="vatId" label="USt-IdNr." defaultValue={brand.vatId} />
        <Field name="legalForm" label="Rechtsform" defaultValue={brand.legalForm} />
        <Field
          name="tennisClubName"
          label="Name auf der Tennis-Quittung"
          defaultValue={brand.tennisClubName}
        />
      </div>
      <div className="grid gap-3">
        <p className="text-sm font-medium">Einzahlungsbestätigung</p>
        <p className="text-xs text-muted-foreground">
          Layout und Betragszeilen bleiben gleich. Überschrift, Steuerhinweis
          und Fußnoten haben jeweils eine eigene Geltung: Standard für alle
          Kurse und Abos, oder nur für ausgewählte Angebote.
        </p>
        <Field
          name="paymentConfirmationTitle"
          label="Überschrift"
          defaultValue={brand.paymentConfirmationTitle}
          placeholder={DEFAULT_PAYMENT_CONFIRMATION_TITLE}
        />
        <ConfirmationScopeFields
          prefix="paymentConfirmationTitle"
          label="Überschrift"
          scope={brand.paymentConfirmationTitleScope}
          courses={courses}
          plans={plans}
        />
        <div className="grid gap-1.5">
          <Label htmlFor="paymentConfirmationTaxNotice">
            Steuerhinweis (optional)
          </Label>
          <Textarea
            id="paymentConfirmationTaxNotice"
            name="paymentConfirmationTaxNotice"
            defaultValue={brand.paymentConfirmationTaxNotice}
            rows={4}
            placeholder="z. B. Gemäß Artikel 15, Absatz i-quinquies, DPR 917/1986 …"
          />
          <p className="text-xs text-muted-foreground">
            Leer lassen, wenn kein Absetzungs-Hinweis auf dem PDF stehen soll.
          </p>
        </div>
        <ConfirmationScopeFields
          prefix="paymentConfirmationTaxNotice"
          label="Steuerhinweis"
          scope={brand.paymentConfirmationTaxNoticeScope}
          courses={courses}
          plans={plans}
        />
        <div className="grid gap-1.5">
          <Label htmlFor="paymentConfirmationLegalNotes">
            Fußnoten (eine je Zeile)
          </Label>
          <Textarea
            id="paymentConfirmationLegalNotes"
            name="paymentConfirmationLegalNotes"
            defaultValue={brand.paymentConfirmationLegalNotes}
            rows={4}
            placeholder={DEFAULT_PAYMENT_CONFIRMATION_LEGAL_NOTES.join("\n")}
          />
          <p className="text-xs text-muted-foreground">
            Leer = Standardtexte zu MwSt. und Stempelsteuer.
          </p>
        </div>
        <ConfirmationScopeFields
          prefix="paymentConfirmationLegalNotes"
          label="Fußnoten"
          scope={brand.paymentConfirmationLegalNotesScope}
          courses={courses}
          plans={plans}
        />
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        <ColorField name="colorPrimary" label="Primärfarbe der App" defaultValue={brand.colorPrimary} />
        <ColorField name="colorCardStart" label="Karte, Anfang" defaultValue={brand.colorCardStart} />
        <ColorField name="colorCardMid" label="Karte, Mitte und Name" defaultValue={brand.colorCardMid} />
        <ColorField name="colorCardEnd" label="Karte, Ende und Angebot" defaultValue={brand.colorCardEnd} />
      </div>
      <div
        className="h-10 max-w-sm rounded-lg"
        style={{
          background: `linear-gradient(160deg, ${brand.colorCardStart} 0%, ${brand.colorCardMid} 55%, ${brand.colorCardEnd} 100%)`,
        }}
        aria-hidden
      />
      <Button type="submit" size="sm" disabled={pending} className="w-fit">
        {pending ? "Speichern…" : "Angaben speichern"}
      </Button>
      <SavedNote state={state} />
    </form>
  );
}

function Field({
  name,
  label,
  defaultValue,
  placeholder,
}: {
  name: string;
  label: string;
  defaultValue: string;
  placeholder?: string;
}) {
  return (
    <div className="grid gap-1.5">
      <Label htmlFor={name}>{label}</Label>
      <Input
        id={name}
        name={name}
        defaultValue={defaultValue}
        placeholder={placeholder}
      />
    </div>
  );
}
