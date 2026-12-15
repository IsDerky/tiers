"use client";

import Link from "next/link";
import { useRef } from "react";
import { Icono } from "./iconos";
import { cargarHls } from "./video-hls";

/** Panel grande del inicio: arte del juego y su tráiler al pasar el ratón. */
export function PanelSteam({ fondo, trailer }: { fondo: string | null; trailer: string | null }) {
  const video = useRef<HTMLVideoElement>(null);
  const cargado = useRef(false);

  async function entrar() {
    const v = video.current;
    if (!v || !trailer) return;
    if (!cargado.current) { cargado.current = true; await cargarHls(v, trailer); }
    v.play().catch(() => {});
  }

  return (
    <Link href="/juegos" className="panel principal" style={fondo ? { backgroundImage: `url("${fondo}")` } : undefined}
      onMouseEnter={entrar} onMouseLeave={() => video.current?.pause()}>
      <video ref={video} muted loop playsInline />
      <div className="txt">
        <h2>Juegos de Steam</h2>
        <p>Busca, mira tráileres y ordena.</p>
        <span className="cta">Crear tier list <Icono n="flecha" /></span>
      </div>
    </Link>
  );
}
