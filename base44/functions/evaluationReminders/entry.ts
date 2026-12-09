import { createClientFromRequest } from 'npm:@base44/sdk@0.8.52';

// Recordatorios diarios de evaluaciones (workflow "Recordatorios de Evaluaciones", 8:00 Bogotá).
//
// 1. Persona con autoevaluación pendiente, o jefe con evaluación pendiente, desde hace
//    REMINDER_AFTER_DAYS días o más: un correo por destinatario con todas sus pendientes.
//    Como máximo un recordatorio cada REMINDER_EVERY_DAYS días por evaluación.
// 2. Día de evaluación de cada persona (campo evaluation_day del usuario): si aún no
//    tiene evaluación del mes, RRHH recibe la lista de evaluaciones por subir.
// 3. Los lunes, RRHH recibe un resumen de todo lo pendiente.
//
// Solo la ejecuta el workflow (sin usuario) o un admin. Un admin puede llamarla con
// { "dry_run": true } para ver qué se enviaría sin enviar nada.

const REMINDER_AFTER_DAYS = 5;
const REMINDER_EVERY_DAYS = 7;
const TZ_OFFSET_HOURS = -5; // Colombia, sin horario de verano
const DAY_MS = 24 * 60 * 60 * 1000;

const COMPANY_LABELS: Record<string, string> = { arcfire: 'ARCFIRE', wetracking: 'WeTracking', tso: 'TSO' };
const ALL_COMPANIES = Object.keys(COMPANY_LABELS);
const MONTHS = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
const EVALUATED_DEPARTMENTS = ['administrativo', 'operativo', 'gestion_humana'];

const lower = (v: unknown) => String(v ?? '').trim().toLowerCase();
const esc = (v: unknown) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c] as string));
const monthLabel = (m: string) => {
  const [y, mo] = String(m || '').split('-');
  const name = MONTHS[Number(mo) - 1];
  return name ? `${name} ${y}` : String(m || '');
};
const time = (v: unknown) => {
  const t = Date.parse(String(v ?? ''));
  return Number.isFinite(t) ? t : null;
};
const daysLabel = (d: number) => (d === 1 ? '1 día' : `${d} días`);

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

const list = (items: string[]) => `<ul style="margin:0;padding-left:20px">${items.map((i) => `<li>${i}</li>`).join('')}</ul>`;

