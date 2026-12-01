import { createClientFromRequest } from 'npm:@base44/sdk@0.8.52';

// Avisos por correo del ciclo de evaluación de desempeño.
// El navegador solo indica qué evaluación cambió; aquí se comprueba que quien
// llama tenga relación con ella y que el estado realmente sea el que se avisa,
// y se registra en `notifications_sent` para no repetir el mismo aviso.
//
//   subida        (lo llama un admin)              → persona evaluada
//   autoevaluada  (persona evaluada o admin)       → jefe directo + RRHH
//   verificada    (jefe directo o admin)           → persona evaluada + RRHH
//   reasignada    (admin, al cambiar el jefe)      → nuevo jefe, si la evaluación lo espera
//
// Variable de entorno opcional APP_URL: dirección del portal para el botón del correo.

const COMPANY_LABELS: Record<string, string> = { arcfire: 'ARCFIRE', wetracking: 'WeTracking', tso: 'TSO' };
const ALL_COMPANIES = Object.keys(COMPANY_LABELS);
const MONTHS = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];

const lower = (v: unknown) => String(v ?? '').trim().toLowerCase();
const esc = (v: unknown) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c] as string));
const monthLabel = (m: string) => {
  const [y, mo] = String(m || '').split('-');
  const name = MONTHS[Number(mo) - 1];
  return name ? `${name} ${y}` : String(m || '');
};
const pct = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) ? `${Math.round(v)}%` : 'sin puntaje');

