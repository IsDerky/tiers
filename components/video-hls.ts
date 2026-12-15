"use client";

import type Hls from "hls.js";

/** Carga un tráiler HLS de Steam en un <video>. Devuelve una función para soltarlo. */
export async function cargarHls(video: HTMLVideoElement, url: string): Promise<() => void> {
  if (video.canPlayType("application/vnd.apple.mpegurl")) {
    video.src = url; // Safari lo reproduce de serie
    return () => { video.removeAttribute("src"); video.load(); };
  }
  const { default: HlsJs } = await import("hls.js");
  if (!HlsJs.isSupported()) return () => {};
  const hls: Hls = new HlsJs({ capLevelToPlayerSize: true, startLevel: 1 });
  hls.loadSource(url);
  hls.attachMedia(video);
  return () => hls.destroy();
}
