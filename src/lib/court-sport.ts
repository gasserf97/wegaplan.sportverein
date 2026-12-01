import type { CourtSport } from "@/generated/prisma/client";
import type { Locale } from "@/lib/i18n/types";
import { prisma } from "@/lib/prisma";

export function isCourtSport(value: string | null | undefined): value is CourtSport {
  return value === "TENNIS" || value === "VOLLEYBALL";
}

export function courtPaths(sport: CourtSport) {
  if (sport === "VOLLEYBALL") {
    return {
      public: "/volleyballplatz",
      mine: "/volleyballplatz/meine",
      admin: "/admin/volleyballplaetze",
    };
  }
  return {
    public: "/tennisplatz",
    mine: "/tennisplatz/meine",
    admin: "/admin/tennisplaetze",
  };
}

export function sectionNameMatchesSport(name: string, sport: CourtSport) {
  const normalized = name.trim().toLowerCase();
  if (sport === "TENNIS") return normalized === "tennis";
  return (
    normalized === "volleyball" ||
    normalized === "volley" ||
    normalized === "pallavolo"
  );
}

export function courtPlaceCopy(sport: CourtSport, locale: Locale = "de") {
  if (sport === "VOLLEYBALL") {
    if (locale === "it") {
      return {
        place: "campo da pallavolo",
        placeTitle: "Campo da pallavolo",
        section: "Pallavolo",
        clubLine: "PALLAVOLO ASC LAJEN",
        seasonCard: "tessera stagionale di pallavolo",
        adminDurationHint:
          "Come admin o admin della sezione pallavolo potete prenotare più di 2 ore.",
      };
    }
    return {
      place: "Volleyballplatz",
      placeTitle: "Volleyballplatz",
      section: "Volleyball",
      clubLine: "VOLLEYBALL ASC LAJEN",
      seasonCard: "Volleyball-Saisonkarte",
      adminDurationHint:
        "Als Admin oder Volleyball-Sektions-Admin können Sie länger als 2 Stunden buchen.",
    };
  }

  if (locale === "it") {
    return {
      place: "campo da tennis",
      placeTitle: "Campo da tennis",
      section: "Tennis",
      clubLine: "TENNIS CLUB ASC LAJEN",
      seasonCard: "tessera stagionale di tennis",
      adminDurationHint:
        "Come admin o admin della sezione tennis potete prenotare più di 2 ore.",
    };
  }
  return {
    place: "Tennisplatz",
    placeTitle: "Tennisplatz",
    section: "Tennis",
    clubLine: "TENNIS CLUB ASC LAJEN",
    seasonCard: "Tennis-Saisonkarte",
    adminDurationHint:
      "Als Admin oder Tennis-Sektions-Admin können Sie länger als 2 Stunden buchen.",
  };
}

export async function loadCourtNavFlags() {
  const rows = await prisma.court.groupBy({
    by: ["sport"],
    _count: { _all: true },
  });
  const count = (sport: CourtSport) =>
    rows.find((row) => row.sport === sport)?._count._all ?? 0;
  return {
    showTennis: count("TENNIS") > 0,
    showVolleyball: count("VOLLEYBALL") > 0,
  };
}
