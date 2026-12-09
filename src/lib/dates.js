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
  date.setFullYear(Number(match[1]));
  // Rechaza fechas imposibles (2026-02-30) en lugar de pasarlas al mes siguiente.
  if (date.getMonth() !== Number(match[2]) - 1 || date.getDate() !== Number(match[3])) return null;
  return date;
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

const MONTHS = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];

// "2026-12" → "diciembre 2026".
export function monthLabel(monthKey) {
  const [y, m] = String(monthKey || '').split('-');
  return MONTHS[Number(m) - 1] ? `${MONTHS[Number(m) - 1]} ${y}` : String(monthKey || '');
}

// Meses ("AAAA-MM") que toca un rango de fechas sin hora. Sin fechas, el mes de `fallback` (fecha con hora).
export function monthsOfRange(start, end, fallback) {
  const from = parseDateOnly(start) || parseDateOnly(end);
  const to = parseDateOnly(end) || from;
  if (!from) {
    const d = parseTimestamp(fallback);
    return d ? [`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`] : [];
  }
  const keys = [];
  const cursor = new Date(from.getFullYear(), from.getMonth(), 1);
  const last = to < from ? from : to;
  while (cursor <= last && keys.length < 36) {
    keys.push(`${cursor.getFullYear()}-${String(cursor.getMonth() + 1).padStart(2, '0')}`);
    cursor.setMonth(cursor.getMonth() + 1);
  }
  return keys;
}

// Fecha y hora del servidor (created_date, updated_date...). Base44 guarda en UTC; si el
// texto llega sin zona ("2026-12-01T03:00:00.000000"), new Date() lo leería como hora
// local y en Colombia mostraría el día siguiente a partir de las 7 p. m.
export function parseTimestamp(value) {
  if (!value) return null;
  if (value instanceof Date) return value;
  let text = String(value).trim();
  if (/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2}(\.\d+)?)?$/.test(text)) {
    text = text.replace(/(\.\d{3})\d+$/, '$1') + 'Z';
  }
  const date = new Date(text);
  return Number.isNaN(date.getTime()) ? null : date;
}

// "7/12/2026" en hora local a partir de una fecha y hora del servidor.
export function formatTimestampDate(value, options) {
  const date = parseTimestamp(value);
  return date ? date.toLocaleDateString('es-CO', options) : '';
}
