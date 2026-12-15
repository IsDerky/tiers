"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { Icono } from "@/components/iconos";
import { cargarHls } from "@/components/video-hls";
import type { Juego } from "@/lib/tipos";

const colorValor = (n: number) => (n >= 7 ? "#66c0f4" : n >= 5 ? "#b9a074" : "#c35c2c");

type Props = {
  juego: Juego | null;
  desde: DOMRect | null; // rectángulo de la portada de la que crece
  sonido: boolean;
  onCerrar: () => void;
  onAgarrar: (e: React.PointerEvent) => void;
};

/** La portada crece hasta una ficha con el tráiler (estilo Netflix). */
export function Vista({ juego, desde, sonido, onCerrar, onAgarrar }: Props) {
  const caja = useRef<HTMLDivElement>(null);
  const video = useRef<HTMLVideoElement>(null);
  const [abierta, setAbierta] = useState(false);

  useLayoutEffect(() => {
    const el = caja.current;
    if (!el) return;
    if (!juego || !desde) { setAbierta(false); return; }
    const W = Math.min(380, innerWidth - 20), H = (W * 9) / 16 + 186, m = 10;
    const x = Math.max(m, Math.min(desde.left + desde.width / 2 - W / 2, innerWidth - W - m));
    const y = Math.max(m + 64, Math.min(desde.top + desde.height / 2 - H / 2, innerHeight - H - m));
    el.style.transition = "none";
    Object.assign(el.style, { left: `${desde.left}px`, top: `${desde.top}px`, width: `${desde.width}px`, height: `${desde.height}px` });
    void el.offsetWidth; // fija el punto de partida antes de animar
    el.style.transition = "";
    Object.assign(el.style, { left: `${x}px`, top: `${y}px`, width: `${W}px`, height: `${H}px` });
    setAbierta(true);
  }, [juego, desde]);

  useEffect(() => {
    const v = video.current;
    if (!v || !juego?.trailer) return;
    let soltar: (() => void) | null = null, vivo = true;
    cargarHls(v, juego.trailer).then((f) => {
      if (!vivo) return f();
      soltar = f;
      v.muted = !sonido;
      v.play().catch(() => { v.muted = true; v.play().catch(() => {}); });
    });
    return () => { vivo = false; v.pause(); soltar?.(); };
    // el sonido se cambia aparte para no recargar el vídeo
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [juego]);

  useEffect(() => { if (video.current) video.current.muted = !sonido; }, [sonido]);

  const j = juego;
  return (
    <div ref={caja} className={"vista" + (abierta && j ? " abierta" : "")} onPointerLeave={(e) => e.pointerType === "mouse" && onCerrar()}
      onPointerDown={(e) => { if (!(e.target as HTMLElement).closest("a")) onAgarrar(e); }}>
      <div className="pantalla" style={j ? { backgroundImage: `url("${j.cabecera}")` } : undefined}>
        <video ref={video} playsInline loop />
      </div>
      {j && (
        <div className="info">
          <h4>{j.nombre}</h4>
          {j.valoracion && (
            <div className="valor" style={{ color: colorValor(j.valoracion.nota) }}>
              {j.valoracion.texto} · {j.valoracion.porcentaje} %<span> de {j.valoracion.total.toLocaleString("es-ES")} reseñas</span>
            </div>
          )}
          <div className="chips">
            {j.modos.map((m) => <span key={m} className="chip coop">{m}</span>)}
            {j.generos.map((g) => <span key={g} className="chip">{g}</span>)}
          </div>
          <p>{j.descripcion}</p>
          <div className="precio">
            {j.descuento ? <><span className="dto">-{j.descuento}%</span><s>{j.precioAntes}</s></> : null}
            {j.precio}
            <a className="steam" href={`https://store.steampowered.com/app/${j.id}/`} target="_blank" rel="noopener noreferrer">
              Ver en Steam <Icono n="externo" />
            </a>
          </div>
        </div>
      )}
    </div>
  );
}
