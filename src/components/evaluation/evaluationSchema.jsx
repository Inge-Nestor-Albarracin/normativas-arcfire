// Módulos e ítems del formato de evaluación de desempeño (versión 2026)
// Escala: 1 al 5 por ítem
// Score final = (suma de puntuaciones del jefe) / (cantidad de ítems * 5) * 100

export const EVALUATION_MODULES = [
  {
    id: "compromiso_organizacional",
    title: "1. Compromiso Organizacional",
    items: [
      { id: "co_1", label: "Demuestra en su comportamiento diario coherencia con los valores, principios, políticas internas y lineamientos éticos de la organización, tanto en su relación con compañeros como con clientes, proveedores y demás partes interesadas." },
      { id: "co_2", label: "Asume con responsabilidad las funciones asignadas, cumpliendo con los compromisos adquiridos, entregando resultados oportunos y asegurando la calidad de su trabajo." },
      { id: "co_3", label: "Cuida y hace uso eficiente de los recursos de la compañía (materiales, equipos, tiempo), evitando desperdicios y promoviendo la sostenibilidad organizacional." },
      { id: "co_4", label: "Mantiene una actitud positiva, respetuosa y colaborativa durante la jornada laboral, respondiendo de manera adecuada a las instrucciones, cambios y necesidades del equipo." },
      { id: "co_5", label: "Cumple de manera consistente con el horario laboral establecido, asistiendo puntualmente y gestionando de forma responsable sus ausencias o permisos." },
      { id: "co_6", label: "Identifica oportunidades de mejora en sus procesos y propone acciones concretas que contribuyan al desarrollo y crecimiento de la organización." }
    ]
  },
  {
    id: "orientacion_logro",
    title: "2. Orientación al Logro",
    items: [
      { id: "ol_1", label: "Cumple con los objetivos propuestos, contribuyendo al logro de las metas organizacionales establecidas para su área o proceso." },
      { id: "ol_2", label: "Ejecuta planes de acción que garanticen el ajuste de los objetivos a desarrollar y la consecución del objetivo final." },
      { id: "ol_3", label: "Asume su responsabilidad frente a los errores cometidos y toma medidas de ajuste con el objetivo de no volver a generar el reproceso." },
      { id: "ol_4", label: "Le gusta trabajar de manera autónoma, tiene claro las actividades, las prioridades y fechas de entrega sin necesidad que su líder genere alertas o recordatorios." },
      { id: "ol_5", label: "Actúa con velocidad y sentido de urgencia cuando se deben tomar decisiones importantes y responder a las necesidades de la compañía." },
      { id: "ol_6", label: "Cumple con los plazos pactados en la entrega de actividades y ejecución de sus funciones." }
    ]
  },
  {
    id: "inteligencia_analitica",
    title: "3. Inteligencia Analítica",
    items: [
      { id: "ia_1", label: "Identifica a tiempo problemas o posibles errores relacionados con su área, los comunica y toma medidas, con el fin de evitar afectaciones en el desarrollo de sus procesos." },
      { id: "ia_2", label: "Tiene la capacidad y habilidad de analizar, organizar y ejecutar sus actividades, priorizando entre actividades urgentes e importantes." },
      { id: "ia_3", label: "Muestra interés por participar en las capacitaciones de procesos a su cargo con el fin de desarrollar las competencias de inteligencia analítica." },
      { id: "ia_4", label: "Tiene la capacidad analítica y argumentativa, trabajando con datos y/o hechos concretos; con el fin de crear espacios objetivos para el desarrollo de sus actividades." },
      { id: "ia_5", label: "Logra trazar los acontecimientos, las causas y consecuencias que llevaron a la generación de un problema y crea estrategias para que este no se repita." }
    ]
  },
  {
    id: "iniciativa",
    title: "4. Iniciativa",
    items: [
      { id: "in_1", label: "Permite anticiparse a los cambios externos e internos, promoviendo alternativas de acción." },
      { id: "in_2", label: "Actúa preventivamente creando oportunidades y evitando problemas potenciales." },
      { id: "in_3", label: "Tiene facilidad para encontrar soluciones a los problemas de manera preventiva; siendo proactivo y creativo." },
      { id: "in_4", label: "Es el referente para el equipo, en términos de tomar la iniciativa en situaciones que ameriten liderazgo." },
      { id: "in_5", label: "Hace propuestas novedosas y útiles para mejorar las condiciones y el trabajo de la organización." },
      { id: "in_6", label: "Es capaz de evaluar las principales consecuencias que puede generar una situación y proponer estrategias eficientes, acorde a la información recolectada." }
    ]
  },
  {
    id: "trabajo_equipo",
    title: "5. Habilidad para el Trabajo en Equipo",
    items: [
      { id: "te_1", label: "Construye redes de comunicación fluida entre los miembros de la organización a fin de facilitar la circulación de la información y del conocimiento." },
      { id: "te_2", label: "Reconoce en los miembros de su equipo las habilidades y la contribución que puede desarrollar en los procesos." },
      { id: "te_3", label: "Promueve la integración y participación entre los miembros del equipo, creando espacios de participación colectiva." },
      { id: "te_4", label: "Se enfoca en la ejecución de tareas participativas con el fin de obtener resultados concretos." },
      { id: "te_5", label: "Valora la experticia y opinión de los demás antes de la toma de decisiones y/o ejecución de actividades." },
      { id: "te_6", label: "Tiene una actitud positiva durante la ejecución de las actividades en equipo y participa activamente, en los espacios de construcción de conocimiento." }
    ]
  },
  {
    id: "capacidad_organizacion",
    title: "6. Capacidad de Organización",
    items: [
      { id: "ca_1", label: "Organiza su trabajo y lo hace con base en su planificación." },
      { id: "ca_2", label: "Es ordenado y establece con claridad actividades, procedimientos y metas." },
      { id: "ca_3", label: "Cumple y hace que se cumplan los procedimientos estableciendo medidas para mantener el orden en el trabajo." },
      { id: "ca_4", label: "Desarrolla sistemas y métodos de trabajo centrados en el orden, con el fin de mejorar la calidad de los resultados." }
    ]
  },
  {
    id: "aspectos_hseq",
    title: "7. Aspectos HSEQ",
    items: [
      { id: "hseq_1", label: "Participa activamente en las capacitaciones y demás actividades HSEQ." },
      { id: "hseq_2", label: "Hace uso adecuado y oportuno de los formatos y documentos establecidos en su proceso u otros procesos." },
      { id: "hseq_3", label: "Cumple las políticas de la organización y procedimientos establecidos en su proceso." },
      { id: "hseq_4", label: "Usa adecuadamente sus elementos de protección personal y herramientas de trabajo." },
      { id: "hseq_5", label: "Realiza activamente pausas activas." },
      { id: "hseq_6", label: "Contribuye a la mejora del medio ambiente a través del manejo adecuado de los residuos." }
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

export function getModuleAverage(moduleId, scores) {
  if (!scores) return 0;
  const parsed = typeof scores === 'string' ? JSON.parse(scores) : scores;
  const mod = EVALUATION_MODULES.find(m => m.id === moduleId);
  if (!mod) return 0;
  const total = mod.items.reduce((sum, item) => sum + (Number(parsed[item.id]) || 0), 0);
  return (total / mod.items.length).toFixed(2);
}