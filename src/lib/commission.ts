export type CommissionRule = {
  commissionType: string | null;
  commissionValue: number | null;
};

export function commissionFor(
  amount: number,
  barber: CommissionRule,
): number {
  if (!barber.commissionValue || barber.commissionValue <= 0) return 0;
  if (barber.commissionType === 'percent') {
    return Math.round((amount * barber.commissionValue) / 100);
  }
  if (barber.commissionType === 'flat') {
    return barber.commissionValue;
  }
  return 0;
}
