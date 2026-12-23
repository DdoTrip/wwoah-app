import { Pause, Play, Volume2, VolumeX } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";

import poster from "@/assets/wwoah-presentation-poster.jpg";
import video from "@/assets/wwoah-presentation.mp4";
import { Button } from "@/components/ui/button";
import { homeCopy } from "@/content/home";

const copy = homeCopy.presentation;

async function loadVideo(): Promise<string> {
  const response = await fetch(video);
  if (!response.ok) throw new Error(`Video request failed: ${response.status}`);
  return URL.createObjectURL(await response.blob());
}

/**
 * The app in half a minute. It is not downloaded until it comes into view,
 * starts muted (browsers block sound without a tap) and stops off screen.
 * With reduced motion it waits for the play button.
 *
 * The file is fetched whole and played from memory: Apple asks for servers that
 * answer range requests, and Nitro's Node server does not. Older iPhones would
 * show a black box.
 */
export function PresentationVideo() {
  const ref = useRef<HTMLVideoElement>(null);
  const source = useRef<Promise<string> | null>(null);
  // What the visitor wants, also while the video loads or is off screen.
  const wantsToPlay = useRef(true);
  const inView = useRef(false);
  const [playing, setPlaying] = useState(false);
  const [muted, setMuted] = useState(true);

  const play = useCallback(async () => {
    const element = ref.current;
    if (!element) return;

    try {
      source.current ??= loadVideo();
      const url = await source.current;
      if (element.src !== url) element.src = url;
    } catch {
      // Offline or interrupted: the cover stays and the play button tries again.
      source.current = null;
      return;
    }

    if (!wantsToPlay.current || !inView.current) return;

    try {
      await element.play();
    } catch {
      // Sound needs a recent tap. If loading took too long, start muted.
      if (element.muted) return;
      element.muted = true;
      setMuted(true);
      await element.play().catch(() => undefined);
    }
  }, []);

  useEffect(() => {
    const element = ref.current;
    if (!element) return;

    wantsToPlay.current = !window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const observer = new IntersectionObserver(
      ([entry]) => {
        inView.current = entry?.isIntersecting ?? false;
        if (!inView.current) element.pause();
        else if (wantsToPlay.current) void play();
      },
      { threshold: 0.4 },
    );
    observer.observe(element);

    return () => {
      observer.disconnect();
      source.current?.then(URL.revokeObjectURL, () => undefined);
      source.current = null;
    };
  }, [play]);

  function togglePlay() {
    wantsToPlay.current = !playing;
    if (playing) ref.current?.pause();
    else void play();
  }

  function toggleSound() {
    const element = ref.current;
    if (!element) return;
    element.muted = !element.muted;
    setMuted(element.muted);

    // Whoever turns the sound on wants to watch it from the start.
    if (!element.muted) {
      element.currentTime = 0;
      wantsToPlay.current = true;
      void play();
    }
  }

  return (
    // On a phone the video fills the width and the buttons go below, off the picture.
    <div className="relative -mx-5 sm:mx-0">
      <video
        ref={ref}
        poster={poster}
        width={1600}
        height={900}
        muted
        loop
        playsInline
        aria-label={copy.description}
        onPlay={() => setPlaying(true)}
        onPause={() => setPlaying(false)}
        className="aspect-video h-auto w-full border-y border-background/15 sm:rounded-2xl sm:border-x md:rounded-3xl"
      />
      <div className="mt-4 flex justify-end gap-2 px-5 sm:absolute sm:bottom-5 sm:right-5 sm:mt-0 sm:px-0">
        <Button
          type="button"
          size="icon"
          className="size-11 rounded-full"
          aria-label={playing ? copy.pause : copy.play}
          onClick={togglePlay}
        >
          {playing ? <Pause /> : <Play />}
        </Button>
        <Button
          type="button"
          size="icon"
          className="size-11 rounded-full"
          aria-label={muted ? copy.soundOn : copy.soundOff}
          onClick={toggleSound}
        >
          {muted ? <VolumeX /> : <Volume2 />}
        </Button>
      </div>
    </div>
  );
}
