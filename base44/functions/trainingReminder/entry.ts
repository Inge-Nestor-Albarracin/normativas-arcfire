import { createClientFromRequest } from 'npm:@base44/sdk@0.8.52';

// Recordatorio de capacitaciones pendientes, enviado por RRHH desde el panel.
// Calcula en el servidor qué capacitaciones le corresponden a la persona
// (activas, de su público y de sus empresas) y cuáles no ha completado, y le
// envía la lista. Registra el envío en Notification y en User.last_reminder_sent.
//
// Entrada: { user_email, dry_run? }. Con dry_run devuelve el correo sin enviarlo.
// Variable de entorno opcional APP_URL: dirección del portal para el botón del correo.

const COMPANY_LABELS: Record<string, string> = { arcfire: 'ARCFIRE', wetracking: 'WeTracking', tso: 'TSO' };
const ALL_COMPANIES = Object.keys(COMPANY_LABELS);

const lower = (v: unknown) => String(v ?? '').trim().toLowerCase();
const esc = (v: unknown) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c] as string));

function emailHtml({ companies, title, paragraphs, appUrl, buttonLabel }: {
  companies: string[]; title: string; paragraphs: string[]; appUrl: string; buttonLabel: string;
}) {
  const brand = (companies.length ? companies : ALL_COMPANIES).map((c) => COMPANY_LABELS[c] || c).join(' · ');
  const button = appUrl
    ? `<p style="margin:24px 0"><a href="${esc(appUrl)}" style="background:#dc2626;color:#ffffff;text-decoration:none;padding:12px 20px;border-radius:8px;font-weight:600;display:inline-block">${esc(buttonLabel)}</a></p>`
    : `<p style="margin:24px 0;color:#334155">Ingresa al portal de Gestión Humana para completarlas.</p>`;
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

// Mismas reglas de visibilidad que companyContent.
async function accessFor(db: any, person: any) {
  if (person.role === 'admin') return { all: true, companies: ALL_COMPANIES };
  const [record] = await db.entities.CompanyAccess.filter({ user_email: person.email }).catch(() => []);
  if (!record) return { all: false, companies: [] as string[] };
  const companies = record.access_level === 'administrativo'
    ? ALL_COMPANIES
    : (record.companies || []).filter((c: string) => ALL_COMPANIES.includes(c));
  return { all: false, companies };
}

const audienceOf = (department: unknown) => (department === 'gestion_humana' ? 'administrativo' : department);

function visibleTo(training: any, person: any, access: { all: boolean; companies: string[] }) {
  if (training.is_active === false) return false;
  if (access.all) return true;
  const audienceOk = !training.target_audience || training.target_audience === 'todos' || training.target_audience === audienceOf(person.department);
  const companyOk = (training.companies || []).some((c: string) => access.companies.includes(c));
  return audienceOk && companyOk;
}

function progressLabel(progress: any) {
  if (!progress || (!progress.video_progress && !progress.video_completed)) return 'sin iniciar';
  if (!progress.video_completed) return `video al ${Math.round(Number(progress.video_progress) || 0)}%`;
  if (!progress.form_submitted) return 'falta la encuesta';
  return 'en revisión';
}

export default async function (req: Request) {
  try {
    const base44 = createClientFromRequest(req);
    if (!(await base44.auth.isAuthenticated())) {
      return Response.json({ error: 'Debes iniciar sesión.' }, { status: 401 });
    }
    const caller = await base44.auth.me();
    if (caller?.role !== 'admin') {
      return Response.json({ error: 'Solo Recursos Humanos puede enviar recordatorios.' }, { status: 403 });
    }
    const { user_email, dry_run } = await req.json().catch(() => ({}));
    if (typeof user_email !== 'string' || !user_email.includes('@')) {
      return Response.json({ error: 'Persona no válida.' }, { status: 400 });
    }

    const db = base44.asServiceRole;
    const people = await db.entities.User.filter({ email: user_email });
    const person = people.find((p: any) => lower(p.email) === lower(user_email)) || people[0];
    if (!person) {
      return Response.json({ error: 'Persona no encontrada.' }, { status: 404 });
    }
    if (person.is_active === false) {
      return Response.json({ sent: 0, pending: 0, skipped: 'La persona está inactiva.' });
    }

    const access = await accessFor(db, person);
    const [trainings, progress, previous] = await Promise.all([
      db.entities.Training.filter({ is_active: true }, 'order', 1000),
      db.entities.UserProgress.filter({ user_email: person.email }, '-updated_date', 1000),
      db.entities.Notification.filter({ user_email: person.email, type: 'reminder' }, '-created_date', 1000).catch(() => []),
    ]);
    const progressByTraining = new Map<string, any>();
    for (const p of progress) {
      const current = progressByTraining.get(p.training_id);
      // Si hay registros duplicados, cuenta el más avanzado.
      if (!current || (p.fully_completed && !current.fully_completed)) progressByTraining.set(p.training_id, p);
    }
    const pending = trainings
      .filter((t: any) => visibleTo(t, person, access))
      .filter((t: any) => !progressByTraining.get(t.id)?.fully_completed)
      .sort((a: any, b: any) => Number(!!b.is_mandatory) - Number(!!a.is_mandatory));

    if (pending.length === 0) {
      return Response.json({ sent: 0, pending: 0, skipped: 'No tiene capacitaciones pendientes.' });
    }

    const reminderNumber = previous.length + 1;
    const items = pending.map((t: any) =>
      `<li style="margin-bottom:6px"><strong>${esc(t.title)}</strong>${t.is_mandatory ? ' <span style="color:#dc2626">(obligatoria)</span>' : ''}` +
      `${t.duration_minutes ? ` · ${esc(t.duration_minutes)} min` : ''}<br><span style="color:#64748b;font-size:13px">${esc(progressLabel(progressByTraining.get(t.id)))}</span></li>`);
    const paragraphs = [
      `Hola ${esc(person.full_name || person.email)},`,
      pending.length === 1
        ? 'Tienes <strong>1 capacitación pendiente</strong> en el portal de Gestión Humana:'
        : `Tienes <strong>${pending.length} capacitaciones pendientes</strong> en el portal de Gestión Humana:`,
      `<ul style="margin:0;padding-left:20px">${items.join('')}</ul>`,
      'Para completar cada una debes ver el video (mínimo 90%) y responder la encuesta.',
    ];
    if (reminderNumber > 1) {
      paragraphs.push(`<span style="color:#64748b">Este es el recordatorio número ${reminderNumber}. Si tienes alguna dificultad para completarlas, comunícate con Recursos Humanos.</span>`);
    }
    const message = {
      to: person.email,
      subject: pending.length === 1
        ? 'Recordatorio: tienes 1 capacitación pendiente'
        : `Recordatorio: tienes ${pending.length} capacitaciones pendientes`,
      body: emailHtml({
        companies: access.companies, title: 'Capacitaciones pendientes', paragraphs,
        appUrl: Deno.env.get('APP_URL') || '', buttonLabel: 'Ir a mis capacitaciones',
      }),
    };

    if (dry_run === true) {
      return Response.json({ dry_run: true, pending: pending.length, reminder_number: reminderNumber, email: message });
    }

    await db.integrations.Core.SendEmail({ ...message, from_name: 'Gestión Humana' });
    const now = new Date().toISOString();
    // El correo ya salió: un fallo al registrarlo no debe mostrarse como envío fallido.
    await Promise.all([
      db.entities.Notification.create({
        user_email: person.email,
        user_name: person.full_name,
        type: 'reminder',
        message: `Recordatorio de ${pending.length} capacitación(es) pendiente(s) enviado por ${caller.full_name || caller.email}`,
        sent: true,
        sent_date: now,
      }),
      db.entities.User.update(person.id, { last_reminder_sent: now }),
    ]).catch((e) => console.error('trainingReminder: no se pudo registrar el envío:', e.message));
    return Response.json({ sent: 1, pending: pending.length, reminder_number: reminderNumber });
  } catch (error) {
    console.error('trainingReminder:', (error as Error).message);
    return Response.json({ error: 'No se pudo enviar el recordatorio.' }, { status: 500 });
  }
}
