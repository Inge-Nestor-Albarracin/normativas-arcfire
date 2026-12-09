import { createClientFromRequest } from 'npm:@base44/sdk@0.8.52';

// Entrega capacitaciones y documentos según las empresas de quien consulta.
// Training y Document solo los puede leer un admin por RLS; el resto de
// personas los recibe aquí, filtrados con su registro CompanyAccess.
// Contenido sin empresas asignadas solo lo ve un administrador.

const COMPANY_IDS = ['arcfire', 'wetracking', 'tso'];
const MAX_RECORDS = 1000;

const json = (body: unknown, status = 200) => Response.json(body, { status });

async function resolveAccess(base44, user) {
  if (user.role === 'admin') {
    return { access_level: 'administrativo', companies: COMPANY_IDS, is_admin: true };
  }
  const records = await base44.asServiceRole.entities.CompanyAccess.filter({ user_email: user.email });
  const record = records[0];
  if (!record) return { access_level: null, companies: [], is_admin: false };
  const companies = record.access_level === 'administrativo'
    ? COMPANY_IDS
    : (record.companies || []).filter((c) => COMPANY_IDS.includes(c));
  return { access_level: record.access_level, companies, is_admin: false };
}

const audienceOf = (department) => (department === 'gestion_humana' ? 'administrativo' : department);

function visibleTo(item, user, access) {
  if (access.is_admin) return true;
  if (item.is_active === false) return false;
  const audienceOk = !item.target_audience || item.target_audience === 'todos' || item.target_audience === audienceOf(user.department);
  const companyOk = (item.companies || []).some((c) => access.companies.includes(c));
  return audienceOk && companyOk;
}

export default async function (req) {
  try {
    const base44 = createClientFromRequest(req);
    if (!(await base44.auth.isAuthenticated())) {
      return json({ error: 'Debes iniciar sesión.' }, 401);
    }
    const user = await base44.auth.me();
    const { action, id } = await req.json().catch(() => ({}));
    const access = await resolveAccess(base44, user);

    switch (action) {
      case 'me':
        return json({ access });

      case 'trainings': {
        const items = await base44.asServiceRole.entities.Training.filter({ is_active: true }, 'order', MAX_RECORDS);
        return json({ items: items.filter((t) => visibleTo(t, user, access)) });
      }

      case 'training': {
        if (typeof id !== 'string' || !id) return json({ error: 'Capacitación no válida.' }, 400);
        const [item] = await base44.asServiceRole.entities.Training.filter({ id });
        if (!item || !visibleTo(item, user, access)) return json({ error: 'Capacitación no encontrada.' }, 404);
        return json({ item });
      }

      case 'documents': {
        const items = await base44.asServiceRole.entities.Document.filter({ is_active: true }, '-created_date', MAX_RECORDS);
        return json({ items: items.filter((d) => visibleTo(d, user, access)) });
      }

      case 'news': {
        // Noticias publicadas de las empresas de la persona; sin empresas = para todas.
        const items = await base44.asServiceRole.entities.NewsPost.list('-created_date', MAX_RECORDS);
        const visible = items.filter((n) => {
          if (access.is_admin) return true;
          if (n.is_published === false) return false;
          const companies = n.companies || [];
          return companies.length === 0 || companies.some((c) => access.companies.includes(c));
        });
        return json({ items: visible });
      }

      default:
        return json({ error: 'Acción no válida.' }, 400);
    }
  } catch (error) {
    console.error('companyContent:', error.message);
    return json({ error: 'No se pudo cargar el contenido.' }, 500);
  }
}
