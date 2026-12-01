// Empresas del grupo. El valor se guarda en CompanyAccess.companies y en el
// campo `companies` de Training y Document.
export const COMPANIES = [
  { value: 'arcfire', label: 'Arcfire', logo: '/logos/arcfire.png' },
  { value: 'wetracking', label: 'WeTracking', logo: '/logos/wetracking.png' },
  { value: 'tso', label: 'TSO SAS', logo: '/logos/tso.jpg' },
];

export const COMPANY_IDS = COMPANIES.map((c) => c.value);

// Nivel de acceso de cada persona y cuántas empresas puede tener asignadas.
export const ACCESS_LEVELS = [
  { value: 'empresa', label: 'Empleado / su empresa', min: 1, max: 1 },
  { value: 'mixto', label: 'Empleado mixto (2 o 3 empresas)', min: 2, max: 3 },
  { value: 'administrativo', label: 'Administrativo (todas las empresas)', min: 3, max: 3 },
];

export const companyLabel = (value) => COMPANIES.find((c) => c.value === value)?.label || value;
export const accessLevelLabel = (value) => ACCESS_LEVELS.find((l) => l.value === value)?.label || 'Sin asignar';

// Valida una combinación nivel + empresas. Devuelve un mensaje de error o null.
// La misma regla se aplica en el servidor (función companyContent).
export function validateAccess(accessLevel, companies) {
  const level = ACCESS_LEVELS.find((l) => l.value === accessLevel);
  if (!level) return 'Selecciona un nivel de acceso.';
  const unique = [...new Set(companies || [])].filter((c) => COMPANY_IDS.includes(c));
  if (unique.length < level.min || unique.length > level.max) {
    return level.min === level.max
      ? `El nivel "${level.label}" requiere exactamente ${level.min} empresa(s).`
      : `El nivel "${level.label}" requiere entre ${level.min} y ${level.max} empresas.`;
  }
  return null;
}
