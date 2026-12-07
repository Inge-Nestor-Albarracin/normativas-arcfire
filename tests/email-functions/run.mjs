import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import { writeFileSync, mkdirSync } from 'node:fs';
import { build } from './build.mjs';

process.chdir(fileURLToPath(new URL('.', import.meta.url)));
await build();
import { state, reset } from './mock-sdk.mjs';

globalThis.Deno = { env: { get: (k) => (k === 'APP_URL' ? 'https://portal.ejemplo.test' : undefined) } };
const fns = {};
for (const n of ['trainingReminder', 'requestNotify', 'evaluationNotify', 'evaluationReminders', 'trainingProgress', 'companyContent']) fns[n] = (await import(`./.out/${n}.mjs`)).default;
const call = async (fn, user, body) => {
  state.user = user;
  const res = await fns[fn](new Request('http://x', { method: 'POST', body: JSON.stringify(body ?? {}) }));
  return { status: res.status, body: await res.json() };
};
mkdirSync('.out/previews', { recursive: true });
const save = (name, html) => writeFileSync(`.out/previews/${name}.html`, `<!doctype html><meta charset="utf-8">${html}`);

let passed = 0;
const results = [];
async function test(name, fn) {
  try { await fn(); passed++; results.push(`PASS  ${name}`); }
  catch (e) { results.push(`FAIL  ${name}\n      ${e.message.split('\n').join('\n      ')}`); }
}

const ADMIN = { id: 'u-admin', email: 'rrhh@empresa.test', full_name: 'Carolina RRHH', role: 'admin' };
const ANA = { id: 'u-ana', email: 'ana@empresa.test', full_name: 'Ana Pérez', role: 'user', department: 'operativo', manager_email: 'jefe@empresa.test' };
const JEFE = { id: 'u-jefe', email: 'jefe@empresa.test', full_name: 'Jorge Jefe', role: 'user', department: 'jefe_directo' };
const LUIS = { id: 'u-luis', email: 'luis@empresa.test', full_name: 'Luis Sin Empresa', role: 'user', department: 'operativo' };

// ---------- Capacitaciones ----------
const trainingDb = () => ({
  User: [ADMIN, ANA, JEFE, LUIS],
  CompanyAccess: [{ user_email: ANA.email, access_level: 'empresa', companies: ['arcfire'] }],
  Training: [
    { id: 't1', title: 'Inducción ARCFIRE', is_active: true, is_mandatory: true, target_audience: 'todos', companies: ['arcfire'], duration_minutes: 20, order: 1 },
    { id: 't2', title: 'Seguridad en planta', is_active: true, target_audience: 'operativo', companies: ['arcfire', 'tso'], order: 2 },
    { id: 't3', title: 'Solo WeTracking', is_active: true, target_audience: 'todos', companies: ['wetracking'], order: 3 },
    { id: 't4', title: 'Solo administrativos', is_active: true, target_audience: 'administrativo', companies: ['arcfire'], order: 4 },
    { id: 't5', title: 'Ya completada', is_active: true, target_audience: 'todos', companies: ['arcfire'], order: 5 },
    { id: 't6', title: 'Inactiva', is_active: false, target_audience: 'todos', companies: ['arcfire'], order: 6 },
    { id: 't7', title: 'Calidad <script>alert(1)</script>', is_active: true, target_audience: 'todos', companies: ['arcfire'], order: 7 },
  ],
  UserProgress: [
    { user_email: ANA.email, training_id: 't2', video_progress: 40 },
    { user_email: ANA.email, training_id: 't5', video_completed: true, form_submitted: true, fully_completed: true },
    { user_email: ANA.email, training_id: 't7', video_progress: 100, video_completed: true, form_submitted: false },
  ],
  Notification: [],
});

