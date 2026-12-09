"use client";

import { Play } from "lucide-react";
import { useRef, useState } from "react";

export function GalleryVideo({ src, onFirstPlay }: { src: string; onFirstPlay?: () => void }) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const hasPlayedRef = useRef(false);
  const [isPlaying, setIsPlaying] = useState(false);

  function togglePlayback() {
    const video = videoRef.current;
    if (!video) return;

    if (video.paused) {
      void video.play().catch(() => {
        // Keep the play button available if playback cannot start.
        setIsPlaying(false);
      });
    } else {
      video.pause();
    }
  }

  return (
    <div className="relative aspect-[9/16] w-full overflow-hidden bg-black">
      <video
        ref={videoRef}
        className="gallery-portrait-video absolute inset-0 h-full w-full object-cover"
        controls
        playsInline
        loop
        preload="metadata"
        src={src}
        onPlay={() => {
          setIsPlaying(true);
          // Count one play per page visit, not every pause/resume.
          if (!hasPlayedRef.current) {
            hasPlayedRef.current = true;
            onFirstPlay?.();
          }
        }}
        onPause={() => setIsPlaying(false)}
        onEnded={() => setIsPlaying(false)}
      >
        <track kind="captions" />
      </video>
      <button
        type="button"
        onClick={togglePlayback}
        aria-label={isPlaying ? "Pause video" : "Play video"}
        className="gallery-video-tap-target absolute inset-x-0 bottom-20 top-0 hidden items-center justify-center focus-visible:outline-2 focus-visible:-outline-offset-4 focus-visible:outline-white"
      >
        {!isPlaying ? (
          <span className="grid h-16 w-16 place-items-center rounded-full bg-black/60 text-white shadow-lg">
            <Play size={30} fill="currentColor" aria-hidden="true" />
          </span>
        ) : null}
      </button>
    </div>
  );
}
