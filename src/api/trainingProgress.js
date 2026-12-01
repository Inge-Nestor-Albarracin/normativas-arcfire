import { base44 } from '@/api/base44Client';

// El avance en capacitaciones lo registra y valida el servidor (función trainingProgress).
async function call(action, trainingId, extra = {}) {
  try {
    const { data } = await base44.functions.invoke('trainingProgress', { action, training_id: trainingId, ...extra });
    return data.progress;
  } catch (error) {
    const message = error?.response?.data?.error;
    const wrapped = new Error(message || 'No se pudo registrar el avance.');
    wrapped.remainingSeconds = error?.response?.data?.remaining_seconds;
    throw wrapped;
  }
}

export const startTraining = (trainingId) => call('start', trainingId);
export const sendTrainingHeartbeat = (trainingId, beat) => call('heartbeat', trainingId, beat);
export const completeTimedVideo = (trainingId) => call('complete_timed', trainingId);
export const completeTrainingForm = (trainingId) => call('complete_form', trainingId);
