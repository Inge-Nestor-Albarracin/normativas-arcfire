import { createClientFromRequest } from 'npm:@base44/sdk@0.8.52';

// Avance de una persona en una capacitación. El navegador ya no escribe UserProgress
// (RLS solo admin); todo pasa por aquí y el servidor decide qué cuenta como visto.
//
//   start        {training_id}                       → crea o devuelve el avance y abre el reloj
//   heartbeat    {training_id, watched_seconds,       → suma tiempo visto; nunca más que el tiempo
//                 position, duration}                   real transcurrido desde el latido anterior
//   complete_timed {training_id}                     → videos sin seguimiento (Vimeo u otros):
//                                                       solo si pasó el 90% de la duración desde start
//   complete_form  {training_id}                     → encuesta, solo con el video completo
//
// El video se da por visto al llegar al 90% de la duración con tiempo realmente reproducido.

const COMPANY_IDS = ['arcfire', 'wetracking', 'tso'];
const REQUIRED_RATIO = 0.9;
const HEARTBEAT_SLACK_SECONDS = 3;

const lower = (v: unknown) => String(v ?? '').trim().toLowerCase();
const json = (body: unknown, status = 200) => Response.json(body, { status });
const num = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) ? v : null);

async function resolveAccess(db: any, user: any) {
  if (user.role === 'admin') return { is_admin: true, companies: COMPANY_IDS };
  const [record] = await db.entities.CompanyAccess.filter({ user_email: user.email });
  if (!record) return { is_admin: false, companies: [] as string[] };
  const companies = record.access_level === 'administrativo'
    ? COMPANY_IDS
    : (record.companies || []).filter((c: string) => COMPANY_IDS.includes(c));
  return { is_admin: false, companies };
}

const audienceOf = (department: unknown) => (department === 'gestion_humana' ? 'administrativo' : department);

// Mismas reglas que companyContent.
function visibleTo(training: any, user: any, access: { is_admin: boolean; companies: string[] }) {
  if (access.is_admin) return true;
  if (training.is_active === false) return false;
  const audienceOk = !training.target_audience || training.target_audience === 'todos' || training.target_audience === audienceOf(user.department);
  const companyOk = (training.companies || []).some((c: string) => access.companies.includes(c));
  return audienceOk && companyOk;
}

function videoKind(url: unknown) {
  const u = String(url ?? '');
  if (/youtube\.com|youtu\.be/.test(u)) return 'youtube';
  if (/vimeo\.com/.test(u)) return 'vimeo';
  return u ? 'direct' : 'none';
}

const trackable = (training: any) => ['youtube', 'direct'].includes(videoKind(training.video_url));

// Duración oficial en segundos: la que guardó RRHH, la que ya quedó fijada en el avance,
// la que informa el reproductor la primera vez, o la duración aproximada en minutos.
function officialDuration(training: any, progress: any, reported: number | null) {
  const fromTraining = num(training.video_duration_seconds);
  if (fromTraining && fromTraining > 0) return fromTraining;
  const locked = num(progress?.video_duration_seconds);
  if (locked && locked > 0) return locked;
  const minutes = num(training.duration_minutes);
  const approx = minutes && minutes > 0 ? minutes * 60 : null;
  // Una duración informada muy inferior a la configurada por RRHH no se acepta.
  if (reported && reported >= 1 && (!approx || reported >= approx * 0.5)) return reported;
  return approx;
}

function publicProgress(p: any, training: any) {
  return {
    id: p.id,
    training_id: p.training_id,
    video_progress: p.video_progress || 0,
    video_completed: !!p.video_completed,
    video_completed_date: p.video_completed_date || null,
    form_submitted: !!p.form_submitted,
    form_submitted_date: p.form_submitted_date || null,
    fully_completed: !!p.fully_completed,
    last_watched: p.last_watched || null,
    watched_seconds: p.watched_seconds || 0,
    max_position: p.max_position || 0,
    started_at: p.started_at || null,
    video_duration_seconds: officialDuration(training, p, null),
    trackable: trackable(training),
    has_form: !!training.form_url,
  };
}

