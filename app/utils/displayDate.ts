/** "2026-12-01" → "01.12.2026" (day first, as in the UAE). */
export function displayDate(iso: string) {
  return iso.split("-").reverse().join(".");
}