await test('capacitaciones: un usuario normal no puede enviar recordatorios (403)', async () => {
  reset(trainingDb(), null);
  const r = await call('trainingReminder', ANA, { user_email: ANA.email });
  assert.equal(r.status, 403); assert.equal(state.outbox.length, 0);
});
await test('capacitaciones: sin sesión → 401', async () => {
  reset(trainingDb(), null);
  const r = await call('trainingReminder', null, { user_email: ANA.email });
  assert.equal(r.status, 401);
});
await test('capacitaciones: envía solo las pendientes visibles para la persona (empresa + público)', async () => {
  reset(trainingDb(), null);
  const r = await call('trainingReminder', ADMIN, { user_email: ANA.email });
  assert.equal(r.status, 200); assert.equal(r.body.sent, 1); assert.equal(r.body.pending, 3);
  assert.equal(state.outbox.length, 1);
  const m = state.outbox[0];
  assert.equal(m.to, ANA.email);
  assert.equal(m.subject, 'Recordatorio: tienes 3 capacitaciones pendientes');
  for (const t of ['Inducción ARCFIRE', 'Seguridad en planta']) assert.ok(m.body.includes(t), `falta ${t}`);
  for (const t of ['Solo WeTracking', 'Solo administrativos', 'Ya completada', 'Inactiva']) assert.ok(!m.body.includes(t), `no debía incluir ${t}`);
  assert.ok(m.body.includes('(obligatoria)'));
  assert.ok(m.body.includes('sin iniciar') && m.body.includes('video al 40%') && m.body.includes('falta la encuesta'));
  assert.ok(m.body.indexOf('Inducción ARCFIRE') < m.body.indexOf('Seguridad en planta'), 'obligatorias primero');
  assert.ok(m.body.includes('ARCFIRE · GESTIÓN HUMANA'), 'encabezado con la empresa de la persona');
  assert.ok(m.body.includes('href="https://portal.ejemplo.test"'));
  assert.equal(m.from_name, 'Gestión Humana');
  save('capacitaciones-recordatorio-1', m.body);
});
await test('capacitaciones: el texto de una capacitación no inyecta HTML', async () => {
  reset(trainingDb(), null);
  await call('trainingReminder', ADMIN, { user_email: ANA.email });
  const body = state.outbox[0].body;
  assert.ok(!body.includes('<script>')); assert.ok(body.includes('&lt;script&gt;'));
});
await test('capacitaciones: registra Notification y last_reminder_sent', async () => {
  reset(trainingDb(), null);
  await call('trainingReminder', ADMIN, { user_email: ANA.email });
  assert.equal(state.db.Notification.length, 1);
  assert.equal(state.db.Notification[0].type, 'reminder');
  assert.equal(state.db.Notification[0].user_email, ANA.email);
  assert.ok(state.db.User.find((u) => u.id === ANA.id).last_reminder_sent);
});
await test('capacitaciones: el segundo recordatorio dice "número 2"', async () => {
  reset(trainingDb(), null);
  await call('trainingReminder', ADMIN, { user_email: ANA.email });
  const r = await call('trainingReminder', ADMIN, { user_email: ANA.email });
  assert.equal(r.body.reminder_number, 2);
  assert.ok(state.outbox[1].body.includes('recordatorio número 2'));
  assert.ok(!state.outbox[0].body.includes('recordatorio número'));
  save('capacitaciones-recordatorio-2', state.outbox[1].body);
});
await test('capacitaciones: si completó todo, no envía nada', async () => {
  const db = trainingDb();
  db.UserProgress = ['t1', 't2', 't5', 't7'].map((id) => ({ user_email: ANA.email, training_id: id, fully_completed: true }));
  reset(db, null);
  const r = await call('trainingReminder', ADMIN, { user_email: ANA.email });
  assert.equal(r.body.sent, 0); assert.equal(r.body.skipped, 'No tiene capacitaciones pendientes.');
  assert.equal(state.outbox.length, 0); assert.equal(state.db.Notification.length, 0);
});
await test('capacitaciones: persona sin empresa asignada no tiene pendientes visibles', async () => {
  reset(trainingDb(), null);
  const r = await call('trainingReminder', ADMIN, { user_email: LUIS.email });
  assert.equal(r.body.sent, 0); assert.equal(state.outbox.length, 0);
});
await test('capacitaciones: 1 pendiente usa singular', async () => {
  const db = trainingDb();
  db.UserProgress = ['t2', 't5', 't7'].map((id) => ({ user_email: ANA.email, training_id: id, fully_completed: true }));
  reset(db, null);
  await call('trainingReminder', ADMIN, { user_email: ANA.email });
  assert.equal(state.outbox[0].subject, 'Recordatorio: tienes 1 capacitación pendiente');
});
await test('capacitaciones: persona inactiva no recibe recordatorio', async () => {
  const db = trainingDb(); db.User = db.User.map((u) => (u.id === ANA.id ? { ...u, is_active: false } : u));
  reset(db, null);
  const r = await call('trainingReminder', ADMIN, { user_email: ANA.email });
  assert.equal(r.body.sent, 0); assert.equal(state.outbox.length, 0);
});
await test('capacitaciones: dry_run no envía ni registra', async () => {
  reset(trainingDb(), null);
  const r = await call('trainingReminder', ADMIN, { user_email: ANA.email, dry_run: true });
  assert.equal(r.body.dry_run, true); assert.equal(r.body.pending, 3);
  assert.equal(state.outbox.length, 0); assert.equal(state.db.Notification.length, 0);
});
await test('capacitaciones: si el correo falla → 500 y no se registra', async () => {
  reset(trainingDb(), null); state.failEmail = true;
  const r = await call('trainingReminder', ADMIN, { user_email: ANA.email });
  assert.equal(r.status, 500); assert.equal(state.db.Notification.length, 0);
});
await test('capacitaciones: persona inexistente → 404; correo inválido → 400', async () => {
  reset(trainingDb(), null);
  assert.equal((await call('trainingReminder', ADMIN, { user_email: 'nadie@x.test' })).status, 404);
  assert.equal((await call('trainingReminder', ADMIN, { user_email: 'xx' })).status, 400);
});

