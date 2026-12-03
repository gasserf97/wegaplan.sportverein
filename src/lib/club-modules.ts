import { prisma } from "@/lib/prisma";
import { currentClubId } from "@/lib/tenant-context";

export type ClubModule = "fleet" | "tennis" | "volleyball";

export type ClubModules = Record<ClubModule, boolean>;

const DEFAULT_MODULES: ClubModules = {
  fleet: true,
  tennis: true,
  volleyball: true,
};

export function modulesFromFlags(
  flags: {
    fleetEnabled?: boolean | null;
    tennisEnabled?: boolean | null;
    volleyballEnabled?: boolean | null;
  } | null,
): ClubModules {
  return {
    fleet: flags?.fleetEnabled ?? true,
    tennis: flags?.tennisEnabled ?? true,
    volleyball: flags?.volleyballEnabled ?? true,
  };
}

export async function currentClubModules(): Promise<ClubModules> {
  const clubId = await currentClubId();
  if (!clubId) return DEFAULT_MODULES;
  const settings = await prisma.clubSettings.findUnique({
    where: { clubId },
    select: {
      fleetEnabled: true,
      tennisEnabled: true,
      volleyballEnabled: true,
    },
  });
  return modulesFromFlags(settings);
}

export async function clubModuleEnabled(module: ClubModule) {
  const modules = await currentClubModules();
  return modules[module];
}

export function clubModuleLabel(module: ClubModule) {
  if (module === "fleet") return "Fuhrpark";
  if (module === "tennis") return "Tennis";
  return "Volleyball";
}

export async function disabledClubModuleMessage(module: ClubModule) {
  if (await clubModuleEnabled(module)) return null;
  return `${clubModuleLabel(module)} ist für diesen Verein deaktiviert.`;
}
