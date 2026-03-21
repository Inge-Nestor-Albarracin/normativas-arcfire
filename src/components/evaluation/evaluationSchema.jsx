// Módulos e ítems del formato de evaluación de desempeño
// Escala: 1 al 5 por ítem
// Score final = (suma de puntuaciones del jefe) / (cantidad de ítems * 5) * 100

export const EVALUATION_MODULES = [
  {
    id: "conocimiento_trabajo",
    title: "1. Conocimiento del Trabajo",
    description: "Nivel de conocimiento y dominio de las responsabilidades del cargo",
    items: [
      { id: "kt_1", label: "Domina las funciones y responsabilidades de su cargo" },
      { id: "kt_2", label: "Aplica correctamente los procedimientos y normas establecidas" },
      { id: "kt_3", label: "Se actualiza constantemente en temas relacionados con su área" },
      { id: "kt_4", label: "Resuelve problemas técnicos con eficiencia" }
    ]
  },
  {
    id: "calidad_trabajo",
    title: "2. Calidad del Trabajo",
    description: "Precisión, orden y presentación de los resultados",
    items: [
      { id: "ct_1", label: "Realiza su trabajo con exactitud y atención al detalle" },
      { id: "ct_2", label: "Entrega resultados que cumplen con los estándares de calidad" },
      { id: "ct_3", label: "Minimiza errores y los corrige oportunamente" },
      { id: "ct_4", label: "Presenta informes y documentos de forma organizada y clara" }
    ]
  },
  {
    id: "productividad",
    title: "3. Productividad y Cumplimiento",
    description: "Rendimiento y cumplimiento de objetivos y plazos",
    items: [
      { id: "pr_1", label: "Cumple con las metas y objetivos asignados en el período" },
      { id: "pr_2", label: "Entrega su trabajo dentro de los plazos establecidos" },
      { id: "pr_3", label: "Administra eficientemente su tiempo y recursos" },
      { id: "pr_4", label: "Mantiene un ritmo de trabajo constante y productivo" }
    ]
  },
  {
    id: "relaciones_interpersonales",
    title: "4. Relaciones Interpersonales",
    description: "Comunicación, trabajo en equipo y clima laboral",
    items: [
      { id: "ri_1", label: "Se comunica de forma efectiva con sus compañeros y superiores" },
      { id: "ri_2", label: "Colabora activamente con el equipo de trabajo" },
      { id: "ri_3", label: "Mantiene relaciones respetuosas y profesionales" },
      { id: "ri_4", label: "Contribuye a un buen clima laboral" }
    ]
  },
  {
    id: "iniciativa_creatividad",
    title: "5. Iniciativa y Creatividad",
    description: "Proactividad, innovación y aporte de ideas",
    items: [
      { id: "ic_1", label: "Propone ideas y soluciones para mejorar procesos" },
      { id: "ic_2", label: "Actúa proactivamente ante situaciones sin esperar instrucciones" },
      { id: "ic_3", label: "Identifica oportunidades de mejora en su área" },
      { id: "ic_4", label: "Se adapta con facilidad a cambios y nuevas situaciones" }
    ]
  },
  {
    id: "compromiso_responsabilidad",
    title: "6. Compromiso y Responsabilidad",
    description: "Puntualidad, asistencia y sentido de responsabilidad",
    items: [
      { id: "cr_1", label: "Cumple con los horarios y normas de asistencia" },
      { id: "cr_2", label: "Asume responsabilidad por sus resultados y errores" },
      { id: "cr_3", label: "Demuestra compromiso con los objetivos de la organización" },
      { id: "cr_4", label: "Cuida los recursos y bienes de la empresa" }
    ]
  },
  {
    id: "atencion_cliente",
    title: "7. Atención al Cliente (Interno / Externo)",
    description: "Servicio y satisfacción del cliente o usuarios internos",
    items: [
      { id: "ac_1", label: "Atiende las solicitudes con amabilidad y oportunidad" },
      { id: "ac_2", label: "Comprende y resuelve las necesidades del cliente" },
      { id: "ac_3", label: "Mantiene una actitud de servicio positiva" },
      { id: "ac_4", label: "Genera confianza y satisfacción en los usuarios" }
    ]
  },
  {
    id: "cumplimiento_sg",
    title: "8. Cumplimiento del SG-HSEQ",
    description: "Adherencia al sistema de gestión de seguridad, salud y calidad",
    items: [
      { id: "sg_1", label: "Conoce y aplica las normas de seguridad y salud en el trabajo" },
      { id: "sg_2", label: "Participa activamente en las capacitaciones del SG-HSEQ" },
      { id: "sg_3", label: "Reporta oportunamente incidentes, riesgos o no conformidades" },
      { id: "sg_4", label: "Cumple con los documentos y registros del sistema de gestión" }
    ]
  }
];

export const TOTAL_ITEMS = EVALUATION_MODULES.reduce((sum, mod) => sum + mod.items.length, 0);
export const MAX_SCORE = TOTAL_ITEMS * 5;

export function calculateScore(scores) {
  if (!scores) return 0;
  const parsed = typeof scores === 'string' ? JSON.parse(scores) : scores;
  const total = Object.values(parsed).reduce((sum, v) => sum + (Number(v) || 0), 0);
  return Math.round((total / MAX_SCORE) * 100);
}

export function getScoreLevel(pct) {
  if (pct >= 80) return { label: 'Excelente', color: 'text-green-600', bg: 'bg-green-50 border-green-200', bar: 'bg-green-500' };
  if (pct >= 60) return { label: 'Bueno - Mejorar algunos puntos', color: 'text-amber-600', bg: 'bg-amber-50 border-amber-200', bar: 'bg-amber-500' };
  return { label: 'Requiere Plan de Acción', color: 'text-red-600', bg: 'bg-red-50 border-red-200', bar: 'bg-red-500' };
}

export function getModuleScore(moduleId, scores) {
  if (!scores) return 0;
  const parsed = typeof scores === 'string' ? JSON.parse(scores) : scores;
  const mod = EVALUATION_MODULES.find(m => m.id === moduleId);
  if (!mod) return 0;
  const total = mod.items.reduce((sum, item) => sum + (Number(parsed[item.id]) || 0), 0);
  return Math.round((total / (mod.items.length * 5)) * 100);
}