export default async function (req: Request) {
  try {
    const base44 = createClientFromRequest(req);
    const caller = await base44.auth.me().catch(() => null);
    if (caller && caller.role !== 'admin') {
      return Response.json({ error: 'Forbidden' }, { status: 403 });
    }
    const body = await req.json().catch(() => ({}));
    const dryRun = !!caller && body?.dry_run === true;

    const db = base44.asServiceRole;
    const appUrl = Deno.env.get('APP_URL') || '';
    const now = Date.now();
    const local = new Date(now + TZ_OFFSET_HOURS * 60 * 60 * 1000);
    const year = local.getUTCFullYear();
    const monthIndex = local.getUTCMonth();
    const today = local.getUTCDate();
    const monthKey = `${year}-${String(monthIndex + 1).padStart(2, '0')}`;
    const daysInMonth = new Date(Date.UTC(year, monthIndex + 1, 0)).getUTCDate();
    const isMonday = local.getUTCDay() === 1;

    const [waitingSelf, waitingManager, thisMonth, users, accessRecords] = await Promise.all([
      db.entities.Evaluation.filter({ status: 'subida' }, '-created_date', 1000),
      db.entities.Evaluation.filter({ status: 'autoevaluada' }, '-created_date', 1000),
      db.entities.Evaluation.filter({ month: monthKey }, '-created_date', 1000),
      db.entities.User.list('-created_date', 1000),
      db.entities.CompanyAccess.list('-updated_date', 1000).catch(() => []),
    ]);

    const userByEmail = new Map(users.map((u: any) => [lower(u.email), u]));
    const isInactive = (email: string) => userByEmail.get(lower(email))?.is_active === false;
    const companiesOf = (email: string) => {
      const access = accessRecords.find((a: any) => lower(a.user_email) === lower(email));
      if (!access) return [];
      if (access.access_level === 'administrativo') return ALL_COMPANIES;
      return (access.companies || []).filter((c: string) => ALL_COMPANIES.includes(c));
    };
    const admins = [...new Set(users
      .filter((u: any) => u.role === 'admin' && u.email && u.is_active !== false)
      .map((u: any) => lower(u.email)))] as string[];

    const messages: { to: string; subject: string; body: string }[] = [];
    const remindedIds: string[] = [];

    // 1. Recordatorios a quien tiene la evaluación en sus manos.
    type Pending = { ev: any; days: number; role: 'self' | 'manager' };
    const pending: Pending[] = [
      ...waitingSelf.map((ev: any) => ({ ev, role: 'self' as const, since: time(ev.initial_upload_date) ?? time(ev.created_date) })),
      ...waitingManager.map((ev: any) => ({ ev, role: 'manager' as const, since: time(ev.self_evaluation_date) ?? time(ev.updated_date) })),
    ]
      .filter((p) => p.since !== null && !isInactive(p.ev.employee_email))
      .map((p) => ({ ev: p.ev, role: p.role, days: Math.floor((now - (p.since as number)) / DAY_MS), since: p.since as number }))
      .filter((p) => p.days >= 0) as (Pending & { since: number })[];

    const byRecipient = new Map<string, (Pending & { since: number })[]>();
    for (const p of pending) {
      const to = p.role === 'self' ? p.ev.employee_email : p.ev.manager_email;
      if (!to || p.days < REMINDER_AFTER_DAYS) continue;
      const last = time(p.ev.last_reminder_date);
      // Un recordatorio anterior a la etapa actual no cuenta.
      if (last !== null && last >= p.since && now - last < REMINDER_EVERY_DAYS * DAY_MS) continue;
      const key = lower(to);
      byRecipient.set(key, [...(byRecipient.get(key) || []), p]);
    }

    for (const [to, items] of byRecipient) {
      const person = userByEmail.get(to);
      const name = esc(person?.full_name || to);
      const self = items.filter((i) => i.role === 'self');
      const team = items.filter((i) => i.role === 'manager');
      const paragraphs = [`Hola ${name},`];
      if (self.length) {
        paragraphs.push('Tienes pendiente tu autoevaluación de desempeño:',
          list(self.map((i) => `${esc(monthLabel(i.ev.month))} (disponible hace ${daysLabel(i.days)})`)));
      }
      if (team.length) {
        paragraphs.push('Estas evaluaciones de tu equipo esperan tu calificación:',
          list(team.map((i) => `${esc(i.ev.employee_name || i.ev.employee_email)} · ${esc(monthLabel(i.ev.month))} (autoevaluada hace ${daysLabel(i.days)})`)));
      }
      const companies = self.length ? companiesOf(to) : [...new Set(team.flatMap((i) => companiesOf(i.ev.employee_email)))];
      messages.push({
        to,
        subject: items.length === 1 ? 'Recordatorio: tienes una evaluación pendiente' : `Recordatorio: tienes ${items.length} evaluaciones pendientes`,
        body: emailHtml({ companies, title: 'Evaluaciones pendientes', paragraphs, appUrl, buttonLabel: 'Ir a mis evaluaciones' }),
      });
      remindedIds.push(...items.map((i) => i.ev.id));
    }

    // 2. Evaluaciones que RRHH debe subir hoy.
    const evaluatedThisMonth = new Set(thisMonth.map((ev: any) => lower(ev.employee_email)));
    const dueToday = users.filter((u: any) =>
      u.email && u.role !== 'admin' && u.is_active !== false &&
      EVALUATED_DEPARTMENTS.includes(u.department) &&
      Number.isInteger(u.evaluation_day) &&
      Math.min(Math.max(u.evaluation_day, 1), daysInMonth) === today &&
      !evaluatedThisMonth.has(lower(u.email)));
    if (dueToday.length) {
      for (const to of admins) {
        messages.push({
          to,
          subject: `Hoy corresponde subir ${dueToday.length === 1 ? '1 evaluación' : `${dueToday.length} evaluaciones`} - ${monthLabel(monthKey)}`,
          body: emailHtml({
            companies: ALL_COMPANIES, title: 'Evaluaciones por subir hoy', appUrl, buttonLabel: 'Ir a Evaluaciones',
            paragraphs: [
              `Según el día de evaluación configurado, hoy corresponde subir la evaluación de <strong>${esc(monthLabel(monthKey))}</strong> de:`,
              list(dueToday.map((u: any) => `${esc(u.full_name || u.email)}${u.position ? ` · ${esc(u.position)}` : ''}`)),
            ],
          }),
        });
      }
    }

    // 3. Resumen semanal para RRHH.
    const noManager = pending.filter((p) => p.role === 'manager' && !p.ev.manager_email).map((p) => p.ev);
    if (isMonday && pending.length) {
      const row = (p: Pending) => `${esc(p.ev.employee_name || p.ev.employee_email)} · ${esc(monthLabel(p.ev.month))} · ${daysLabel(p.days)}`;
      const selfRows = pending.filter((p) => p.role === 'self').sort((a, b) => b.days - a.days);
      const teamRows = pending.filter((p) => p.role === 'manager' && p.ev.manager_email).sort((a, b) => b.days - a.days);
      const paragraphs = [`Hay <strong>${pending.length}</strong> evaluaciones sin terminar.`];
      if (selfRows.length) paragraphs.push(`<strong>Esperan la autoevaluación (${selfRows.length})</strong>`, list(selfRows.map(row)));
      if (teamRows.length) {
        paragraphs.push(`<strong>Esperan al jefe directo (${teamRows.length})</strong>`,
          list(teamRows.map((p) => `${row(p)} · jefe: ${esc(p.ev.manager_name || p.ev.manager_email)}`)));
      }
      if (noManager.length) {
        paragraphs.push(`<strong>Sin jefe directo asignado (${noManager.length})</strong>`,
          list(noManager.map((ev: any) => `${esc(ev.employee_name || ev.employee_email)} · ${esc(monthLabel(ev.month))}`)));
      }
      for (const to of admins) {
        messages.push({
          to,
          subject: `Resumen semanal de evaluaciones: ${pending.length} pendientes`,
          body: emailHtml({ companies: ALL_COMPANIES, title: 'Resumen semanal de evaluaciones', paragraphs, appUrl, buttonLabel: 'Ir a Evaluaciones' }),
        });
      }
    }

    if (dryRun) {
      return Response.json({
        dry_run: true,
        date: `${monthKey}-${String(today).padStart(2, '0')}`,
        emails: messages.map((m) => ({ to: m.to, subject: m.subject })),
      });
    }

    let sent = 0;
    const failedTo = new Set<string>();
    for (const m of messages) {
      try {
        await db.integrations.Core.SendEmail({ to: m.to, subject: m.subject, body: m.body, from_name: 'Gestión Humana' });
        sent++;
      } catch (e) {
        console.error(`evaluationReminders: no se pudo enviar a ${m.to}:`, (e as Error).message);
        failedTo.add(lower(m.to));
      }
    }

    // Se registra el recordatorio solo si el correo salió.
    const stamp = new Date(now).toISOString();
    for (const p of pending) {
      if (!remindedIds.includes(p.ev.id)) continue;
      const to = lower(p.role === 'self' ? p.ev.employee_email : p.ev.manager_email);
      if (failedTo.has(to)) continue;
      await db.entities.Evaluation.update(p.ev.id, {
        last_reminder_date: stamp,
        reminder_count: (Number(p.ev.reminder_count) || 0) + 1,
      });
    }

    console.log(`evaluationReminders: ${sent} enviados, ${failedTo.size} destinatarios con error.`);
    return Response.json(caller ? { sent, failed: failedTo.size, emails: messages.map((m) => ({ to: m.to, subject: m.subject })) } : { success: true });
  } catch (error) {
    console.error('evaluationReminders:', (error as Error).message);
    return Response.json({ error: 'No se pudieron procesar los recordatorios.' }, { status: 500 });
  }
}
