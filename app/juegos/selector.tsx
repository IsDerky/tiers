"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { Barra } from "@/components/barra";
import { Icono } from "@/components/iconos";
import { cacheJuegos, cargarTablero, conJuegos, guardarJuegos, guardarTablero, idsDe, tableroVacio } from "@/lib/estado";
import { CATEGORIAS, type Categoria, type Juego } from "@/lib/tipos";

export function Selector() {
  const router = useRouter();
  const [cat, setCat] = useState<Categoria>("ventas");
  const [q, setQ] = useState("");
  const [resultados, setResultados] = useState<Juego[]>([]);
  const [cargando, setCargando] = useState(true);
  const [elegidos, setElegidos] = useState<Juego[]>([]);
  const [viendo, setViendo] = useState<number | null>(null);
  const espera = useRef<ReturnType<typeof setTimeout>>(undefined);

  // Lo que ya hay en el tablero sale marcado (para «Añadir más juegos»)
  useEffect(() => {
    const t = cargarTablero();
    if (!t) return;
    const ids = idsDe(t), cache = cacheJuegos();
    const conocidos = ids.map((id) => cache[id]).filter(Boolean);
    setElegidos(conocidos);
    const faltan = ids.filter((id) => !cache[id]);
    if (faltan.length) {
      fetch(`/api/juegos?ids=${faltan.join(",")}`).then((r) => r.json()).then((d) => {
        guardarJuegos(d.juegos);
        const c = cacheJuegos();
        setElegidos(ids.map((id) => c[id]).filter(Boolean));
      });
    }
  }, []);

  useEffect(() => {
    const ctrl = new AbortController();
    const termino = q.trim();
    const url = termino.length >= 2 ? `/api/buscar?q=${encodeURIComponent(termino)}` : `/api/lista?cat=${cat}`;
    const t = setTimeout(() => {
      setCargando(true);
      fetch(url, { signal: ctrl.signal })
        .then((r) => r.json())
        .then((d) => { setResultados(d.juegos ?? []); setCargando(false); })
        .catch(() => {});
    }, termino ? 300 : 0);
    return () => { clearTimeout(t); ctrl.abort(); };
  }, [q, cat]);

  const marcados = new Set(elegidos.map((j) => j.id));
  function alternar(j: Juego) {
    setElegidos((e) => (e.some((x) => x.id === j.id) ? e.filter((x) => x.id !== j.id) : [...e, j]));
  }
  function clasificar() {
    guardarJuegos(elegidos);
    guardarTablero(conJuegos(cargarTablero() ?? tableroVacio(), elegidos.map((j) => j.id)));
    router.push("/juegos/tablero");
  }

  return (
    <>
      <Barra paso={1} />
      <main className="selector">
        <h1>¿Entre qué juegos dudáis?</h1>
        <p className="sub">Marca los que quieras clasificar. Pasa el ratón por una portada para ver el tráiler.</p>
        <div className="controles">
          <label className="buscador">
            <Icono n="buscar" />
            <input type="search" placeholder="Busca un juego de Steam…" value={q} onChange={(e) => setQ(e.target.value)} />
          </label>
          {!q.trim() && (
            <div className="pestanas">
              {CATEGORIAS.map((c) => (
                <button key={c.id} className={c.id === cat ? "on" : ""} onClick={() => setCat(c.id)}>{c.nombre}</button>
              ))}
            </div>
          )}
        </div>
        {cargando && !resultados.length ? <div className="estado">Cargando juegos de Steam…</div>
          : !resultados.length ? <div className="estado">No hay resultados para «{q.trim()}».</div>
          : (
            <div className="rejilla">
              {resultados.map((j) => (
                <button key={j.id} className={"juego" + (marcados.has(j.id) ? " elegido" : "")} onClick={() => alternar(j)}
                  onPointerEnter={(e) => {
                    if (e.pointerType !== "mouse" || !j.micro) return;
                    clearTimeout(espera.current);
                    espera.current = setTimeout(() => setViendo(j.id), 350);
                  }}
                  onPointerLeave={() => { clearTimeout(espera.current); setViendo(null); }}>
                  <div className={"arte" + (j.vertical ? "" : " ancha")} style={{ backgroundImage: `url("${j.portada}")` }}>
                    {viendo === j.id && j.micro && <video src={j.micro} autoPlay muted loop playsInline />}
                    <span className="marca"><Icono n="check" /></span>
                  </div>
                  <div className="nombre">{j.nombre}</div>
                  <div className="meta">
                    {j.coop && <span className="coop">Coop · </span>}
                    {j.generos[0] && `${j.generos[0]} · `}
                    {j.descuento ? <span className="dto">-{j.descuento}% </span> : null}
                    {j.precio}
                  </div>
                </button>
              ))}
            </div>
          )}
      </main>
      <div className="bandeja-sel">
        <div className="minis">
          {elegidos.slice(-8).map((j) => <span key={j.id} style={{ backgroundImage: `url("${j.portada}")` }} />)}
        </div>
        <div className="texto">
          {elegidos.length ? <><b>{elegidos.length} {elegidos.length === 1 ? "juego" : "juegos"}</b> elegidos</> : "Elige al menos 2 juegos"}
        </div>
        <button className="cta" disabled={elegidos.length < 2} onClick={clasificar}>Clasificar <Icono n="flecha" /></button>
      </div>
    </>
  );
}