// ---------- Solicitudes ----------
const requestDb = (extra = {}) => ({
  User: [ADMIN, ANA],
  CompanyAccess: [{ user_email: ANA.email, access_level: 'mixto', companies: ['arcfire', 'tso'] }],
  Request: [{ id: 'r1', employee_email: ANA.email, employee_name: ANA.full_name, request_type: 'vacaciones', subject: 'Vacaciones diciembre', start_date: '2026-12-20', end_date: '2026-12-27', status: 'aprobada', response_notes: 'Disfruta.\n<b>ok</b>', ...extra }],
});
await test('solicitudes: un usuario normal no puede disparar el aviso (403)', async () => {
  reset(requestDb(), null);
  assert.equal((await call('requestNotify', ANA, { request_id: 'r1' })).status, 403);
  assert.equal(state.outbox.length, 0);
});
await test('solicitudes: aprobada → correo a la persona con fechas y comentario escapado', async () => {
  reset(requestDb(), null);
  const r = await call('requestNotify', ADMIN, { request_id: 'r1' });
  assert.equal(r.body.sent, 1);
  const m = state.outbox[0];
  assert.equal(m.to, ANA.email);
  assert.equal(m.subject, 'Tu solicitud fue aprobada - Vacaciones diciembre');
  assert.ok(m.body.includes('20/12/2026 al 27/12/2026'));
  assert.ok(m.body.includes('<strong>Tipo:</strong> Vacaciones<br>'));
  assert.ok(m.body.includes('Disfruta.<br>&lt;b&gt;ok&lt;/b&gt;'));
  assert.ok(m.body.includes('ARCFIRE · TSO · GESTIÓN HUMANA'));
  assert.equal(state.db.Request[0].notified_status, 'aprobada');
  save('solicitud-aprobada', m.body);
});
await test('solicitudes: no repite el aviso del mismo estado', async () => {
  reset(requestDb(), null);
  await call('requestNotify', ADMIN, { request_id: 'r1' });
  const r = await call('requestNotify', ADMIN, { request_id: 'r1' });
  assert.equal(r.body.sent, 0); assert.equal(state.outbox.length, 1);
});
await test('solicitudes: si cambia a rechazada, sí avisa de nuevo', async () => {
  reset(requestDb(), null);
  await call('requestNotify', ADMIN, { request_id: 'r1' });
  state.db.Request[0].status = 'rechazada';
  await call('requestNotify', ADMIN, { request_id: 'r1' });
  assert.equal(state.outbox.length, 2);
  assert.equal(state.outbox[1].subject, 'Tu solicitud fue rechazada - Vacaciones diciembre');
  save('solicitud-rechazada', state.outbox[1].body);
});
await test('solicitudes: pendiente no envía; inexistente → 404', async () => {
  reset(requestDb({ status: 'pendiente' }), null);
  assert.equal((await call('requestNotify', ADMIN, { request_id: 'r1' })).body.sent, 0);
  assert.equal((await call('requestNotify', ADMIN, { request_id: 'zz' })).status, 404);
  assert.equal(state.outbox.length, 0);
});

