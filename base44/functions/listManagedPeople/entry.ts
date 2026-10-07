import { createClientFromRequest } from 'npm:@base44/sdk@0.8.52';

export default async function(req) {
  try {
    const base44 = createClientFromRequest(req);
    if (!(await base44.auth.isAuthenticated())) {
      return Response.json({ error: 'Debes iniciar sesión para consultar las personas.' }, { status: 401 });
    }
    const user = await base44.auth.me();
    if (user?.role !== 'admin') {
      return Response.json({ error: 'Solo los administradores pueden consultar esta lista.' }, { status: 403 });
    }
    const { offset = 0 } = await req.json();
    if (!Number.isSafeInteger(offset) || offset < 0) {
      return Response.json({ error: 'La página solicitada no es válida.' }, { status: 400 });
    }
    const pageSize = 100;
    const records = await base44.asServiceRole.entities.User.list('-created_date', pageSize, offset);
    const users = records.map(person => ({
      id: person.id,
      full_name: person.full_name,
      email: person.email,
      role: person.role,
      department: person.department,
      position: person.position,
      manager_email: person.manager_email,
      evaluation_day: person.evaluation_day
    }));
    return Response.json({ users, hasMore: records.length === pageSize, nextOffset: offset + records.length });
  } catch (error) {
    console.error('Unable to list managed people:', error.message);
    return Response.json({ error: 'No se pudo consultar la lista de personas. Intenta nuevamente.' }, { status: 500 });
  }
}