/**
 * Formats a timestamp as a short relative time in Spanish.
 *
 * @param iso - ISO 8601 date string.
 * @returns Minutes, hours or "Ayer" for recent dates, or the local date for anything older than two days.
 */
export function timeAgo(iso: string): string {
  const minutes = Math.round((Date.now() - new Date(iso).getTime()) / 60000);
  if (minutes < 60) return `Hace ${Math.max(1, minutes)} min`;
  if (minutes < 60 * 24) return `Hace ${Math.round(minutes / 60)} h`;
  if (minutes < 60 * 48) return 'Ayer';
  return new Date(iso).toLocaleDateString('es-AR');
}

/**
 * Formats a timestamp as a lowercase relative time, to follow a name in a sentence.
 *
 * @param iso - ISO 8601 date string.
 * @returns Minutes, hours, "ayer" or days for the last month, or the local date for anything older.
 */
export function timeSince(iso: string): string {
  const minutes = Math.round((Date.now() - new Date(iso).getTime()) / 60000);
  if (minutes < 60) return `hace ${Math.max(1, minutes)} min`;
  if (minutes < 60 * 24) return `hace ${Math.floor(minutes / 60)} h`;
  const days = Math.floor(minutes / (60 * 24));
  if (days === 1) return 'ayer';
  if (days <= 30) return `hace ${days} días`;
  return new Date(iso).toLocaleDateString('es-AR');
}
