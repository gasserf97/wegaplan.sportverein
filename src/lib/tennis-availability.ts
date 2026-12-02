import { prisma } from "@/lib/prisma";

/** True, sobald mindestens ein Tennisplatz angelegt ist. */
export async function hasAnyTennisCourt() {
  const count = await prisma.court.count({ where: { sport: "TENNIS" } });
  return count > 0;
}