// ---------- Evaluaciones ----------
const DAY = 864e5;
const evalDb = (ev = {}) => ({
  User: [ADMIN, ANA, JEFE],
  CompanyAccess: [{ user_email: ANA.email, access_level: 'empresa', companies: ['arcfire'] }],
  Evaluation: [{ id: 'e1', employee_email: ANA.email, employee_name: ANA.full_name, employee_department: 'operativo', manager_email: JEFE.email, manager_name: JEFE.full_name, month: '2026-11', status: 'subida', initial_upload_date: new Date().toISOString(), ...ev }],
});
await test('evaluaciones: subida → correo a la persona (solo admin puede pedirlo)', async () => {
  reset(evalDb(), null);
  assert.equal((await call('evaluationNotify', ANA, { evaluation_id: 'e1' })).status, 403);
  const r = await call('evaluationNotify', ADMIN, { evaluation_id: 'e1' });
  assert.equal(r.body.sent, 1); assert.equal(state.outbox[0].to, ANA.email);
  assert.ok(state.outbox[0].subject.includes('noviembre 2026'));
  assert.deepEqual(state.db.Evaluation[0].notifications_sent, ['subida']);
  assert.equal((await call('evaluationNotify', ADMIN, { evaluation_id: 'e1' })).body.sent, 0, 'no repite');
});
await test('evaluaciones: autoevaluada → jefe + RRHH; otra persona no puede pedirlo', async () => {
  reset(evalDb({ status: 'autoevaluada', self_score_pct: 87.4 }), null);
  assert.equal((await call('evaluationNotify', LUIS, { evaluation_id: 'e1' })).status, 404);
  const r = await call('evaluationNotify', ANA, { evaluation_id: 'e1' });
  assert.equal(r.body.sent, 2);
  assert.deepEqual(state.outbox.map((m) => m.to).sort(), [JEFE.email, ADMIN.email].sort());
  assert.ok(state.outbox.every((m) => m.body.includes('87%')));
});
await test('evaluaciones: verificada solo la puede avisar el jefe o admin', async () => {
  reset(evalDb({ status: 'verificada', self_score_pct: 80, manager_score_pct: 90 }), null);
  assert.equal((await call('evaluationNotify', ANA, { evaluation_id: 'e1' })).status, 403);
  const r = await call('evaluationNotify', JEFE, { evaluation_id: 'e1' });
  assert.equal(r.body.sent, 2);
});
await test('recordatorios diarios: evaluación esperando 6 días → recordatorio, y no se repite el mismo día', async () => {
  reset(evalDb({ initial_upload_date: new Date(Date.now() - 6 * DAY).toISOString() }), null);
  const r = await call('evaluationReminders', null, {});
  assert.equal(r.status, 200);
  const mine = state.outbox.filter((m) => m.to === ANA.email);
  assert.equal(mine.length, 1); assert.ok(mine[0].subject.startsWith('Recordatorio'));
  assert.equal(state.db.Evaluation[0].reminder_count, 1);
  state.outbox = [];
  await call('evaluationReminders', null, {});
  assert.equal(state.outbox.filter((m) => m.to === ANA.email).length, 0);
});
await test('recordatorios diarios: 3 días esperando → todavía no; usuario normal → 403', async () => {
  reset(evalDb({ initial_upload_date: new Date(Date.now() - 3 * DAY).toISOString() }), null);
  await call('evaluationReminders', null, {});
  assert.equal(state.outbox.filter((m) => m.to === ANA.email).length, 0);
  assert.equal((await call('evaluationReminders', ANA, {})).status, 403);
});

// ---------- Avance de capacitaciones (trainingProgress) ----------
const ago = (s) => new Date(Date.now() - s * 1000).toISOString();
const progressDb = () => ({
  User: [ADMIN, ANA, LUIS],
  CompanyAccess: [{ user_email: ANA.email, access_level: 'empresa', companies: ['arcfire'] }],
  Training: [
    { id: 'yt', title: 'YouTube con encuesta', is_active: true, target_audience: 'todos', companies: ['arcfire'], video_url: 'https://youtu.be/abcdefghijk', video_duration_seconds: 120, form_url: 'https://forms.gle/x' },
    { id: 'mp4', title: 'Video subido sin encuesta', is_active: true, target_audience: 'todos', companies: ['arcfire'], video_url: 'https://files.test/v.mp4', video_duration_seconds: 100 },
    { id: 'vim', title: 'Vimeo', is_active: true, target_audience: 'todos', companies: ['arcfire'], video_url: 'https://vimeo.com/123', duration_minutes: 10 },
    { id: 'old', title: 'Sin duración exacta', is_active: true, target_audience: 'todos', companies: ['arcfire'], video_url: 'https://youtu.be/zzzzzzzzzzz', duration_minutes: 10 },
    { id: 'tso', title: 'Solo TSO', is_active: true, target_audience: 'todos', companies: ['tso'], video_url: 'https://youtu.be/abcdefghijk', video_duration_seconds: 60 },
  ],
  UserProgress: [],
});
const prog = () => state.db.UserProgress.find((p) => p.user_email === ANA.email && p.training_id === state.lastTraining);
const startAs = async (user, id) => { state.lastTraining = id; return call('trainingProgress', user, { action: 'start', training_id: id }); };
const beat = (id, b) => call('trainingProgress', ANA, { action: 'heartbeat', training_id: id, ...b });

