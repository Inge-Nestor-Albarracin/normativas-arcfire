import React, { useState, useEffect, useCallback } from 'react';
import { base44 } from '@/api/base44Client';
import { fetchCompanyTraining } from '@/api/companyContent';
import { startTraining, sendTrainingHeartbeat, completeTimedVideo, completeTrainingForm } from '@/api/trainingProgress';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { 
  ArrowLeft, 
  Play, 
  FileText, 
  CheckCircle2, 
  ExternalLink,
  Clock,
  Timer
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { createPageUrl } from '@/utils';
import VideoPlayer from '@/components/training/VideoPlayer';
import ChecklistItem from '@/components/training/ChecklistItem';
import { toast } from 'sonner';
import { formatDuration } from '@/lib/video';

const categoryLabels = {
  induccion: 'Inducción',
  seguridad: 'Seguridad',
  calidad: 'Calidad',
  procesos: 'Procesos',
  herramientas: 'Herramientas',
  normativas: 'Normativas'
};

export default function TrainingDetail() {
  const urlParams = new URLSearchParams(window.location.search);
  const trainingId = urlParams.get('id');
  const queryClient = useQueryClient();
  
  const [user, setUser] = useState(null);

  useEffect(() => {
    const loadUser = async () => {
      const currentUser = await base44.auth.me();
      setUser(currentUser);
    };
    loadUser();
  }, []);

  const { data: training, isLoading } = useQuery({
    queryKey: ['training', trainingId],
    // El servidor solo la devuelve si pertenece a una empresa de la persona.
    queryFn: () => fetchCompanyTraining(trainingId),
    enabled: !!trainingId
  });

  // Al abrir la capacitación el servidor crea (o devuelve) el avance y abre su reloj.
  const progressKey = ['training-progress', user?.email, trainingId];
  const { data: progressData, isError: progressError } = useQuery({
    queryKey: progressKey,
    queryFn: () => startTraining(trainingId),
    enabled: !!user?.email && !!trainingId && !!training,
    staleTime: Infinity,
    refetchOnWindowFocus: false,
  });

  const applyProgress = useCallback((progress) => {
    if (!progress) return;
    const wasCompleted = queryClient.getQueryData(progressKey)?.video_completed;
    queryClient.setQueryData(progressKey, progress);
    queryClient.invalidateQueries({ queryKey: ['progress'] });
    if (progress.video_completed && !wasCompleted) toast.success('¡Video completado!');
  }, [queryClient, user?.email, trainingId]);

  const handleHeartbeat = useCallback((beat) => {
    sendTrainingHeartbeat(trainingId, beat).then(applyProgress).catch((error) => {
      console.error('trainingProgress heartbeat:', error);
    });
  }, [trainingId, applyProgress]);

  const timedCompleteMutation = useMutation({
    mutationFn: () => completeTimedVideo(trainingId),
    onSuccess: applyProgress,
    onError: (error) => {
      toast.error(error.remainingSeconds
        ? `Aún no termina el tiempo del video. Faltan ${formatDuration(error.remainingSeconds)}.`
        : error.message);
    }
  });

  const formMutation = useMutation({
    mutationFn: () => completeTrainingForm(trainingId),
    onSuccess: (progress) => { applyProgress(progress); toast.success('¡Capacitación completada!'); },
    onError: (error) => toast.error(error.message)
  });

  if ((!isLoading && !training) || progressError) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center gap-4 text-center px-4">
        <p className="text-slate-600">No se pudo abrir esta capacitación o no está disponible para ti.</p>
        <Link to={createPageUrl('Home')} className="text-red-600 hover:underline">Volver a capacitaciones</Link>
      </div>
    );
  }

  if (isLoading || !training || !progressData) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600"></div>
      </div>
    );
  }

  const videoCompleted = progressData?.video_completed || false;
  const formSubmitted = progressData?.form_submitted || false;
  const fullyCompleted = !!progressData.fully_completed;

  return (
    <div className="min-h-screen bg-gradient-to-br from-gray-50 to-gray-100">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {/* Header */}
        <div className="mb-6">
          <Link 
            to={createPageUrl('Home')}
            className="inline-flex items-center gap-2 text-slate-600 hover:text-slate-900 transition-colors mb-4"
          >
            <ArrowLeft className="w-4 h-4" />
            Volver a capacitaciones
          </Link>
          
          <div className="flex flex-col md:flex-row md:items-start md:justify-between gap-4">
            <div>
              <div className="flex items-center gap-2 mb-2">
                <Badge variant="outline" className="capitalize">
                  {categoryLabels[training.category] || training.category}
                </Badge>
                {training.is_mandatory && (
                  <Badge className="bg-red-100 text-red-700 border-red-200">
                    Obligatorio
                  </Badge>
                )}
                {fullyCompleted && (
                  <Badge className="bg-emerald-100 text-emerald-700 border-emerald-200">
                    <CheckCircle2 className="w-3 h-3 mr-1" />
                    Completado
                  </Badge>
                )}
              </div>
              <h1 className="text-2xl md:text-3xl font-bold text-slate-900">
                {training.title}
              </h1>
              {training.duration_minutes && (
                <p className="text-slate-500 mt-2 flex items-center gap-1">
                  <Clock className="w-4 h-4" />
                  Duración: {training.duration_minutes} minutos
                </p>
              )}
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          {/* Video Section */}
          <div className="lg:col-span-2 space-y-6">
            <Card className="border-0 shadow-lg overflow-hidden">
              <CardContent className="p-0">
                <VideoPlayer
                  videoUrl={training.video_url}
                  initialWatched={progressData.watched_seconds || 0}
                  initialMaxPosition={progressData.max_position || 0}
                  durationHint={progressData.video_duration_seconds}
                  isCompleted={videoCompleted}
                  onHeartbeat={handleHeartbeat}
                />
              </CardContent>
            </Card>

            {training.description && (
              <Card className="border-0 shadow-sm">
                <CardHeader>
                  <CardTitle className="text-lg">Descripción</CardTitle>
                </CardHeader>
                <CardContent>
                  <p className="text-slate-600 whitespace-pre-line">{training.description}</p>
                </CardContent>
              </Card>
            )}

            {!progressData.trackable && !videoCompleted && (
              <Card className="border-amber-200 bg-amber-50">
                <CardContent className="py-4">
                  <div className="flex items-start gap-3">
                    <Timer className="w-5 h-5 text-amber-600 flex-shrink-0 mt-0.5" />
                    <div>
                      <p className="font-medium text-amber-800">Este video no informa tu avance</p>
                      <p className="text-sm text-amber-700 mt-1">
                        Podrás marcarlo como visto cuando haya pasado su duración
                        {progressData.video_duration_seconds ? ` (${formatDuration(progressData.video_duration_seconds)})` : ''} desde que abriste la capacitación.
                      </p>
                      <Button
                        size="sm"
                        variant="outline"
                        className="mt-3 border-amber-300 text-amber-700 hover:bg-amber-100"
                        onClick={() => timedCompleteMutation.mutate()}
                        disabled={timedCompleteMutation.isPending}
                      >
                        <CheckCircle2 className="w-4 h-4 mr-2" />
                        Marcar video como visto
                      </Button>
                    </div>
                  </div>
                </CardContent>
              </Card>
            )}
          </div>

          {/* Sidebar */}
          <div className="space-y-6">
            {/* Checklist */}
            <Card className="border-0 shadow-lg sticky top-8">
              <CardHeader className="pb-4">
                <CardTitle className="text-lg flex items-center gap-2">
                  <FileText className="w-5 h-5 text-blue-600" />
                  Checklist de cumplimiento
                </CardTitle>
                <p className="text-sm text-slate-500">
                  Completa ambos pasos para registrar la evidencia
                </p>
              </CardHeader>
              <CardContent className="space-y-3">
                <ChecklistItem
                  label="Ver video (90% mínimo)"
                  completed={videoCompleted}
                  inProgress={progressData?.video_progress > 0 && !videoCompleted}
                  date={progressData?.video_completed_date}
                />
                <ChecklistItem
                  label="Completar encuesta"
                  completed={formSubmitted}
                  date={progressData?.form_submitted_date}
                />

                {/* Form Action */}
                {training.form_url && (
                  <div className="pt-4 space-y-3">
                    {!videoCompleted ? (
                      <div className="p-3 rounded-lg bg-slate-100 text-slate-600 text-sm text-center">
                        Debes completar el video primero
                      </div>
                    ) : !formSubmitted ? (
                      <>
                        <a
                          href={training.form_url?.startsWith('http') ? training.form_url : `https://${training.form_url}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center justify-center gap-2 w-full h-9 px-4 py-2 rounded-[10px] text-sm font-semibold bg-red-600 text-white hover:bg-red-700 transition-all active:scale-[0.97] shadow"
                        >
                          <ExternalLink className="w-4 h-4" />
                          Ir a la encuesta
                        </a>
                        <Button
                          variant="outline"
                          className="w-full"
                          onClick={() => formMutation.mutate()}
                          disabled={formMutation.isPending}
                        >
                          <CheckCircle2 className="w-4 h-4 mr-2" />
                          Ya completé la encuesta
                        </Button>
                      </>
                    ) : (
                      <div className="p-4 rounded-lg bg-emerald-50 text-center">
                        <CheckCircle2 className="w-8 h-8 text-emerald-500 mx-auto mb-2" />
                        <p className="font-medium text-emerald-700">¡Capacitación completada!</p>
                        <p className="text-sm text-emerald-600 mt-1">
                          Tu evidencia ha sido registrada
                        </p>
                      </div>
                    )}
                  </div>
                )}
              </CardContent>
            </Card>

            {/* Progreso actual */}
            {progressData && (
              <Card className="border-0 shadow-sm">
                <CardContent className="py-4">
                  <div className="text-sm text-slate-500 space-y-2">
                    <p>
                      <span className="font-medium">Progreso video:</span>{' '}
                      {Math.round(progressData.video_progress || 0)}%
                    </p>
                    <p>
                      <span className="font-medium">Tiempo visto:</span>{' '}
                      {formatDuration(progressData.watched_seconds)}
                    </p>
                    {progressData.last_watched && (
                      <p>
                        <span className="font-medium">Última actividad:</span>{' '}
                        {new Date(progressData.last_watched).toLocaleDateString('es-ES', {
                          day: 'numeric',
                          month: 'short',
                          hour: '2-digit',
                          minute: '2-digit'
                        })}
                      </p>
                    )}
                  </div>
                </CardContent>
              </Card>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}