export default async function (req: Request) {
  try {
    const base44 = createClientFromRequest(req);
    if (!(await base44.auth.isAuthenticated())) return json({ error: 'Debes iniciar sesión.' }, 401);
    const user = await base44.auth.me();
    const body = await req.json().catch(() => ({}));
    const { action, training_id } = body || {};
    if (!['start', 'heartbeat', 'complete_timed', 'complete_form'].includes(action)) return json({ error: 'Acción no válida.' }, 400);
    if (typeof training_id !== 'string' || !training_id) return json({ error: 'Capacitación no válida.' }, 400);

    const db = base44.asServiceRole;
    const [training] = await db.entities.Training.filter({ id: training_id });
    const access = await resolveAccess(db, user);
    if (!training || !visibleTo(training, user, access)) return json({ error: 'Capacitación no encontrada.' }, 404);

    const records = await db.entities.UserProgress.filter({ user_email: user.email, training_id });
    let progress = records.find((r: any) => r.fully_completed) || records.find((r: any) => r.video_completed) || records[0];
    const now = new Date();
    const nowIso = now.toISOString();

    if (action === 'start') {
      if (!progress) {
        progress = await db.entities.UserProgress.create({
          user_email: user.email,
          user_name: user.full_name,
          training_id,
          training_title: training.title,
          video_progress: 0,
          watched_seconds: 0,
          started_at: nowIso,
          last_heartbeat_at: nowIso,
          last_watched: nowIso,
        });
      } else if (!progress.fully_completed) {
        // El reloj del latido arranca de nuevo en cada visita: el tiempo fuera de la página no cuenta.
        progress = await db.entities.UserProgress.update(progress.id, {
          last_heartbeat_at: nowIso,
          ...(progress.started_at ? {} : { started_at: nowIso }),
        });
      }
      return json({ progress: publicProgress(progress, training) });
    }

    if (!progress) return json({ error: 'Abre la capacitación antes de registrar avance.' }, 409);

    if (action === 'heartbeat') {
      if (progress.video_completed) {
        return json({ progress: publicProgress(progress, training) });
      }
      const reportedWatched = Math.max(0, num(body.watched_seconds) ?? 0);
      const reportedDuration = num(body.duration);
      const position = Math.max(0, num(body.position) ?? 0);
      const previous = num(progress.watched_seconds) ?? 0;
      const lastBeat = Date.parse(progress.last_heartbeat_at || progress.started_at || nowIso);
      const elapsed = Math.max(0, (now.getTime() - lastBeat) / 1000);
      // Nunca se suma más tiempo visto que el tiempo real transcurrido.
      const watched = Math.min(Math.max(reportedWatched, previous), previous + elapsed + HEARTBEAT_SLACK_SECONDS);
      const duration = officialDuration(training, progress, reportedDuration);
      const pct = duration ? Math.min(100, Math.round((watched / duration) * 1000) / 10) : 0;
      const update: Record<string, unknown> = {
        watched_seconds: Math.round(watched * 10) / 10,
        last_heartbeat_at: nowIso,
        last_watched: nowIso,
        video_progress: pct,
        max_position: Math.max(num(progress.max_position) ?? 0, Math.min(position, duration ?? position)),
      };
      if (duration && !num(training.video_duration_seconds) && !num(progress.video_duration_seconds)) {
        update.video_duration_seconds = duration;
      }
      if (duration && watched >= duration * REQUIRED_RATIO) {
        update.video_completed = true;
        update.video_completed_date = nowIso;
        if (!training.form_url) update.fully_completed = true;
      }
      progress = await db.entities.UserProgress.update(progress.id, update);
      return json({ progress: publicProgress(progress, training) });
    }

    if (action === 'complete_timed') {
      if (progress.video_completed) return json({ progress: publicProgress(progress, training) });
      if (trackable(training)) return json({ error: 'Este video se completa viéndolo en el reproductor.' }, 409);
      const duration = officialDuration(training, progress, null);
      if (!duration) return json({ error: 'La capacitación no tiene duración configurada. Avisa a Recursos Humanos.' }, 409);
      const started = Date.parse(progress.started_at || nowIso);
      const waited = (now.getTime() - started) / 1000;
      const needed = duration * REQUIRED_RATIO;
      if (waited < needed) {
        return json({ error: 'Aún no ha pasado la duración del video.', remaining_seconds: Math.ceil(needed - waited) }, 409);
      }
      progress = await db.entities.UserProgress.update(progress.id, {
        video_completed: true,
        video_completed_date: nowIso,
        video_progress: 100,
        last_watched: nowIso,
        ...(training.form_url ? {} : { fully_completed: true }),
      });
      return json({ progress: publicProgress(progress, training) });
    }

    if (action === 'complete_form') {
      if (!progress.video_completed) return json({ error: 'Primero debes completar el video.' }, 409);
      if (!progress.form_submitted) {
        progress = await db.entities.UserProgress.update(progress.id, {
          form_submitted: true,
          form_submitted_date: nowIso,
          fully_completed: true,
        });
      }
      return json({ progress: publicProgress(progress, training) });
    }

    return json({ error: 'Acción no válida.' }, 400);
  } catch (error) {
    console.error('trainingProgress:', (error as Error).message);
    return json({ error: 'No se pudo registrar el avance.' }, 500);
  }
}
