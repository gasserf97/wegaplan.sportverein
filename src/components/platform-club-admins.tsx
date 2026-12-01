"use client";

import { useActionState, useTransition } from "react";
import {
  deleteClubAdminAction,
  resendClubAdminInviteForUserAction,
  updateClubAdminAction,
  type PlatformState,
} from "@/app/actions/platform";

export type PlatformClubAdmin = {
  id: string;
  name: string;
  email: string;
  invitePending: boolean;
};

function AdminEditForm({
  clubId,
  admin,
}: {
  clubId: string;
  admin: PlatformClubAdmin;
}) {
  const action = updateClubAdminAction.bind(null, clubId, admin.id);
  const [state, formAction, pending] = useActionState(action, null as PlatformState);
  return (
    <form action={formAction} className="grid gap-3 sm:grid-cols-2">
      <label className="grid gap-1 text-sm">
        <span className="font-medium">Name</span>
        <input
          name="name"
          type="text"
          defaultValue={admin.name}
          className="h-9 rounded-md border border-border bg-background px-3"
          autoComplete="off"
          required
        />
      </label>
      <label className="grid gap-1 text-sm">
        <span className="font-medium">E-Mail</span>
        <input
          name="email"
          type="email"
          defaultValue={admin.email}
          className="h-9 rounded-md border border-border bg-background px-3"
          autoComplete="off"
          required
        />
      </label>
      <div className="flex flex-wrap items-center gap-2 sm:col-span-2">
        <button
          type="submit"
          disabled={pending}
          className="inline-flex h-9 items-center rounded-md bg-primary px-4 text-sm text-primary-foreground disabled:opacity-60"
        >
          {pending ? "Speichern…" : "Speichern"}
        </button>
        {state?.error ? (
          <p className="text-sm text-destructive">{state.error}</p>
        ) : null}
      </div>
    </form>
  );
}

function AdminActions({
  clubId,
  admin,
  canDelete,
}: {
  clubId: string;
  admin: PlatformClubAdmin;
  canDelete: boolean;
}) {
  const [pending, start] = useTransition();

  return (
    <div className="flex flex-wrap gap-2">
      {admin.invitePending ? (
        <button
          type="button"
          disabled={pending}
          className="inline-flex h-9 items-center rounded-md border border-border bg-background px-3 text-sm disabled:opacity-60"
          onClick={() => {
            start(async () => {
              await resendClubAdminInviteForUserAction({
                clubId,
                userId: admin.id,
              });
            });
          }}
        >
          Einladung erneut senden
        </button>
      ) : null}
      <button
        type="button"
        disabled={pending || !canDelete}
        title={
          canDelete
            ? "Haupt-Admin löschen"
            : "Der letzte Haupt-Admin kann nicht gelöscht werden."
        }
        className="inline-flex h-9 items-center rounded-md border border-destructive/40 px-3 text-sm text-destructive disabled:opacity-60"
        onClick={() => {
          if (
            !canDelete ||
            !window.confirm(
              `Haupt-Admin ${admin.email} wirklich löschen? Das Konto wird entfernt.`,
            )
          ) {
            return;
          }
          start(async () => {
            await deleteClubAdminAction({ clubId, userId: admin.id });
          });
        }}
      >
        Löschen
      </button>
    </div>
  );
}

export function PlatformClubAdmins({
  clubId,
  admins,
}: {
  clubId: string;
  admins: PlatformClubAdmin[];
}) {
  const canDelete = admins.length > 1;

  if (admins.length === 0) {
    return (
      <p className="mt-4 text-sm text-muted-foreground">
        Noch kein Haupt-Admin in diesem Verein.
      </p>
    );
  }

  return (
    <ul className="mt-4 grid gap-4">
      {admins.map((admin) => (
        <li
          key={admin.id}
          className="rounded-lg border border-border bg-background p-4"
        >
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <p className="text-sm font-medium">{admin.email}</p>
              <p className="text-xs text-muted-foreground">
                {admin.invitePending
                  ? "Registrierung noch nicht abgeschlossen"
                  : "Registrierung abgeschlossen"}
              </p>
            </div>
            <AdminActions clubId={clubId} admin={admin} canDelete={canDelete} />
          </div>
          <div className="mt-4 border-t border-border pt-4">
            <AdminEditForm clubId={clubId} admin={admin} />
          </div>
        </li>
      ))}
    </ul>
  );
}
