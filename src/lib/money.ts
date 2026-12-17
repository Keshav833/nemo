// Money helpers: INR formatting (Indian digit grouping) and month math.
// Kept framework-free so any screen or data file can use them.

export type Frequency = 'weekly' | 'biweekly' | 'monthly' | 'annual' | 'irregular';

// Format a number as Indian Rupees: ₹1,23,456.78
// Indian grouping puts the last 3 digits, then groups of 2 before that.
export function formatINR(amount: number): string {
  const negative = amount < 0;
  const [intPart, decPart] = Math.abs(amount).toFixed(2).split('.');
  const last3 = intPart.slice(-3);
  const rest = intPart.slice(0, -3);
  // Insert a comma before every pair of digits (from the right)
  const groupedRest = rest.replace(/\B(?=(\d{2})+(?!\d))/g, ',');
  const grouped = rest ? `${groupedRest},${last3}` : last3;
  const decimals = decPart === '00' ? '' : `.${decPart}`;
  return `${negative ? '-' : ''}₹${grouped}${decimals}`;
}

// Normalise any income frequency to a rough "per month" figure.
// irregular income has no pattern, so we show the raw amount as the estimate.
export function monthlyFromFrequency(amount: number, frequency: Frequency): number {
  switch (frequency) {
    case 'weekly':
      return (amount * 52) / 12;
    case 'biweekly':
      return (amount * 26) / 12;
    case 'annual':
      return amount / 12;
    case 'monthly':
    case 'irregular':
    default:
      return amount;
  }
}

// "2026-12" -> { start: '2026-12-01', end: '2026-12-31' } (date strings for Postgres `date` columns)
export function monthRange(month: string): { start: string; end: string } {
  const [y, m] = month.split('-').map(Number);
  // Day 0 of next month = last day of this month
  const lastDay = new Date(y, m, 0).getDate();
  const mm = String(m).padStart(2, '0');
  return { start: `${y}-${mm}-01`, end: `${y}-${mm}-${String(lastDay).padStart(2, '0')}` };
}

// "2026-12" -> "December 2026"
export function monthLabel(month: string): string {
  const [y, m] = month.split('-').map(Number);
  return new Date(y, m - 1, 1).toLocaleDateString('en-IN', { month: 'long', year: 'numeric' });
}

// Shift a "YYYY-MM" month string by delta months (e.g. addMonths('2026-12', -1) -> '2026-11')
export function addMonths(month: string, delta: number): string {
  const [y, m] = month.split('-').map(Number);
  const d = new Date(y, m - 1 + delta, 1);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
}

export function currentMonth(): string {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
}

// Today's date as YYYY-MM-DD (local time, matching how `date` columns are stored)
export function todayISO(): string {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
}

// "2026-12-15" -> "Mon, 15 Dec" (or "Today" / "Yesterday" for recent dates)
export function formatDate(iso: string): string {
  const date = new Date(`${iso}T00:00:00`);
  const today = todayISO();
  const yesterday = (() => {
    const d = new Date();
    d.setDate(d.getDate() - 1);
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  })();
  if (iso === today) return 'Today';
  if (iso === yesterday) return 'Yesterday';
  return date.toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short' });
}

// Parse a user-typed amount like "1,200" or "1200.50" -> number, or null if invalid
export function parseAmount(text: string): number | null {
  const cleaned = text.replace(/,/g, '').trim();
  if (!cleaned) return null;
  const n = Number(cleaned);
  return Number.isFinite(n) ? n : null;
}
