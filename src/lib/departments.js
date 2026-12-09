// Departamentos de las personas (campo User.department).
// Gestión Humana es personal administrativo con permiso para publicar noticias:
// para capacitaciones, documentos y evaluaciones se trata como "administrativo".

export const DEPARTMENT_LABELS = {
  administrativo: 'Administrativo',
  operativo: 'Operativo',
  jefe_directo: 'Jefe directo',
  contable: 'Contable',
  gestion_humana: 'Gestión Humana',
};

export const departmentLabel = (value) => DEPARTMENT_LABELS[value] || value || 'Sin asignar';

// Departamento que se usa para el público objetivo (administrativo / operativo / todos).
export const audienceDepartment = (value) => (value === 'gestion_humana' ? 'administrativo' : value);

// Departamentos que reciben evaluación de desempeño.
export const EVALUATED_DEPARTMENTS = ['administrativo', 'operativo', 'gestion_humana'];
export const isEvaluatedDepartment = (value) => EVALUATED_DEPARTMENTS.includes(value);