function emailHtml({ companies, title, paragraphs, appUrl, buttonLabel }: {
  companies: string[]; title: string; paragraphs: string[]; appUrl: string; buttonLabel: string;
}) {
  const brand = (companies.length ? companies : ALL_COMPANIES).map((c) => COMPANY_LABELS[c] || c).join(' · ');
  const button = appUrl
    ? `<p style="margin:24px 0"><a href="${esc(appUrl)}" style="background:#dc2626;color:#ffffff;text-decoration:none;padding:12px 20px;border-radius:8px;font-weight:600;display:inline-block">${esc(buttonLabel)}</a></p>`
    : `<p style="margin:24px 0;color:#334155">Ingresa al portal de Gestión Humana para continuar.</p>`;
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

async function adminEmails(db: any) {
  const admins = await db.entities.User.filter({ role: 'admin' });
  return [...new Set(admins.filter((a: any) => a.email && a.is_active !== false).map((a: any) => lower(a.email)))] as string[];
}

type Message = { to: string; subject: string; body: string };

async function buildMessages(db: any, kind: string, ev: any, appUrl: string): Promise<Message[]> {
  const month = monthLabel(ev.month);
  const employeeName = esc(ev.employee_name || ev.employee_email);
  const managerName = esc(ev.manager_name || ev.manager_email || '');
  const employeeCompanies = await companiesFor(db, ev.employee_email);
  const messages: Message[] = [];

  const toEmployee = (subject: string, title: string, paragraphs: string[]) => messages.push({
    to: ev.employee_email, subject,
    body: emailHtml({ companies: employeeCompanies, title, paragraphs, appUrl, buttonLabel: 'Ver mi evaluación' }),
  });
  const toManager = (subject: string, title: string, paragraphs: string[]) => {
    if (!ev.manager_email) return;
    messages.push({
      to: ev.manager_email, subject,
      body: emailHtml({ companies: employeeCompanies, title, paragraphs, appUrl, buttonLabel: 'Evaluar ahora' }),
    });
  };
  const toAdmins = async (subject: string, title: string, paragraphs: string[]) => {
    for (const to of await adminEmails(db)) {
      messages.push({ to, subject, body: emailHtml({ companies: ALL_COMPANIES, title, paragraphs, appUrl, buttonLabel: 'Ver evaluaciones' }) });
    }
  };

  if (kind === 'subida') {
    toEmployee(`Nueva evaluación de desempeño - ${month}`, 'Tienes una evaluación pendiente', [
      `Hola ${employeeName},`,
      `Ya está disponible tu evaluación de desempeño de <strong>${esc(month)}</strong>.`,
      'El primer paso es tu autoevaluación. Cuando la envíes, tu jefe directo completará su parte.',
    ]);
  } else if (kind === 'autoevaluada') {
    toManager(`Autoevaluación lista para revisar - ${ev.employee_name || ev.employee_email} - ${month}`, 'Tienes una evaluación por completar', [
      `Hola ${managerName},`,
      `${employeeName} completó su autoevaluación de <strong>${esc(month)}</strong> con un puntaje de ${pct(ev.self_score_pct)}.`,
      'Ahora falta tu evaluación como jefe directo.',
    ]);
    await toAdmins(`Autoevaluación completada - ${ev.employee_name || ev.employee_email} - ${month}`, 'Autoevaluación completada', [
      `${employeeName} completó su autoevaluación de <strong>${esc(month)}</strong> (${pct(ev.self_score_pct)}).`,
      ev.manager_email
        ? `Ahora espera la evaluación de su jefe directo, ${managerName}.`
        : '<strong>Esta evaluación no tiene jefe directo asignado.</strong> Asigna uno en Evaluaciones para que pueda completarse.',
    ]);
  } else if (kind === 'verificada') {
    toEmployee(`Tu evaluación de ${month} fue completada`, 'Tu evaluación está completa', [
      `Hola ${employeeName},`,
      `Tu jefe directo completó tu evaluación de desempeño de <strong>${esc(month)}</strong>.`,
      `Resultado final: <strong>${pct(ev.manager_score_pct)}</strong>.`,
    ]);
    await toAdmins(`Evaluación completada - ${ev.employee_name || ev.employee_email} - ${month}`, 'Evaluación completada', [
      `${managerName || 'El jefe directo'} completó la evaluación de ${employeeName} de <strong>${esc(month)}</strong>.`,
      `Autoevaluación: ${pct(ev.self_score_pct)} · Evaluación del jefe: <strong>${pct(ev.manager_score_pct)}</strong>.`,
    ]);
  } else if (kind === 'reasignada') {
    toManager(`Se te asignó una evaluación - ${ev.employee_name || ev.employee_email} - ${month}`, 'Tienes una evaluación por completar', [
      `Hola ${managerName},`,
      `Recursos Humanos te asignó como jefe directo en la evaluación de ${employeeName} de <strong>${esc(month)}</strong>.`,
      `La autoevaluación ya está lista (${pct(ev.self_score_pct)}); falta tu evaluación.`,
    ]);
  }

  // Un mismo correo no recibe dos veces el mismo aviso (por ejemplo, un admin que también es el jefe).
  const seen = new Set<string>();
  return messages.filter((m) => {
    const key = `${lower(m.to)}|${m.subject}`;
    if (!m.to || seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

export default async function (req: Request) {
  try {
    const base44 = createClientFromRequest(req);
    if (!(await base44.auth.isAuthenticated())) {
      return Response.json({ error: 'Debes iniciar sesión.' }, { status: 401 });
    }
    const user = await base44.auth.me();
    const { evaluation_id, event } = await req.json().catch(() => ({}));
    if (typeof evaluation_id !== 'string' || !evaluation_id) {
      return Response.json({ error: 'Evaluación no válida.' }, { status: 400 });
    }

    const db = base44.asServiceRole;
    const [evaluation] = await db.entities.Evaluation.filter({ id: evaluation_id });
    const me = lower(user.email);
    const isAdmin = user.role === 'admin';
    const isEmployee = !!evaluation && lower(evaluation.employee_email) === me;
    const isManager = !!evaluation && lower(evaluation.manager_email) === me;
    if (!evaluation || (!isAdmin && !isEmployee && !isManager)) {
      return Response.json({ error: 'Evaluación no encontrada.' }, { status: 404 });
    }

    const kind = event === 'reasignada' ? 'reasignada' : evaluation.status;
    const allowed: Record<string, boolean> = {
      subida: isAdmin,
      autoevaluada: isAdmin || isEmployee,
      verificada: isAdmin || isManager,
      reasignada: isAdmin,
    };
    if (!allowed[kind]) {
      return Response.json({ error: 'No puedes enviar este aviso.' }, { status: 403 });
    }

    const already: string[] = Array.isArray(evaluation.notifications_sent) ? evaluation.notifications_sent : [];
    if (kind !== 'reasignada' && already.includes(kind)) {
      return Response.json({ sent: 0, skipped: 'Este aviso ya se había enviado.' });
    }
    if (kind === 'reasignada' && evaluation.status !== 'autoevaluada') {
      return Response.json({ sent: 0, skipped: 'La evaluación no está esperando al jefe directo.' });
    }

    const appUrl = Deno.env.get('APP_URL') || '';
    const messages = await buildMessages(db, kind, evaluation, appUrl);
    let sent = 0;
    const failed: string[] = [];
    for (const m of messages) {
      try {
        await db.integrations.Core.SendEmail({ to: m.to, subject: m.subject, body: m.body, from_name: 'Gestión Humana' });
        sent++;
      } catch (e) {
        console.error(`evaluationNotify: no se pudo enviar a ${m.to}:`, (e as Error).message);
        failed.push(m.to);
      }
    }

    if (kind !== 'reasignada' && sent > 0) {
      await db.entities.Evaluation.update(evaluation.id, { notifications_sent: [...already, kind] });
    }
    return Response.json({ sent, failed: failed.length });
  } catch (error) {
    console.error('evaluationNotify:', (error as Error).message);
    return Response.json({ error: 'No se pudo enviar el aviso.' }, { status: 500 });
  }
}
