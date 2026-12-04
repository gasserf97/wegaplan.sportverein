"use client";

import { useState } from "react";
import { CreateMemberForm } from "@/components/create-member-form";
import { MemberImportForm } from "@/components/member-import-form";

function EntryToggle({
  label,
  open,
  controls,
  className,
  onClick,
}: {
  label: string;
  open: boolean;
  controls: string;
  className: string;
  onClick: () => void;
}) {
  return (
    <h2 className={`text-base ${className}`}>
      <button
        type="button"
        aria-expanded={open}
        aria-controls={controls}
        onClick={onClick}
        className={`flex w-full items-center justify-between gap-2 rounded-2xl border border-border px-4 py-3 text-left text-sm font-medium sm:text-base ${
          open ? "bg-muted" : "bg-card"
        }`}
      >
        <span className="min-w-0">{label}</span>
        <span
          aria-hidden
          className={`shrink-0 text-muted-foreground transition-transform ${open ? "rotate-180" : ""}`}
        >
          ▾
        </span>
      </button>
    </h2>
  );
}

export function MemberEntryPanels({
  accountAddress,
}: {
  accountAddress: {
    street: string;
    postalCode: string;
    city: string;
  } | null;
}) {
  const [createOpen, setCreateOpen] = useState(false);
  const [importOpen, setImportOpen] = useState(false);

  return (
    <div className="mt-6 grid grid-cols-2 items-start gap-3">
      <EntryToggle
        className="col-start-1 row-start-1"
        label="Mitglied anlegen"
        open={createOpen}
        controls="create-member-panel"
        onClick={() => setCreateOpen((value) => !value)}
      />
      <EntryToggle
        className="col-start-2 row-start-1"
        label="Excel importieren"
        open={importOpen}
        controls="import-member-panel"
        onClick={() => setImportOpen((value) => !value)}
      />
      {createOpen ? (
        <div
          id="create-member-panel"
          className="col-span-2 row-start-2 rounded-2xl border border-border bg-card p-5"
        >
          <CreateMemberForm accountAddress={accountAddress} />
        </div>
      ) : null}
      {importOpen ? (
        <div
          id="import-member-panel"
          className={`col-span-2 rounded-2xl border border-border bg-card p-5 ${
            createOpen ? "row-start-3" : "row-start-2"
          }`}
        >
          <MemberImportForm />
        </div>
      ) : null}
    </div>
  );
}
