"use client";

import { useActionState, useMemo, useState } from "react";
import {
  adminBulkFreeGrantAction,
  type AdminBulkGrantState,
} from "@/app/actions/admin-bulk-grant";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export type BulkGrantMember = {
  id: string;
  name: string;
};

export type BulkGrantSection = {
  id: string;
  name: string;
};

export type BulkGrantCourse = {
  id: string;
  title: string;
  sectionId: string;
};

export type BulkGrantPlan = {
  id: string;
  title: string;
  sectionId: string;
  kind: "MEMBERSHIP" | "ADDON";
};

export function AdminBulkGrantPanel({
  members,
  sections,
  courses,
  plans,
}: {
  members: BulkGrantMember[];
  sections: BulkGrantSection[];
  courses: BulkGrantCourse[];
  plans: BulkGrantPlan[];
}) {
  const [sectionId, setSectionId] = useState(sections[0]?.id ?? "");
  const [targetType, setTargetType] = useState<"course" | "plan">("course");
  const [targetId, setTargetId] = useState("");
  const [memberQuery, setMemberQuery] = useState("");
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [state, formAction, pending] = useActionState<
    AdminBulkGrantState,
    FormData
  >(adminBulkFreeGrantAction, null);

  const sectionCourses = useMemo(
    () => courses.filter((course) => course.sectionId === sectionId),
    [courses, sectionId],
  );
  const sectionPlans = useMemo(
    () => plans.filter((plan) => plan.sectionId === sectionId),
    [plans, sectionId],
  );
  const offerOptions =
    targetType === "course" ? sectionCourses : sectionPlans;

  const visibleMembers = useMemo(() => {
    const q = memberQuery.trim().toLowerCase();
    if (!q) return members;
    return members.filter((member) =>
      member.name.toLowerCase().includes(q),
    );
  }, [members, memberQuery]);

  function toggleMember(id: string) {
    setSelectedIds((current) =>
      current.includes(id)
        ? current.filter((item) => item !== id)
        : [...current, id],
    );
  }

  function selectVisible() {
    setSelectedIds((current) => {
      const next = new Set(current);
      for (const member of visibleMembers) next.add(member.id);
      return [...next];
    });
  }

  function clearSelection() {
    setSelectedIds([]);
  }

  const effectiveTargetId =
    offerOptions.some((item) => item.id === targetId) ? targetId : "";

  return (
    <form
      action={formAction}
      className="mt-6 space-y-4 rounded-2xl border border-border bg-card p-5"
    >
      <div>
        <h2 className="text-lg font-medium text-primary">
          Kostenlos zuweisen
        </h2>
        <p className="mt-1 text-sm text-muted-foreground">
          Sektion wählen, Personen markieren und einen Kurs oder eine
          Mitgliedschaft zuweisen. Die Personen werden für den aktuellen
          Zeitraum ohne Zahlung eingetragen.
        </p>
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        <div className="grid gap-1.5">
          <Label htmlFor="bulk-section">Sektion</Label>
          <select
            id="bulk-section"
            className="h-10 rounded-lg border border-border bg-background px-3 text-sm"
            value={sectionId}
            onChange={(event) => {
              setSectionId(event.target.value);
              setTargetId("");
            }}
          >
            {sections.length === 0 ? (
              <option value="">Keine Sektion</option>
            ) : (
              sections.map((section) => (
                <option key={section.id} value={section.id}>
                  {section.name}
                </option>
              ))
            )}
          </select>
        </div>
        <div className="grid gap-1.5">
          <Label htmlFor="bulk-type">Art</Label>
          <select
            id="bulk-type"
            name="targetType"
            className="h-10 rounded-lg border border-border bg-background px-3 text-sm"
            value={targetType}
            onChange={(event) => {
              setTargetType(event.target.value as "course" | "plan");
              setTargetId("");
            }}
          >
            <option value="course">Kurs</option>
            <option value="plan">Mitgliedschaft</option>
          </select>
        </div>
        <div className="grid gap-1.5">
          <Label htmlFor="bulk-target">
            {targetType === "course" ? "Kurs" : "Mitgliedschaft"}
          </Label>
          <select
            id="bulk-target"
            name="targetId"
            required
            className="h-10 rounded-lg border border-border bg-background px-3 text-sm"
            value={effectiveTargetId}
            onChange={(event) => setTargetId(event.target.value)}
          >
            <option value="">Bitte wählen…</option>
            {offerOptions.map((item) => (
              <option key={item.id} value={item.id}>
                {"kind" in item && item.kind === "MEMBERSHIP"
                  ? `${item.title} (Vereinsmitgliedschaft)`
                  : "kind" in item && item.kind === "ADDON"
                    ? `${item.title} (Zusatz)`
                    : item.title}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div className="grid gap-2">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <Label htmlFor="bulk-member-search">Personen</Label>
          <div className="flex flex-wrap gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={selectVisible}
            >
              Sichtbare auswählen
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={clearSelection}
            >
              Auswahl leeren
            </Button>
          </div>
        </div>
        <Input
          id="bulk-member-search"
          type="search"
          value={memberQuery}
          onChange={(event) => setMemberQuery(event.target.value)}
          placeholder="Namen filtern…"
          autoComplete="off"
        />
        {selectedIds.map((id) => (
          <input key={id} type="hidden" name="memberIds" value={id} />
        ))}
        <div className="max-h-56 overflow-y-auto rounded-lg border border-border">
          {visibleMembers.length === 0 ? (
            <p className="p-3 text-sm text-muted-foreground">
              Keine Personen gefunden.
            </p>
          ) : (
            <ul className="divide-y divide-border">
              {visibleMembers.map((member) => {
                const checked = selectedIds.includes(member.id);
                return (
                  <li key={member.id}>
                    <label className="flex cursor-pointer items-center gap-3 px-3 py-2 text-sm hover:bg-muted/50">
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => toggleMember(member.id)}
                        className="size-4 accent-primary"
                      />
                      <span className="truncate">{member.name}</span>
                    </label>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
        <p className="text-xs text-muted-foreground">
          {selectedIds.length} ausgewählt
        </p>
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <Button type="submit" disabled={pending || selectedIds.length === 0}>
          {pending ? "Wird hinzugefügt…" : "Kostenlos hinzufügen"}
        </Button>
        {state && "error" in state ? (
          <p className="text-sm text-destructive">{state.error}</p>
        ) : null}
        {state && "ok" in state ? (
          <p className="text-sm text-primary">{state.message}</p>
        ) : null}
      </div>
    </form>
  );
}
