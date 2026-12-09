import { createClientFromRequest } from 'npm:@base44/sdk@0.8.52';

// Respuesta de RRHH a una solicitud y aviso por correo a la persona.
// Con { request_id, status, notes } guarda la respuesta (solo si la solicitud sigue
// pendiente, así un segundo clic no cambia la decisión ni manda un correo contrario)
// y luego avisa. Con { request_id } solo reenvía el aviso del estado actual.
// Solo lo puede pedir un admin, y solo para el estado que la solicitud tiene
// guardado; `notified_status` evita repetir el mismo aviso.
//
// Variable de entorno opcional APP_URL: dirección del portal para el botón del correo.

const COMPANY_LABELS: Record<string, string> = { arcfire: 'ARCFIRE', wetracking: 'WeTracking', tso: 'TSO' };
const ALL_COMPANIES = Object.keys(COMPANY_LABELS);
// Copia de src/lib/requestTypes.js (las funciones no importan código del frontend).
const REQUEST_TYPES: Record<string, string> = {
  incapacidad: "Incapacidad médica",
  incapacidad_laboral: "Incapacidad por accidente de trabajo",
  asistencia_medica: "Cita médica u odontológica",
  acompanamiento_medico: "Acompañamiento médico a un familiar",
  licencia_maternidad: "Licencia de maternidad",
  licencia_paternidad: "Licencia de paternidad",
  licencia_luto: "Licencia por luto",
  calamidad_domestica: "Calamidad doméstica",
  licencia_no_remunerada: "Licencia no remunerada",
  vacaciones: "Vacaciones",
  dia_libre: "Día libre / compensatorio",
  dia_cumpleanos: "Día de cumpleaños",
  permiso_personal: "Permiso personal",
  votaciones: "Votaciones (descanso compensatorio)",
  jurado_votacion: "Jurado de votación",
  diligencia_judicial: "Citación judicial o legal",
  estudio: "Estudio o examen académico",
  matrimonio: "Matrimonio",
  tramite_personal: "Trámite personal (banco, notaría, documentos)",
  horas_extra: "Horas extra",
  falta_justificada: "Falta justificada",
  otro: "Otro",
};

const esc = (v: unknown) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c] as string));
const nl2br = (v: unknown) => esc(v).replace(/\r?\n/g, '<br>');

function emailHtml({ companies, title, paragraphs, appUrl, buttonLabel }: {
  companies: string[]; title: string; paragraphs: string[]; appUrl: string; buttonLabel: string;
}) {
  const brand = (companies.length ? companies : ALL_COMPANIES).map((c) => COMPANY_LABELS[c] || c).join(' · ');
  const button = appUrl
    ? `<p style="margin:24px 0"><a href="${esc(appUrl)}" style="background:#dc2626;color:#ffffff;text-decoration:none;padding:12px 20px;border-radius:8px;font-weight:600;display:inline-block">${esc(buttonLabel)}</a></p>`
    : `<p style="margin:24px 0;color:#334155">Ingresa al portal de Gestión Humana para ver el detalle.</p>`;
  return `<div style="font-family:Arial,Helvetica,sans-serif;background:#f1f5f9;padding:24px">
<div style="max-width:560px;margin:0 auto;background:#ffffff;border-radius:12px;overflow:hidden;border:1px solid #e2e8f0">
<div style="background:#0f172a;color:#ffffff;padding:16px 24px;font-size:13px;letter-spacing:1px">${esc(brand)} · GESTIÓN HUMANA</div>
<div style="padding:24px;color:#0f172a;font-size:15px;line-height:1.5">
<h2 style="margin:0 0 16px;font-size:20px">${esc(title)}</h2>
${paragraphs.map((p) => `<p style="margin:0 0 12px">${p}</p>`).join('\n')}
${button}
<p style="margin:0;color:#64748b;font-size:12px">Mensaje automático del portal de Gestión Humana. No respondas a este correo.</p>
</div></div></div>`;
}

async function companiesFor(db: any, email: string) {
  const records = await db.entities.CompanyAccess.filter({ user_email: email }).catch(() => []);
  const access = records[0];
  if (!access) return [];
  if (access.access_level === 'administrativo') return ALL_COMPANIES;
  return Array.isArray(access.companies) ? access.companies.filter((c: string) => ALL_COMPANIES.includes(c)) : [];
}

const dateLabel = (v: unknown) => {
  const s = String(v ?? '').slice(0, 10);
  const [y, m, d] = s.split('-');
  return y && m && d ? `${d}/${m}/${y}` : '';
};