await test('avance: start crea el registro en el servidor; capacitación de otra empresa → 404', async () => {
  reset(progressDb(), null);
  const r = await startAs(ANA, 'yt');
  assert.equal(r.status, 200); assert.equal(r.body.progress.watched_seconds, 0);
  assert.equal(r.body.progress.trackable, true); assert.equal(r.body.progress.video_duration_seconds, 120);
  assert.ok(prog().started_at);
  assert.equal((await startAs(ANA, 'tso')).status, 404);
  assert.equal((await startAs(LUIS, 'yt')).status, 404, 'sin empresa asignada');
  assert.equal((await call('trainingProgress', null, { action: 'start', training_id: 'yt' })).status, 401);
});
await test('avance: no se puede declarar más tiempo visto que el tiempo real transcurrido', async () => {
  reset(progressDb(), null);
  await startAs(ANA, 'yt');
  const r = await beat('yt', { watched_seconds: 600, position: 115, duration: 120 });
  assert.ok(r.body.progress.watched_seconds <= 4, `quedó en ${r.body.progress.watched_seconds}`);
  assert.equal(r.body.progress.video_completed, false);
});
await test('avance: cuenta el tiempo real y completa al 90% de la duración', async () => {
  reset(progressDb(), null);
  await startAs(ANA, 'yt');
  prog().last_heartbeat_at = ago(60);
  let r = await beat('yt', { watched_seconds: 58, position: 58, duration: 120 });
  assert.equal(r.body.progress.watched_seconds, 58); assert.equal(r.body.progress.video_progress, 48.3);
  assert.equal(r.body.progress.video_completed, false);
  prog().last_heartbeat_at = ago(52);
  r = await beat('yt', { watched_seconds: 109, position: 109, duration: 120 });
  assert.equal(r.body.progress.video_completed, true);
  assert.equal(r.body.progress.fully_completed, false, 'tiene encuesta pendiente');
});
await test('avance: la duración informada por el navegador no reemplaza la de RRHH', async () => {
  reset(progressDb(), null);
  await startAs(ANA, 'yt');
  prog().last_heartbeat_at = ago(20);
  const r = await beat('yt', { watched_seconds: 20, position: 20, duration: 20 });
  assert.equal(r.body.progress.video_completed, false);
  assert.equal(r.body.progress.video_duration_seconds, 120);
});
await test('avance: sin duración exacta, una duración informada sospechosamente corta se ignora', async () => {
  reset(progressDb(), null);
  await startAs(ANA, 'old');
  prog().last_heartbeat_at = ago(10);
  const r = await beat('old', { watched_seconds: 10, position: 10, duration: 10 });
  assert.equal(r.body.progress.video_completed, false);
  assert.equal(r.body.progress.video_duration_seconds, 600);
});
await test('avance: sin duración exacta se acepta y se fija la que informa el reproductor si es razonable', async () => {
  reset(progressDb(), null);
  await startAs(ANA, 'old');
  prog().last_heartbeat_at = ago(5);
  await beat('old', { watched_seconds: 5, position: 5, duration: 540 });
  assert.equal(prog().video_duration_seconds, 540);
  prog().last_heartbeat_at = ago(5);
  await beat('old', { watched_seconds: 10, position: 10, duration: 300 });
  assert.equal(prog().video_duration_seconds, 540, 'queda fijada, no se puede cambiar después');
});
await test('avance: encuesta solo después del video; con encuesta se completa todo', async () => {
  reset(progressDb(), null);
  await startAs(ANA, 'yt');
  let r = await call('trainingProgress', ANA, { action: 'complete_form', training_id: 'yt' });
  assert.equal(r.status, 409);
  prog().last_heartbeat_at = ago(115);
  await beat('yt', { watched_seconds: 112, position: 112, duration: 120 });
  r = await call('trainingProgress', ANA, { action: 'complete_form', training_id: 'yt' });
  assert.equal(r.status, 200); assert.equal(r.body.progress.fully_completed, true);
});
await test('avance: sin encuesta, completar el video completa la capacitación', async () => {
  reset(progressDb(), null);
  await startAs(ANA, 'mp4');
  prog().last_heartbeat_at = ago(95);
  const r = await beat('mp4', { watched_seconds: 91, position: 91, duration: 100 });
  assert.equal(r.body.progress.video_completed, true); assert.equal(r.body.progress.fully_completed, true);
});
await test('avance: YouTube o video subido no se pueden marcar "por tiempo"', async () => {
  reset(progressDb(), null);
  await startAs(ANA, 'yt');
  assert.equal((await call('trainingProgress', ANA, { action: 'complete_timed', training_id: 'yt' })).status, 409);
});
await test('avance: Vimeo se marca como visto solo cuando pasa el 90% de la duración desde que lo abrió', async () => {
  reset(progressDb(), null);
  await startAs(ANA, 'vim');
  let r = await call('trainingProgress', ANA, { action: 'complete_timed', training_id: 'vim' });
  assert.equal(r.status, 409); assert.ok(r.body.remaining_seconds > 500);
  prog().started_at = ago(9 * 60);
  r = await call('trainingProgress', ANA, { action: 'complete_timed', training_id: 'vim' });
  assert.equal(r.status, 200); assert.equal(r.body.progress.video_completed, true);
});
await test('avance: reabrir la página no regala tiempo (el reloj se reinicia en cada visita)', async () => {
  reset(progressDb(), null);
  await startAs(ANA, 'yt');
  prog().last_heartbeat_at = ago(3600);
  await startAs(ANA, 'yt');
  const r = await beat('yt', { watched_seconds: 3000, position: 100, duration: 120 });
  assert.ok(r.body.progress.watched_seconds <= 4);
});
await test('avance: acción desconocida → 400; heartbeat sin abrir antes → 409', async () => {
  reset(progressDb(), null);
  state.lastTraining = 'yt';
  assert.equal((await beat('yt', { watched_seconds: 1 })).status, 409);
  assert.equal((await call('trainingProgress', ANA, { action: 'hack', training_id: 'yt' })).status, 400);
});

