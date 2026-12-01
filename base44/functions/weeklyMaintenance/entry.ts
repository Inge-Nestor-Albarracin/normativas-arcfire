import { createClientFromRequest } from 'npm:@base44/sdk@0.8.31';

Deno.serve(async (req) => {
  try {
    const base44 = createClientFromRequest(req);

    // Solo un administrador o el workflow programado (sin usuario) pueden ejecutarla.
    const caller = await base44.auth.me().catch(() => null);
    if (caller && caller.role !== 'admin') {
      return Response.json({ error: 'Forbidden' }, { status: 403 });
    }

    const results = {};
    const errors = [];

    // 1. Verificar entidades principales
    const checks = [
      { name: 'Invoice', label: 'Facturas' },
      { name: 'Request', label: 'Solicitudes' },
      { name: 'Document', label: 'Documentos' },
      { name: 'Evaluation', label: 'Evaluaciones' },
      { name: 'Training', label: 'Capacitaciones' },
      { name: 'UserProgress', label: 'Progreso de usuarios' },
      { name: 'EmployeeProfile', label: 'Perfiles de personas' },
      { name: 'BudgetAssignment', label: 'Asignaciones de presupuesto' },
      { name: 'TimeDebt', label: 'Registro de tiempo' },
      { name: 'Notification', label: 'Notificaciones' },
    ];

    for (const check of checks) {
      try {
        const items = await base44.asServiceRole.entities[check.name].list(undefined, 1);
        results[check.label] = { status: 'ok', count: items.length };
      } catch (e) {
        results[check.label] = { status: 'error', message: e.message };
        errors.push(`${check.label}: ${e.message}`);
      }
    }

    // 2. Limpiar notificaciones enviadas con más de 90 días
    try {
      const ninetyDaysAgo = new Date();
      ninetyDaysAgo.setDate(ninetyDaysAgo.getDate() - 90);
      const oldNotifications = await base44.asServiceRole.entities.Notification.filter({
        sent: true,
      });
      const toDelete = oldNotifications.filter(n => {
        if (!n.sent_date) return false;
        return new Date(n.sent_date) < ninetyDaysAgo;
      });
      let deleted = 0;
      for (const n of toDelete) {
        await base44.asServiceRole.entities.Notification.delete(n.id);
        deleted++;
      }
      results['Limpieza notificaciones antiguas'] = { status: 'ok', deleted };
    } catch (e) {
      errors.push(`Limpieza notificaciones: ${e.message}`);
    }

    // 3. Resumen
    const summary = {
      date: new Date().toISOString(),
      modules_checked: checks.length,
      errors_found: errors.length,
      details: results,
      errors,
    };

    console.log('=== MANTENIMIENTO SEMANAL ARCFIRE ===');
    console.log(JSON.stringify(summary, null, 2));

    // 4. Notificar al admin si hay errores
    if (errors.length > 0) {
      try {
        const admins = await base44.asServiceRole.entities.User.filter({ role: 'admin' });
        for (const admin of admins) {
          if (admin.email) {
            await base44.asServiceRole.integrations.Core.SendEmail({
              to: admin.email,
              subject: `⚠️ ARCFIRE - Mantenimiento semanal: ${errors.length} error(es) detectado(s)`,
              body: `
                <h2>Reporte de Mantenimiento Semanal - ARCFIRE</h2>
                <p>Fecha: ${new Date().toLocaleString('es-CO')}</p>
                <p><strong>Errores encontrados: ${errors.length}</strong></p>
                <ul>
                  ${errors.map(e => `<li>${e}</li>`).join('')}
                </ul>
                <h3>Estado de módulos:</h3>
                <ul>
                  ${Object.entries(results).map(([k, v]) => `<li>${k}: ${v.status}</li>`).join('')}
                </ul>
              `
            });
          }
        }
      } catch (e) {
        console.error('Error enviando email de alerta:', e.message);
      }
    }

    // El detalle solo se devuelve a administradores; queda completo en los logs.
    return Response.json(caller ? { success: true, summary } : { success: true });
  } catch (error) {
    console.error('Error en mantenimiento:', error.message);
    return Response.json({ error: 'Error en mantenimiento' }, { status: 500 });
  }
});