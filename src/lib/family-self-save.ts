export const FAMILY_SELF_SAVE_ABOS = "abos";
export const FAMILY_SELF_SAVE_FAMILY = "family";

/** Nach der ersten Stammdaten-Speicherung: Abos, sonst auf der Familien-Seite bleiben. */
export function familySelfSaveRedirectPath(afterSave: string) {
  return afterSave === FAMILY_SELF_SAVE_ABOS ? "/abos" : null;
}