export default async function (req: Request) {
  try {
    const base44 = createClientFromRequest(req);
    if (!(await base44.auth.isAuthenticated())) {
      return Response.json({ error: 'Debes iniciar sesión.' }, { status: 401 });
    }
    const user = await base44.auth.me();
    if (user?.role !== 'admin') {
      return Response.json({ error: 'Solo Recursos Humanos puede enviar este aviso.' }, { status: 403 });
    }
    const { request_id, status, notes } = await req.json().catch(() => ({}));
    if (typeof request_id !== 'string' || !request_id) {
      return Response.json({ error: 'Solicitud no válida.' }, { status: 400 });
    }

    const db = base44.asServiceRole;
    let [request] = await db.entities.Request.filter({ id: request_id });
    if (!request) {
      return Response.json({ error: 'Solicitud no encontrada.' }, { status: 404 });
    }
    if (status !== undefined) {
      if (status !== 'aprobada' && status !== 'rechazada') {
        return Response.json({ error: 'Respuesta no válida.' }, { status: 400 });
      }
      if (request.status !== 'pendiente') {
        return Response.json({ error: `Esta solicitud ya fue ${request.status}.`, status: request.status }, { status: 409 });
      }
      request = await db.entities.Request.update(request.id, {
        status,
        response_notes: typeof notes === 'string' ? notes.slice(0, 5000) : '',
        response_date: new Date().toISOString(),
      });
    }
    if (request.status !== 'aprobada' && request.status !== 'rechazada') {
      return Response.json({ sent: 0, skipped: 'La solicitud sigue pendiente.' });
    }
    if (request.notified_status === request.status) {
      return Response.json({ saved: status !== undefined, sent: 0, skipped: 'Este aviso ya se había enviado.', status: request.status });
    }
    if (!request.employee_email) {
      return Response.json({ saved: status !== undefined, sent: 0, skipped: 'La solicitud no tiene correo de la persona.', status: request.status });
    }

    const approved = request.status === 'aprobada';
    const from = dateLabel(request.start_date);
    const to = dateLabel(request.end_date);
    const dates = from && to && from !== to ? `${from} al ${to}` : from || to;
    const paragraphs = [
      `Hola ${esc(request.employee_name || request.employee_email)},`,
      `Recursos Humanos <strong>${approved ? 'aprobó' : 'rechazó'}</strong> tu solicitud.`,
      [
        `<strong>Tipo:</strong> ${esc(REQUEST_TYPES[request.request_type] || request.request_type || '—')}`,
        `<strong>Asunto:</strong> ${esc(request.subject || '—')}`,
        dates ? `<strong>Fechas:</strong> ${esc(dates)}` : '',
      ].filter(Boolean).join('<br>'),
    ];
    if (request.response_notes) {
      paragraphs.push(`<strong>Comentario de RRHH:</strong><br>${nl2br(request.response_notes)}`);
    }

    const appUrl = Deno.env.get('APP_URL') || '';
    const send = async () => db.integrations.Core.SendEmail({
      to: request.employee_email,
      subject: `Tu solicitud fue ${approved ? 'aprobada' : 'rechazada'} - ${String(request.subject || REQUEST_TYPES[request.request_type] || 'Solicitud').replace(/[\r\n]+/g, ' ').slice(0, 150)}`,
      body: emailHtml({
        companies: await companiesFor(db, request.employee_email),
        title: approved ? 'Solicitud aprobada' : 'Solicitud rechazada',
        paragraphs, appUrl, buttonLabel: 'Ver mis solicitudes',
      }),
      from_name: 'Gestión Humana',
    });
    try {
      await send();
    } catch (e) {
      // Si la respuesta ya se guardó, no se informa como error: solo falló el correo.
      if (status !== undefined) {
        console.error('requestNotify: respuesta guardada, correo no enviado:', (e as Error).message);
        return Response.json({ saved: true, sent: 0, email_failed: true, status: request.status });
      }
      throw e;
    }
    await db.entities.Request.update(request.id, { notified_status: request.status })
      .catch((e: Error) => console.error('requestNotify: no se pudo registrar el envío:', e.message));
    return Response.json({ saved: status !== undefined, sent: 1, status: request.status });
  } catch (error) {
    console.error('requestNotify:', (error as Error).message);
    return Response.json({ error: 'No se pudo enviar el aviso.' }, { status: 500 });
  }
}
