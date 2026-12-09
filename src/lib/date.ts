/**
 * Normalize a date value (ISO timestamp, PostgreSQL DATE string, or Date)
 * to the 'yyyy-MM-dd' format required by HTML <input type="date">.
 */
export function toDateInputValue(value: unknown, fallback = ''): string {
  if (value instanceof Date) {
    return Number.isNaN(value.getTime()) ? fallback : value.toISOString().slice(0, 10);
  }
  const str = String(value ?? '').trim();
  if (!str) return fallback;
  const match = /^(\d{4}-\d{2}-\d{2})/.exec(str);
  return match ? match[1] : fallback;
}

/**
 * Normalize a timestamp value to the 'yyyy-MM-ddTHH:mm' format required by <input type="datetime-local">.
 */
export function toDateTimeLocalValue(value: unknown, fallback = ''): string {
  if (value instanceof Date) {
    return Number.isNaN(value.getTime()) ? fallback : value.toISOString().slice(0, 16);
  }
  const str = String(value ?? '').trim();
  if (!str) return fallback;
  const normalized = str.includes(' ') && !str.includes('T') ? str.replace(' ', 'T') : str;
  const match = /^(\d{4}-\d{2}-\d{2}T\d{2}:\d{2})/.exec(normalized);
  return match ? match[1] : fallback;
}

/**
 * Safely extract a displayable string from any timestamp/date field returned by the API.
 */
export function toTimestampString(value: unknown): string {
  if (value instanceof Date) {
    return Number.isNaN(value.getTime()) ? '' : value.toISOString();
  }
  return String(value ?? '');
}
