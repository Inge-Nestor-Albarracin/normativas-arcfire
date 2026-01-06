import React, { useState, useRef, useEffect } from 'react';
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { CheckCircle2, Play, Pause, Volume2, VolumeX, Maximize, RotateCcw } from 'lucide-react';
import { cn } from "@/lib/utils";

export default function VideoPlayer({ 
  videoUrl, 
  onProgressUpdate, 
  onComplete,
  initialProgress = 0,
  isCompleted = false 
}) {
  const videoRef = useRef(null);
  const containerRef = useRef(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [progress, setProgress] = useState(initialProgress);
  const [maxProgress, setMaxProgress] = useState(initialProgress);
  const [isMuted, setIsMuted] = useState(false);
  const [showControls, setShowControls] = useState(true);
  const [completed, setCompleted] = useState(isCompleted);

  // Detectar tipo de video
  const getVideoType = (url) => {
    if (url?.includes('youtube.com') || url?.includes('youtu.be')) return 'youtube';
    if (url?.includes('vimeo.com')) return 'vimeo';
    return 'direct';
  };

  const videoType = getVideoType(videoUrl);

  // Extraer ID de YouTube
  const getYouTubeId = (url) => {
    const match = url?.match(/(?:youtu\.be\/|youtube\.com\/(?:embed\/|v\/|watch\?v=|watch\?.+&v=))([^&?]+)/);
    return match ? match[1] : null;
  };

  // Extraer ID de Vimeo
  const getVimeoId = (url) => {
    const match = url?.match(/vimeo\.com\/(?:video\/)?(\d+)/);
    return match ? match[1] : null;
  };

  useEffect(() => {
    if (videoType === 'direct' && videoRef.current) {
      const video = videoRef.current;
      
      const handleTimeUpdate = () => {
        const currentProgress = (video.currentTime / video.duration) * 100;
        setProgress(currentProgress);
        
        if (currentProgress > maxProgress) {
          setMaxProgress(currentProgress);
          onProgressUpdate?.(currentProgress);
          
          if (currentProgress >= 90 && !completed) {
            setCompleted(true);
            onComplete?.();
          }
        }
      };

      video.addEventListener('timeupdate', handleTimeUpdate);
      return () => video.removeEventListener('timeupdate', handleTimeUpdate);
    }
  }, [videoType, maxProgress, completed, onProgressUpdate, onComplete]);

  const togglePlay = () => {
    if (videoRef.current) {
      if (isPlaying) {
        videoRef.current.pause();
      } else {
        videoRef.current.play();
      }
      setIsPlaying(!isPlaying);
    }
  };

  const toggleMute = () => {
    if (videoRef.current) {
      videoRef.current.muted = !isMuted;
      setIsMuted(!isMuted);
    }
  };

  const toggleFullscreen = () => {
    if (containerRef.current) {
      if (document.fullscreenElement) {
        document.exitFullscreen();
      } else {
        containerRef.current.requestFullscreen();
      }
    }
  };

  const restart = () => {
    if (videoRef.current) {
      videoRef.current.currentTime = 0;
      setProgress(0);
    }
  };

  // Renderizar según tipo de video
  if (videoType === 'youtube') {
    const youtubeId = getYouTubeId(videoUrl);
    return (
      <div ref={containerRef} className="relative rounded-xl overflow-hidden bg-black aspect-video">
        <iframe
          src={`https://www.youtube.com/embed/${youtubeId}?enablejsapi=1&rel=0`}
          className="w-full h-full"
          allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
          allowFullScreen
        />
        {completed && (
          <div className="absolute top-4 right-4 bg-emerald-500 text-white px-3 py-1.5 rounded-full flex items-center gap-2 text-sm font-medium shadow-lg">
            <CheckCircle2 className="w-4 h-4" />
            Completado
          </div>
        )}
        <div className="absolute bottom-0 left-0 right-0 p-4 bg-gradient-to-t from-black/80 to-transparent">
          <p className="text-white/80 text-xs mb-2">
            Marca como visto cuando hayas reproducido al menos el 90% del video
          </p>
          <Progress value={maxProgress} className="h-1.5 bg-white/20" />
        </div>
      </div>
    );
  }

  if (videoType === 'vimeo') {
    const vimeoId = getVimeoId(videoUrl);
    return (
      <div ref={containerRef} className="relative rounded-xl overflow-hidden bg-black aspect-video">
        <iframe
          src={`https://player.vimeo.com/video/${vimeoId}?title=0&byline=0&portrait=0`}
          className="w-full h-full"
          allow="autoplay; fullscreen; picture-in-picture"
          allowFullScreen
        />
        {completed && (
          <div className="absolute top-4 right-4 bg-emerald-500 text-white px-3 py-1.5 rounded-full flex items-center gap-2 text-sm font-medium shadow-lg">
            <CheckCircle2 className="w-4 h-4" />
            Completado
          </div>
        )}
      </div>
    );
  }

  // Video directo (MP4, etc.)
  return (
    <div 
      ref={containerRef}
      className="relative rounded-xl overflow-hidden bg-black aspect-video group"
      onMouseEnter={() => setShowControls(true)}
      onMouseLeave={() => setShowControls(false)}
    >
      <video
        ref={videoRef}
        src={videoUrl}
        className="w-full h-full object-contain"
        onClick={togglePlay}
      />
      
      {completed && (
        <div className="absolute top-4 right-4 bg-emerald-500 text-white px-3 py-1.5 rounded-full flex items-center gap-2 text-sm font-medium shadow-lg z-10">
          <CheckCircle2 className="w-4 h-4" />
          Completado
        </div>
      )}

      {/* Controles */}
      <div className={cn(
        "absolute bottom-0 left-0 right-0 p-4 bg-gradient-to-t from-black/80 to-transparent transition-opacity duration-300",
        showControls ? "opacity-100" : "opacity-0"
      )}>
        <Progress value={progress} className="h-1.5 mb-3 bg-white/20" />
        
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Button
              variant="ghost"
              size="icon"
              className="text-white hover:bg-white/20 h-8 w-8"
              onClick={togglePlay}
            >
              {isPlaying ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
            </Button>
            <Button
              variant="ghost"
              size="icon"
              className="text-white hover:bg-white/20 h-8 w-8"
              onClick={restart}
            >
              <RotateCcw className="w-4 h-4" />
            </Button>
            <Button
              variant="ghost"
              size="icon"
              className="text-white hover:bg-white/20 h-8 w-8"
              onClick={toggleMute}
            >
              {isMuted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
            </Button>
          </div>
          
          <div className="flex items-center gap-3">
            <span className="text-white/80 text-sm">{Math.round(maxProgress)}% visto</span>
            <Button
              variant="ghost"
              size="icon"
              className="text-white hover:bg-white/20 h-8 w-8"
              onClick={toggleFullscreen}
            >
              <Maximize className="w-4 h-4" />
            </Button>
          </div>
        </div>
      </div>

      {/* Overlay de play */}
      {!isPlaying && (
        <div 
          className="absolute inset-0 flex items-center justify-center cursor-pointer"
          onClick={togglePlay}
        >
          <div className="w-16 h-16 rounded-full bg-white/20 backdrop-blur-sm flex items-center justify-center hover:bg-white/30 transition-colors">
            <Play className="w-8 h-8 text-white ml-1" />
          </div>
        </div>
      )}
    </div>
  );
}