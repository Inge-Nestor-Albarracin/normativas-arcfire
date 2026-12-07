// Fechas sin hora (campos "format": "date", p. ej. "2026-12-24").
// new Date('2026-12-24') las interpreta como medianoche UTC; en Colombia (UTC-5)
// eso es el día anterior a las 7 p. m., y la fecha se muestra un día antes.
// Estas funciones las tratan como día calendario local.

const DATE_ONLY = /^(\d{4})-(\d{2})-(\d{2})/;

// "2026-12-24" → Date local del 24/12/2026 a las 00:00. null si no es una fecha válida.
export function parseDateOnly(value) {
  const match = DATE_ONLY.exec(String(value || ''));
  if (!match) return null;
  const date = new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
  return Number.isNaN(date.getTime()) ? null : date;
}

// "2026-12-24" → "24/12/2026" (sin pasar por zonas horarias).
export function formatDateOnly(value) {
  const match = DATE_ONLY.exec(String(value || ''));
  return match ? `${match[3]}/${match[2]}/${match[1]}` : '';
}

// Rango "24/12/2026" o "24/12/2026 - 26/12/2026".
export function formatDateRange(start, end) {
  const from = formatDateOnly(start);
  const to = formatDateOnly(end);
  if (from && to && from !== to) return `${from} - ${to}`;
  return from || to;
}

// Días calendario del rango, contando el primero y el último (24 al 24 = 1 día).
export function daysInRange(start, end) {
  const from = parseDateOnly(start);
  const to = parseDateOnly(end || start);
  if (!from || !to || to < from) return 0;
  return Math.round((to - from) / 86400000) + 1;
}
