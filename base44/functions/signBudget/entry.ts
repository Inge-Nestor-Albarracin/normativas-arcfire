import { createClientFromRequest } from 'npm:@base44/sdk@0.8.52';

// Firma de un presupuesto por la persona a quien fue asignado.
// Las reglas RLS impiden que un usuario normal edite BudgetAssignment
// directamente (podría marcarlo como "aprobado"), así que la firma pasa por aquí.
export default async function (req) {
  try {
    const base44 = createClientFromRequest(req);
    if (!(await base44.auth.isAuthenticated())) {
      return Response.json({ error: 'Debes iniciar sesión.' }, { status: 401 });
    }
    const user = await base44.auth.me();
    const { id } = await req.json().catch(() => ({}));
    if (typeof id !== 'string' || !id) {
      return Response.json({ error: 'Presupuesto no válido.' }, { status: 400 });
    }

    const matches = await base44.asServiceRole.entities.BudgetAssignment.filter({ id });
    const assignment = matches[0];
    if (!assignment || assignment.user_email?.toLowerCase() !== user.email?.toLowerCase()) {
      return Response.json({ error: 'Presupuesto no encontrado.' }, { status: 404 });
    }
    if (assignment.status !== 'pendiente_firma') {
      return Response.json({ error: 'Este presupuesto ya fue firmado.' }, { status: 409 });
    }

    const updated = await base44.asServiceRole.entities.BudgetAssignment.update(id, {
      status: 'firmado',
      signed_date: new Date().toISOString(),
    });
    return Response.json({ assignment: updated });
  } catch (error) {
    console.error('signBudget:', error.message);
    return Response.json({ error: 'No se pudo firmar el presupuesto.' }, { status: 500 });
  }
}
