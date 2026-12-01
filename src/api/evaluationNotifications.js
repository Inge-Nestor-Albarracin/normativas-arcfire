import { base44 } from '@/api/base44Client';
import { toast } from 'sonner';

// Pide al servidor que envíe el aviso por correo del estado actual de una evaluación.
// Un fallo del correo no deshace la evaluación guardada: solo se avisa en pantalla.
export async function notifyEvaluation(evaluationId, event) {
  try {
    const { data } = await base44.functions.invoke('evaluationNotify', { evaluation_id: evaluationId, event });
    if (data?.failed > 0) {
      toast.warning('Se guardó, pero algunos correos de aviso no se pudieron enviar.');
    }
    return data;
  } catch (error) {
    console.error('evaluationNotify:', error);
    toast.warning('Se guardó, pero no se pudo enviar el correo de aviso.');
    return null;
  }
}
