// Utilidades de video compartidas por el reproductor y el formulario de capacitaciones.

export function videoKind(url) {
  const u = String(url || '');
  if (/youtube\.com|youtu\.be/.test(u)) return 'youtube';
  if (/vimeo\.com/.test(u)) return 'vimeo';
  return u ? 'direct' : 'none';
}

export function youTubeId(url) {
  const match = String(url || '').match(/(?:youtu\.be\/|youtube\.com\/(?:embed\/|v\/|shorts\/|live\/|watch\?v=|watch\?.+&v=))([\w-]{6,})/);
  return match ? match[1] : null;
}

export function vimeoId(url) {
  const match = String(url || '').match(/vimeo\.com\/(?:video\/)?(\d+)/);
  return match ? match[1] : null;
}

export function formatDuration(totalSeconds) {
  const s = Math.max(0, Math.round(totalSeconds || 0));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = String(s % 60).padStart(2, '0');
  return h ? `${h}:${String(m).padStart(2, '0')}:${sec}` : `${m}:${sec}`;
}

// Carga una sola vez la API oficial de YouTube (IFrame Player API).
let youTubeApi;
export function loadYouTubeApi() {
  if (window.YT?.Player) return Promise.resolve(window.YT);
  if (!youTubeApi) {
    youTubeApi = new Promise((resolve, reject) => {
      const previous = window.onYouTubeIframeAPIReady;
      window.onYouTubeIframeAPIReady = () => {
        previous?.();
        resolve(window.YT);
      };
      const script = document.createElement('script');
      script.src = 'https://www.youtube.com/iframe_api';
      script.async = true;
      script.onerror = () => {
        youTubeApi = undefined;
        reject(new Error('No se pudo cargar YouTube'));
      };
      document.head.appendChild(script);
    });
  }
  return youTubeApi;
}

// Duración de un video en segundos (YouTube o archivo directo). null si no se puede saber.
export async function detectVideoDuration(url) {
  const kind = videoKind(url);
  if (kind === 'direct') {
    return new Promise((resolve) => {
      const video = document.createElement('video');
      video.preload = 'metadata';
      const done = (value) => { video.removeAttribute('src'); video.load(); resolve(value); };
      video.onloadedmetadata = () => done(Number.isFinite(video.duration) ? video.duration : null);
      video.onerror = () => done(null);
      setTimeout(() => done(null), 15000);
      video.src = url;
    });
  }
  if (kind === 'youtube') {
    const id = youTubeId(url);
    if (!id) return null;
    const YT = await loadYouTubeApi().catch(() => null);
    if (!YT) return null;
    return new Promise((resolve) => {
      const host = document.createElement('div');
      host.style.cssText = 'position:fixed;left:-10000px;top:0;width:320px;height:180px;';
      const target = document.createElement('div');
      host.appendChild(target);
      document.body.appendChild(host);
      let player;
      let settled = false;
      const finish = (value) => {
        if (settled) return;
        settled = true;
        try { player?.destroy(); } catch { /* ya destruido */ }
        host.remove();
        resolve(value);
      };
      const read = () => {
        const d = player?.getDuration?.();
        if (d > 0) finish(d);
      };
      player = new YT.Player(target, {
        videoId: id,
        playerVars: { mute: 1, controls: 0 },
        events: {
          onReady: () => {
            read();
            // Algunos videos solo informan la duración después de cargar unos segundos.
            if (!settled) { player.mute(); player.playVideo(); }
          },
          onStateChange: read,
          onError: () => finish(null),
        },
      });
      setTimeout(() => finish(null), 15000);
    });
  }
  return null;
}
