/**
 * Consistent local calendar date utilities (never shifts by UTC).
 */

export function getLocalDateString(date: Date = new Date()): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function parseLocalDate(dateStr: string): Date {
  const [y, m, d] = dateStr.split('-').map(Number);
  return new Date(y, (m || 1) - 1, d || 1);
}

export function isValidDateString(dateStr: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) return false;
  const parsed = parseLocalDate(dateStr);
  return getLocalDateString(parsed) === dateStr;
}

export function addDays(dateStr: string, days: number): string {
  const date = parseLocalDate(dateStr);
  date.setDate(date.getDate() + days);
  return getLocalDateString(date);
}

export function formatDisplayDate(dateStr: string, options?: Intl.DateTimeFormatOptions): string {
  if (!isValidDateString(dateStr)) return dateStr;
  const date = parseLocalDate(dateStr);
  return date.toLocaleDateString(
    'en-IN',
    options ?? { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' }
  );
}

export function formatShortDate(dateStr: string): string {
  if (!isValidDateString(dateStr)) return dateStr;
  const date = parseLocalDate(dateStr);
  return date.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
}

export function formatWeekdayDate(dateStr: string): { weekday: string; day: string } {
  const date = parseLocalDate(dateStr);
  return {
    weekday: date.toLocaleDateString('en-IN', { weekday: 'short' }).slice(0, 1).toUpperCase(),
    day: String(date.getDate()),
  };
}

export function formatTime(epochMs?: number): string {
  if (!epochMs) return '';
  return new Date(epochMs).toLocaleTimeString('en-IN', {
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function formatINR(amount: number): string {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: amount % 1 === 0 ? 0 : 2,
  }).format(amount);
}

export function formatNumber(n: number): string {
  return new Intl.NumberFormat('en-IN').format(Math.round(n));
}
