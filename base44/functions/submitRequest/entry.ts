import { createClientFromRequest } from 'npm:@base44/sdk@0.8.52';

// Crear una solicitud (permiso, licencia, incapacidad...). Request ya no se puede
// crear desde el navegador (RLS solo admin): aquí el servidor fija quién la pide
// (correo, nombre y jefe directo del usuario conectado) y el estado "pendiente".

// Debe coincidir con src/lib/requestTypes.js y el enum de base44/entities/Request.jsonc.
const REQUEST_TYPES = new Set([
  'incapacidad', 'incapacidad_laboral', 'asistencia_medica', 'acompanamiento_medico',
  'licencia_maternidad', 'licencia_paternidad', 'licencia_luto', 'calamidad_domestica', 'licencia_no_remunerada',
  'vacaciones', 'dia_libre', 'dia_cumpleanos',
  'permiso_personal', 'votaciones', 'jurado_votacion', 'diligencia_judicial', 'estudio', 'matrimonio', 'tramite_personal',
  'horas_extra', 'falta_justificada', 'otro',
]);

const DATE_ONLY = /^(\d{4})-(\d{2})-(\d{2})$/;
function validDate(value: unknown) {
  if (value === undefined || value === null || value === '') return '';
  const m = DATE_ONLY.exec(String(value));
  if (!m) return null;
  const [y, mo, d] = [Number(m[1]), Number(m[2]), Number(m[3])];
  const date = new Date(Date.UTC(y, mo - 1, d));
  const ok = y >= 2000 && y <= 2100 && date.getUTCMonth() === mo - 1 && date.getUTCDate() === d;
  return ok ? String(value) : null;
}

const text = (v: unknown, max: number) => (typeof v === 'string' ? v.trim().slice(0, max) : '');
const json = (body: unknown, status = 200) => Response.json(body, { status });

export default async function (req: Request) {
  try {
    const base44 = createClientFromRequest(req);
    if (!(await base44.auth.isAuthenticated())) return json({ error: 'Debes iniciar sesión.' }, 401);
    const user = await base44.auth.me();
    const body = await req.json().catch(() => ({}));

    const request_type = body?.request_type;
    if (!REQUEST_TYPES.has(request_type)) return json({ error: 'Selecciona un tipo de solicitud válido.' }, 400);
    const subject = text(body.subject, 200);
    const description = text(body.description, 5000);
    if (!subject) return json({ error: 'Escribe el asunto.' }, 400);
    if (!description) return json({ error: 'Escribe la descripción.' }, 400);

    const start_date = validDate(body.start_date);
    const end_date = validDate(body.end_date);
    if (start_date === null || end_date === null) return json({ error: 'Las fechas no son válidas.' }, 400);
    if (end_date && !start_date) return json({ error: 'Indica la fecha de inicio.' }, 400);
    if (start_date && end_date && end_date < start_date) return json({ error: 'La fecha fin no puede ser anterior a la fecha inicio.' }, 400);

    const attachment_uri = text(body.attachment_uri, 1000);

    const created = await base44.asServiceRole.entities.Request.create({
      request_type,
      subject,
      description,
      ...(start_date ? { start_date, end_date: end_date || start_date } : {}),
      ...(attachment_uri ? { attachment_uri } : {}),
      employee_email: user.email,
      employee_name: user.full_name || user.email,
      ...(user.manager_email ? { manager_email: user.manager_email } : {}),
      status: 'pendiente',
    });
    return json({ request: created });
  } catch (error) {
    console.error('submitRequest:', (error as Error).message);
    return json({ error: 'No se pudo enviar la solicitud.' }, 500);
  }
}
