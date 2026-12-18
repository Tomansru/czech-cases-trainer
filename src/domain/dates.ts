/**
 * Day arithmetic. A "dayIndex" is the number of days from 1970-01-01 of the user's LOCAL calendar date.
 * Functions take a Date (or a dayIndex) explicitly — the domain never reads the clock itself.
 */
const MS_DAY = 86_400_000;

export function dayIndexFromDate(d: Date): number {
  return Math.floor(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / MS_DAY);
}

/** "YYYY-MM-DD" for a dayIndex (the local calendar date it was built from). */
export function dayKey(dayIndex: number): string {
  return new Date(dayIndex * MS_DAY).toISOString().slice(0, 10);
}

export function dayIndexFromKey(key: string): number {
  const [y, m, d] = key.split('-').map(Number);
  return Math.floor(Date.UTC(y, m - 1, d) / MS_DAY);
}
