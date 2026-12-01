// Base44 SDK simulado: base de datos en memoria y bandeja de salida.
let seq = 1;
export const state = { db: {}, outbox: [], user: null, failEmail: false };
export function reset(db, user) {
  state.db = structuredClone(db);
  for (const rows of Object.values(state.db)) for (const r of rows) r.id ??= `id${seq++}`;
  state.outbox = []; state.user = user; state.failEmail = false;
}
const lower = (v) => String(v ?? '').toLowerCase();
function entity(name) {
  const rows = () => (state.db[name] ??= []);
  const match = (r, q) => Object.entries(q || {}).every(([k, v]) => r[k] === v);
  return {
    filter: async (q) => rows().filter((r) => match(r, q)).map((r) => structuredClone(r)),
    list: async () => rows().map((r) => structuredClone(r)),
    update: async (id, data) => { const r = rows().find((x) => x.id === id); if (!r) throw new Error('not found'); Object.assign(r, data); return structuredClone(r); },
    create: async (data) => { const r = { id: `id${seq++}`, created_date: new Date().toISOString(), ...data }; rows().push(r); return structuredClone(r); },
  };
}
const entities = new Proxy({}, { get: (_, name) => entity(name) });
const SendEmail = async (msg) => { if (state.failEmail) throw new Error('smtp down'); state.outbox.push(msg); return {}; };
export function createClientFromRequest() {
  return {
    auth: {
      isAuthenticated: async () => !!state.user,
      me: async () => { if (!state.user) throw new Error('401'); return structuredClone(state.user); },
    },
    entities,
    asServiceRole: { entities, integrations: { Core: { SendEmail } } },
    integrations: { Core: { SendEmail } },
  };
}
export { lower };