// ---------- Tablón de noticias (companyContent: news) ----------
const newsDb = () => ({
  User: [ADMIN, ANA, LUIS],
  CompanyAccess: [{ user_email: ANA.email, access_level: 'empresa', companies: ['arcfire'] }],
  NewsPost: [
    { id: 'n-all', title: 'Para todas', companies: [], is_published: true, created_date: '2026-12-01T10:00:00Z' },
    { id: 'n-arc', title: 'Solo Arcfire', companies: ['arcfire'], is_published: true, created_date: '2026-12-02T10:00:00Z' },
    { id: 'n-tso', title: 'Solo TSO', companies: ['tso'], is_published: true, created_date: '2026-12-03T10:00:00Z' },
    { id: 'n-hidden', title: 'Borrador', companies: [], is_published: false, created_date: '2026-12-04T10:00:00Z' },
  ],
});
const newsIds = (r) => r.body.items.map((n) => n.id).sort().join(',');
await test('noticias: la persona ve las de su empresa y las generales, no las de otra empresa ni las ocultas', async () => {
  reset(newsDb(), null);
  const r = await call('companyContent', ANA, { action: 'news' });
  assert.equal(r.status, 200);
  assert.equal(newsIds(r), 'n-all,n-arc');
});
await test('noticias: sin empresa asignada solo ve las generales', async () => {
  reset(newsDb(), null);
  assert.equal(newsIds(await call('companyContent', LUIS, { action: 'news' })), 'n-all');
});
await test('noticias: admin ve todas (incluidas ocultas); sin sesión → 401', async () => {
  reset(newsDb(), null);
  assert.equal(newsIds(await call('companyContent', ADMIN, { action: 'news' })), 'n-all,n-arc,n-hidden,n-tso');
  assert.equal((await call('companyContent', null, { action: 'news' })).status, 401);
});

console.log(results.join('\n'));
console.log(`\n${passed}/${results.length} pruebas OK`);
process.exitCode = passed === results.length ? 0 : 1;
