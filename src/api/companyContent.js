import { base44 } from '@/api/base44Client';

// Cliente de la función companyContent (contenido filtrado por empresa).
const call = async (action, params = {}) => {
  const { data } = await base44.functions.invoke('companyContent', { action, ...params });
  return data;
};

export const fetchCompanyNews = async () => (await call('news')).items || [];

export const fetchMyCompanyAccess = async () => (await call('me')).access;
export const fetchCompanyTrainings = async () => (await call('trainings')).items || [];
export const fetchCompanyTraining = async (id) => {
  try {
    return (await call('training', { id })).item;
  } catch (error) {
    if (error?.response?.status === 404) return null;
    throw error;
  }
};
export const fetchCompanyDocuments = async () => (await call('documents')).items || [];
