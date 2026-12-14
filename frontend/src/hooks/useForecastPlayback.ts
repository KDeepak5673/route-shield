import { useEffect, useState } from "react";
import { HOURS, PLAYBACK_MS } from "../constants/forecast.constants";

export function useForecastPlayback(enabled: boolean, version: number) {
  const [state, set] = useState({ version, hour: 0, playing: false });
  if (state.version !== version) set({ version, hour: 0, playing: false });
  else if (!enabled && state.playing) set({ ...state, playing: false });
  const { hour, playing } = state;
  useEffect(() => {
    if (!playing || !enabled) return;
    const pauseHidden = () => {
      if (document.hidden) set((prev) => ({ ...prev, playing: false }));
    };
    document.addEventListener("visibilitychange", pauseHidden);
    const timer = window.setInterval(() => {
      if (document.hidden) {
        pauseHidden();
        return;
      }
      set((prev) => {
        if (!prev.playing) return prev;
        const hour = Math.min(HOURS, prev.hour + 1);
        return { ...prev, hour, playing: hour < HOURS };
      });
    }, PLAYBACK_MS);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", pauseHidden);
    };
  }, [playing, enabled]);
  return {
    hour,
    playing,
    seek: (value: number) =>
      set({
        version,
        hour: Math.max(0, Math.min(HOURS, Math.round(value))),
        playing: false,
      }),
    togglePlay: () => {
      if (enabled && !document.hidden)
        set((prev) => ({
          ...prev,
          playing: !prev.playing,
          hour: prev.hour === HOURS ? 0 : prev.hour,
        }));
    },
  };
}
