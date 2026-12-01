import { createClientFromRequest } from 'npm:@base44/sdk@0.8.31';

Deno.serve(async (req) => {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me();
    if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });
    if (user.role !== 'admin') return Response.json({ error: 'Forbidden' }, { status: 403 });

    const body = await req.json().catch(() => ({}));
    const targetMonth = body.month || new Date().toISOString().slice(0, 7);

    const users = await base44.asServiceRole.entities.User.list();
    const allProgress = await base44.asServiceRole.entities.UserProgress.list();
    const allEvaluations = await base44.asServiceRole.entities.Evaluation.list();

    const rankings = users.map((u) => {
      const userProgress = allProgress.filter((p) => p.user_email === u.email);

      // Capacitaciones completadas en el mes
      const completedThisMonth = userProgress.filter((p) => {
        if (!p.fully_completed) return false;
        const date = p.video_completed_date || p.form_submitted_date;
        if (!date) return false;
        return date.startsWith(targetMonth);
      }).length;

      const totalCompleted = userProgress.filter((p) => p.fully_completed).length;

      // Evaluaciones del mes con puntaje del jefe
      const evalsThisMonth = allEvaluations.filter(
        (e) => e.employee_email === u.email && e.month === targetMonth && e.manager_score_pct != null
      );
      const evalAvg =
        evalsThisMonth.length > 0
          ? evalsThisMonth.reduce((sum, e) => sum + e.manager_score_pct, 0) / evalsThisMonth.length
          : 0;

      // Puntaje: 10 pts por capacitacion completada en el mes + promedio de evaluacion
      const score = completedThisMonth * 10 + evalAvg;

      return {
        email: u.email,
        name: u.full_name,
        department: u.department,
        completedThisMonth,
        totalCompleted,
        evalAvg: Math.round(evalAvg),
        score: Math.round(score),
      };
    })
      .filter((r) => r.score > 0)
      .sort((a, b) => b.score - a.score);

    if (rankings.length === 0) {
      return Response.json({
        message: 'No hay actividad registrada para este mes',
        winner: null,
        rankings: [],
        month: targetMonth,
      });
    }

    const winner = rankings[0];

    const highlights = [
      winner.completedThisMonth > 0 ? `${winner.completedThisMonth} capacitacion(es) completada(s)` : null,
      winner.evalAvg > 0 ? `Evaluacion: ${winner.evalAvg}%` : null,
    ].filter(Boolean).join(' • ');

    const recordData = {
      month: targetMonth,
      person_email: winner.email,
      person_name: winner.name,
      department: winner.department,
      score: winner.score,
      completed_trainings: winner.completedThisMonth,
      evaluation_avg: winner.evalAvg,
      highlights: highlights || 'Participacion destacada del mes',
      // PersonOfTheMonth es visible para todos: el ranking público no incluye
      // el correo ni el porcentaje de evaluación de cada persona.
      rankings_json: JSON.stringify(
        rankings.slice(0, 10).map(({ name, department, completedThisMonth, score }) => ({
          name, department, completedThisMonth, score,
        }))
      ),
    };

    // Actualizar o crear el registro del mes
    const existing = await base44.asServiceRole.entities.PersonOfTheMonth.filter({ month: targetMonth });
    let record;
    if (existing.length > 0) {
      record = await base44.asServiceRole.entities.PersonOfTheMonth.update(existing[0].id, recordData);
    } else {
      record = await base44.asServiceRole.entities.PersonOfTheMonth.create(recordData);
    }

    return Response.json({ winner, rankings, month: targetMonth, record });
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
});