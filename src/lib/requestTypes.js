// Catálogo de tipos de solicitud (permisos, licencias, incapacidades...).
// Los valores antiguos (dia_libre, horas_extra, asistencia_medica, falta_justificada,
// permiso_personal, otro) se conservan para que las solicitudes existentes sigan
// mostrándose bien. Si se agrega un tipo aquí, agrégalo también al enum de
// base44/entities/Request.jsonc y a REQUEST_TYPES de base44/functions/requestNotify.

export const REQUEST_GROUPS = [
  { value: 'salud', label: 'Salud' },
  { value: 'licencias', label: 'Licencias' },
  { value: 'descanso', label: 'Vacaciones y descansos' },
  { value: 'permisos', label: 'Permisos' },
  { value: 'otros', label: 'Otros' },
];

export const REQUEST_TYPES = [
  // Salud
  { value: 'incapacidad', group: 'salud', label: 'Incapacidad médica', hint: 'Adjunta la incapacidad expedida por la EPS o el médico.' },
  { value: 'incapacidad_laboral', group: 'salud', label: 'Incapacidad por accidente de trabajo', hint: 'Adjunta la incapacidad y el reporte del accidente (ARL).' },
  { value: 'asistencia_medica', group: 'salud', label: 'Cita médica u odontológica', hint: 'Adjunta la cita o la constancia de asistencia.' },
  { value: 'acompanamiento_medico', group: 'salud', label: 'Acompañamiento médico a un familiar', hint: 'Adjunta la constancia de la cita o atención.' },

  // Licencias
  { value: 'licencia_maternidad', group: 'licencias', label: 'Licencia de maternidad', hint: 'Adjunta el certificado médico o el registro de nacimiento.' },
  { value: 'licencia_paternidad', group: 'licencias', label: 'Licencia de paternidad', hint: 'Adjunta el registro civil de nacimiento.' },
  { value: 'licencia_luto', group: 'licencias', label: 'Licencia por luto', hint: 'Adjunta el certificado de defunción.' },
  { value: 'calamidad_domestica', group: 'licencias', label: 'Calamidad doméstica', hint: 'Describe la situación; adjunta soporte si lo tienes.' },
  { value: 'licencia_no_remunerada', group: 'licencias', label: 'Licencia no remunerada' },

  // Vacaciones y descansos
  { value: 'vacaciones', group: 'descanso', label: 'Vacaciones' },
  { value: 'dia_libre', group: 'descanso', label: 'Día libre / compensatorio' },
  { value: 'dia_cumpleanos', group: 'descanso', label: 'Día de cumpleaños' },

  // Permisos
  { value: 'permiso_personal', group: 'permisos', label: 'Permiso personal' },
  { value: 'votaciones', group: 'permisos', label: 'Votaciones (descanso compensatorio)', hint: 'Adjunta el certificado electoral.' },
  { value: 'jurado_votacion', group: 'permisos', label: 'Jurado de votación', hint: 'Adjunta la designación o el certificado de jurado.' },
  { value: 'diligencia_judicial', group: 'permisos', label: 'Citación judicial o legal', hint: 'Adjunta la citación.' },
  { value: 'estudio', group: 'permisos', label: 'Estudio o examen académico', hint: 'Adjunta la constancia de la institución.' },
  { value: 'matrimonio', group: 'permisos', label: 'Matrimonio' },
  { value: 'tramite_personal', group: 'permisos', label: 'Trámite personal (banco, notaría, documentos)' },

  // Otros
  { value: 'horas_extra', group: 'otros', label: 'Horas extra' },
  { value: 'falta_justificada', group: 'otros', label: 'Falta justificada', hint: 'Adjunta el soporte que justifica la ausencia.' },
  { value: 'otro', group: 'otros', label: 'Otro' },
];

const byValue = Object.fromEntries(REQUEST_TYPES.map((t) => [t.value, t]));

export const requestTypeLabel = (value) => byValue[value]?.label || value || '—';
export const requestTypeHint = (value) => byValue[value]?.hint || '';
export const requestTypeGroup = (value) => byValue[value]?.group || 'otros';
export const requestGroupLabel = (group) => REQUEST_GROUPS.find((g) => g.value === group)?.label || group;

// Filtro de la lista: 'all', 'group:<grupo>' o el valor de un tipo.
export function matchesRequestFilter(request, filter) {
  if (!filter || filter === 'all') return true;
  if (filter.startsWith('group:')) return requestTypeGroup(request.request_type) === filter.slice(6);
  return request.request_type === filter;
}
