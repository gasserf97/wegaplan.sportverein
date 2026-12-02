/** Der Haken gilt nur für die Periode, in der er gesetzt wurde. */
export function isSubscriptionCheckedOff(item: {
  checkedOffAt: Date | null;
  checkedOffPeriodEnd: Date | null;
  periodEnd: Date | null;
}) {
  if (!item.checkedOffAt) return false;
  const marked = item.checkedOffPeriodEnd?.getTime() ?? null;
  const period = item.periodEnd?.getTime() ?? null;
  return marked === period;
}
