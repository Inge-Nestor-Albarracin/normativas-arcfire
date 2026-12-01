import React, { useEffect, useRef, useState } from 'react';
import { CheckCircle2, Lock } from 'lucide-react';
import { Progress } from "@/components/ui/progress";
import { videoKind, youTubeId, vimeoId, loadYouTubeApi, formatDuration } from '@/lib/video';

const HEARTBEAT_EVERY_MS = 15000;
const SKIP_TOLERANCE_SECONDS = 3;

// Reproductor con seguimiento real para YouTube y videos subidos.
// Solo cuenta el tiempo en que el video avanza a velocidad normal con la pestaña visible,
// y no deja adelantar más allá de lo ya visto hasta completar el video.
// El avance se envía al servidor (onHeartbeat), que es quien lo valida y guarda.
export default function VideoPlayer({
  videoUrl,
  initialWatched = 0,
  initialMaxPosition = 0,
  durationHint = null,
  isCompleted = false,
  onHeartbeat,
}) {
  const kind = videoKind(videoUrl);
  const videoRef = useRef(null);
  const ytHostRef = useRef(null);
  const ytPlayerRef = useRef(null);

  const watchedRef = useRef(initialWatched);
  const maxPositionRef = useRef(initialMaxPosition);
  const durationRef = useRef(durationHint);
  const playingRef = useRef(false);
  const lastTimeRef = useRef(null);
  const lastTickRef = useRef(Date.now());
  const lastSentRef = useRef(initialWatched);
  const completedRef = useRef(isCompleted);
  const heartbeatRef = useRef(onHeartbeat);
  const [watched, setWatched] = useState(initialWatched);
  const [duration, setDuration] = useState(durationHint);
  const [skipBlocked, setSkipBlocked] = useState(false);

  heartbeatRef.current = onHeartbeat;
  useEffect(() => { completedRef.current = isCompleted; }, [isCompleted]);
  useEffect(() => {
    // Datos del servidor al cargar o reanudar.
    if (initialWatched > watchedRef.current) { watchedRef.current = initialWatched; setWatched(initialWatched); }
    if (initialMaxPosition > maxPositionRef.current) maxPositionRef.current = initialMaxPosition;
  }, [initialWatched, initialMaxPosition]);
  useEffect(() => {
    if (durationHint > 0) { durationRef.current = durationHint; setDuration(durationHint); }
  }, [durationHint]);

  const getTime = () => (kind === 'youtube' ? ytPlayerRef.current?.getCurrentTime?.() : videoRef.current?.currentTime) ?? null;
  const seekTo = (t) => {
    if (kind === 'youtube') ytPlayerRef.current?.seekTo?.(t, true);
    else if (videoRef.current) videoRef.current.currentTime = t;
  };
  const readDuration = () => {
    const d = kind === 'youtube' ? ytPlayerRef.current?.getDuration?.() : videoRef.current?.duration;
    if (d > 0 && Number.isFinite(d) && !(durationRef.current > 0)) { durationRef.current = d; setDuration(d); }
  };

  const sendHeartbeat = () => {
    if (completedRef.current || !heartbeatRef.current) return;
    if (watchedRef.current - lastSentRef.current < 0.5) return;
    lastSentRef.current = watchedRef.current;
    heartbeatRef.current({
      watched_seconds: Math.round(watchedRef.current * 10) / 10,
      position: Math.round(maxPositionRef.current * 10) / 10,
      duration: durationRef.current || null,
    });
  };

  // Bloquea saltos hacia adelante mientras el video no esté completo.
  const guardSkip = (current) => {
    if (completedRef.current || current == null) return false;
    if (current > maxPositionRef.current + SKIP_TOLERANCE_SECONDS) {
      seekTo(maxPositionRef.current);
      lastTimeRef.current = maxPositionRef.current;
      setSkipBlocked(true);
      setTimeout(() => setSkipBlocked(false), 3000);
      return true;
    }
    return false;
  };

  // Reloj de seguimiento: una vez por segundo.
  useEffect(() => {
    if (kind !== 'youtube' && kind !== 'direct') return undefined;
    const tick = () => {
      const now = Date.now();
      const wall = (now - lastTickRef.current) / 1000;
      lastTickRef.current = now;
      const current = getTime();
      if (current == null) return;
      readDuration();
      if (!playingRef.current || document.hidden) { lastTimeRef.current = current; return; }
      if (guardSkip(current)) return;
      const previous = lastTimeRef.current ?? current;
      const delta = current - previous;
      lastTimeRef.current = current;
      // Avance normal: cuenta como máximo el tiempo real transcurrido (sin acelerar).
      if (delta > 0 && delta <= wall * 1.1 + 0.5) {
        const counted = Math.min(delta, wall * 1.05);
        watchedRef.current += counted;
        if (current > maxPositionRef.current) maxPositionRef.current = current;
        setWatched(watchedRef.current);
      }
    };
    const interval = setInterval(tick, 1000);
    const beat = setInterval(sendHeartbeat, HEARTBEAT_EVERY_MS);
    const onHidden = () => { if (document.hidden) sendHeartbeat(); };
    document.addEventListener('visibilitychange', onHidden);
    window.addEventListener('pagehide', sendHeartbeat);
    return () => {
      clearInterval(interval);
      clearInterval(beat);
      document.removeEventListener('visibilitychange', onHidden);
      window.removeEventListener('pagehide', sendHeartbeat);
      sendHeartbeat();
    };
  }, [kind, videoUrl]);

  // Reproductor de YouTube con la API oficial.
  useEffect(() => {
    if (kind !== 'youtube') return undefined;
    const id = youTubeId(videoUrl);
    if (!id || !ytHostRef.current) return undefined;
    let cancelled = false;
    const target = document.createElement('div');
    ytHostRef.current.appendChild(target);
    loadYouTubeApi().then((YT) => {
      if (cancelled) return;
      ytPlayerRef.current = new YT.Player(target, {
        videoId: id,
        width: '100%',
        height: '100%',
        playerVars: { rel: 0, modestbranding: 1, playsinline: 1, start: Math.floor(maxPositionRef.current) },
        events: {
          onReady: readDuration,
          onStateChange: (e) => {
            const playing = e.data === YT.PlayerState.PLAYING;
            if (playing && !playingRef.current) lastTimeRef.current = getTime();
            playingRef.current = playing;
            readDuration();
            if (!playing) sendHeartbeat();
          },
        },
      });
    }).catch(() => {});
    return () => {
      cancelled = true;
      playingRef.current = false;
      try { ytPlayerRef.current?.destroy(); } catch { /* ya destruido */ }
      ytPlayerRef.current = null;
      target.remove();
    };
  }, [kind, videoUrl]);

  const completedBadge = isCompleted && (
    <div className="absolute top-4 right-4 bg-emerald-500 text-white px-3 py-1.5 rounded-full flex items-center gap-2 text-sm font-medium shadow-lg z-10 pointer-events-none">
      <CheckCircle2 className="w-4 h-4" />
      Completado
    </div>
  );

  if (kind === 'vimeo' || kind === 'none') {
    return (
      <div className="relative rounded-xl overflow-hidden bg-black aspect-video">
        {kind === 'vimeo' && (
          <iframe
            src={`https://player.vimeo.com/video/${vimeoId(videoUrl)}?title=0&byline=0&portrait=0`}
            className="w-full h-full"
            allow="autoplay; fullscreen; picture-in-picture"
            allowFullScreen
            title="Video de la capacitación"
          />
        )}
        {completedBadge}
      </div>
    );
  }

  const pct = duration > 0 ? Math.min(100, (watched / duration) * 100) : 0;

  return (
    <div>
      <div className="relative rounded-xl overflow-hidden bg-black aspect-video">
        {kind === 'youtube' ? (
          <div ref={ytHostRef} className="w-full h-full [&_iframe]:w-full [&_iframe]:h-full" />
        ) : (
          <video
            ref={videoRef}
            src={videoUrl}
            className="w-full h-full object-contain"
            controls
            playsInline
            controlsList="nodownload noplaybackrate"
            disablePictureInPicture
            onLoadedMetadata={() => {
              readDuration();
              if (maxPositionRef.current > 0 && videoRef.current) videoRef.current.currentTime = maxPositionRef.current;
            }}
            onPlay={() => { playingRef.current = true; lastTimeRef.current = getTime(); }}
            onPause={() => { playingRef.current = false; sendHeartbeat(); }}
            onEnded={() => { playingRef.current = false; sendHeartbeat(); }}
            onSeeking={() => guardSkip(getTime())}
            onRateChange={() => { if (videoRef.current && videoRef.current.playbackRate > 1) videoRef.current.playbackRate = 1; }}
          />
        )}
        {completedBadge}
        {skipBlocked && (
          <div className="absolute bottom-16 left-1/2 -translate-x-1/2 bg-black/80 text-white text-sm px-3 py-2 rounded-lg flex items-center gap-2 z-10 pointer-events-none">
            <Lock className="w-4 h-4" />
            No puedes adelantar el video hasta completarlo
          </div>
        )}
      </div>
      {!isCompleted && (
        <div className="px-4 py-3 bg-slate-50 border-t border-slate-200">
          <div className="flex items-center justify-between text-sm text-slate-600 mb-2">
            <span>Tiempo visto: <strong>{formatDuration(watched)}</strong>{duration > 0 && <> de {formatDuration(duration)}</>}</span>
            <span>{Math.floor(pct)}% · se completa al 90%</span>
          </div>
          <Progress value={pct} className="h-1.5" />
        </div>
      )}
    </div>
  );
}
