// Módulos e ítems del formato de evaluación de desempeño (Versión 05 - 2026)
// Escala: 1 al 5 por ítem
// Score final = (suma de puntuaciones del jefe) / (cantidad de ítems * 5) * 100

export const EVALUATION_MODULES = [
  {
    id: "compromiso_organizacional",
    title: "1- Compromiso Organizacional",
    items: [
      { id: "co_1", label: "Demuestra en su comportamiento diario coherencia con los valores, principios, políticas internas y lineamientos éticos de la organización, tanto en su relación con compañeros como con clientes, proveedores y demás partes interesadas." },
      { id: "co_2", label: "Asume con responsabilidad las funciones asignadas, cumpliendo con los compromisos adquiridos, entregando resultados oportunos y asegurándose de que su trabajo cumpla con los estándares de calidad definidos por la empresa." },
      { id: "co_3", label: "Hace un uso adecuado, responsable y eficiente de los recursos físicos, tecnológicos, económicos y documentales de la organización, evitando desperdicios, daños o pérdidas." },
      { id: "co_4", label: "Mantiene una conducta ética, transparente y profesional en el desempeño de sus funciones, respetando la confidencialidad de la información y actuando con honestidad en todas las situaciones laborales." },
      { id: "co_5", label: "Muestra una actitud positiva, respetuosa y colaborativa frente a las instrucciones, cambios de proceso, retroalimentación de su líder y nuevas responsabilidades asignadas." },
      { id: "co_6", label: "Cumple de manera constante con los horarios laborales, normas de asistencia, puntualidad y políticas internas, reportando oportunamente cualquier novedad que afecte su jornada." }
    ]
  },
  {
    id: "orientacion_logro",
    title: "2.- Orientación al logro",
    items: [
      { id: "ol_1", label: "Cumple los objetivos, metas e indicadores asignados, alineando su trabajo diario con los resultados esperados por la organización." },
      { id: "ol_2", label: "Planifica, organiza y ejecuta acciones que le permiten avanzar de manera constante hacia el cumplimiento de sus metas y las de su proceso." },
      { id: "ol_3", label: "Reconoce sus errores, asume la responsabilidad de los mismos y aplica acciones correctivas para evitar que se repitan, contribuyendo a la mejora continua." },
      { id: "ol_4", label: "Trabaja de manera autónoma, demostrando claridad en sus funciones, manejo adecuado de prioridades y cumplimiento de fechas de entrega sin necesidad de supervisión constante." },
      { id: "ol_5", label: "Actúa con sentido de urgencia cuando se presentan situaciones críticas, imprevistos o requerimientos prioritarios, dando respuestas oportunas y efectivas." },
      { id: "ol_6", label: "Entrega sus actividades dentro de los plazos establecidos, manteniendo una adecuada calidad en sus resultados." }
    ]
  },
  {
    id: "inteligencia_analitica",
    title: "3.- Inteligencia Analítica",
    items: [
      { id: "ia_1", label: "Identifica de manera oportuna problemas, errores potenciales o desviaciones en su proceso, los comunica a tiempo y propone acciones para evitar impactos negativos en los resultados." },
      { id: "ia_2", label: "Analiza la información disponible antes de tomar decisiones, considerando datos, antecedentes, consecuencias y posibles escenarios." },
      { id: "ia_3", label: "Organiza sus actividades priorizando aquellas que son urgentes e importantes, demostrando criterio en la gestión del tiempo." },
      { id: "ia_4", label: "Sustenta sus decisiones y propuestas en hechos concretos, datos verificables y argumentos claros, evitando suposiciones o interpretaciones subjetivas." },
      { id: "ia_5", label: "Analiza las causas raíz de los problemas, identifica sus consecuencias y propone soluciones estructuradas para evitar su recurrencia." }
    ]
  },
  {
    id: "iniciativa",
    title: "4.- Iniciativa",
    items: [
      { id: "in_1", label: "Se anticipa a los cambios internos y externos que puedan afectar su proceso, proponiendo alternativas de acción antes de que se presenten problemas." },
      { id: "in_2", label: "Actúa de manera preventiva, identificando oportunidades de mejora y posibles riesgos, en lugar de limitarse a reaccionar cuando ocurren situaciones críticas." },
      { id: "in_3", label: "Propone soluciones creativas y prácticas frente a las dificultades que se presentan en su trabajo diario." },
      { id: "in_4", label: "Asume el liderazgo cuando la situación lo requiere, orientando al equipo y facilitando la toma de decisiones." },
      { id: "in_5", label: "Plantea ideas innovadoras que contribuyen a mejorar los procesos, el ambiente laboral o los resultados de la organización." },
      { id: "in_6", label: "Evalúa las posibles consecuencias de sus decisiones y acciones antes de ejecutarlas, considerando su impacto en personas, procesos y resultados." }
    ]
  },
  {
    id: "trabajo_equipo",
    title: "5.- Habilidad para el trabajo en equipo",
    items: [
      { id: "te_1", label: "Mantiene una comunicación clara, respetuosa y oportuna con los miembros de su equipo y otras áreas." },
      { id: "te_2", label: "Reconoce y valora las habilidades, conocimientos y aportes de los demás, promoviendo un ambiente de respeto." },
      { id: "te_3", label: "Fomenta la participación activa de los integrantes del equipo, generando espacios de colaboración y construcción colectiva." },
      { id: "te_4", label: "Colabora activamente en el cumplimiento de los objetivos comunes, priorizando el bienestar del equipo sobre los intereses individuales." },
      { id: "te_5", label: "Escucha y considera diferentes puntos de vista antes de tomar decisiones o ejecutar acciones." },
      { id: "te_6", label: "Mantiene una actitud positiva, solidaria y empática durante el trabajo en equipo, incluso en situaciones de presión." }
    ]
  },
  {
    id: "capacidad_organizacion",
    title: "6.- Capacidad de Organización",
    items: [
      { id: "cap_1", label: "Planifica sus actividades diarias, semanales y mensuales, asegurando el cumplimiento de sus responsabilidades." },
      { id: "cap_2", label: "Mantiene su espacio de trabajo ordenado, limpio y funcional, facilitando la eficiencia en sus tareas." },
      { id: "cap_3", label: "Cumple con los procedimientos, instructivos y lineamientos definidos para su proceso." },
      { id: "cap_4", label: "Establece prioridades claras, diferenciando entre actividades críticas y secundarias." },
      { id: "cap_5", label: "Realiza seguimiento a sus tareas hasta su cierre, verificando que los resultados cumplan con lo esperado." }
    ]
  },
  {
    id: "aspectos_hseq",
    title: "8.- Aspectos HSEQ",
    items: [
      { id: "hseq_1", label: "Participa activamente en las capacitaciones, charlas, campañas y actividades relacionadas con HSEQ." },
      { id: "hseq_2", label: "Cumple de manera constante con las políticas, procedimientos y requisitos del Sistema Integrado de Gestión." },
      { id: "hseq_3", label: "Utiliza de forma adecuada y permanente los elementos de protección personal asignados." },
      { id: "hseq_4", label: "Reporta oportunamente condiciones inseguras, actos inseguros, incidentes y oportunidades de mejora." },
      { id: "hseq_5", label: "Aplica buenas prácticas ambientales como separación de residuos, uso eficiente de recursos y orden." },
      { id: "hseq_6", label: "Practica el autocuidado, incluyendo pausas activas y hábitos saludables durante su jornada laboral." }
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
  return total / mod.items.length;
}