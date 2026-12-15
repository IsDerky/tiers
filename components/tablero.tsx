"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { Barra } from "@/components/barra";
import { Icono } from "@/components/iconos";
import { Vista } from "@/components/vista";
import { completarJuegos, idCliente, recordarSala } from "@/lib/estado";
import { aplicar, COLORES, idsDe, MAX_FILAS, type Op } from "@/lib/tablero";
import type { Juego, Tablero } from "@/lib/tipos";

type Posicion = { zona: string; antes: number | null };
type Arrastre = { id: number; x0: number; y0: number; movido: boolean; directo?: boolean; x: number; y: number; w: number; h: number; origen?: Posicion | null };

const CADA_MS = 1500;
const tinte = (hex: string, a: number) => hex + Math.round(a * 255).toString(16).padStart(2, "0");

/** Dónde está un juego: su zona y el juego que tiene detrás (para repetir el movimiento en el servidor). */
function posicion(t: Tablero, id: number): Posicion | null {
  for (const z of [...t.tiers.map((x) => ({ zona: x.id, l: x.juegos })), { zona: "pool", l: t.pool }]) {
    const i = z.l.indexOf(id);
    if (i >= 0) return { zona: z.zona, antes: z.l[i + 1] ?? null };
  }
  return null;
}

export function TableroCliente({ sala }: { sala: string }) {
  const [t, setT] = useState<Tablero | null>(null);
  const [noExiste, setNoExiste] = useState(false);
  const [juegos, setJuegos] = useState<Record<number, Juego>>({});
  const [presentes, setPresentes] = useState(1);
  const [sonido, setSonido] = useState(true);
  const [aviso, setAviso] = useState<string | null>(null);
  const [vista, setVista] = useState<{ id: number; desde: DOMRect } | null>(null);
  const [arrastre, setArrastre] = useState<Arrastre | null>(null);
  const [zonaEncima, setZonaEncima] = useState<string | null>(null);
  const ref = useRef<Arrastre | null>(null);
  const tRef = useRef<Tablero | null>(null);
  const version = useRef(0);
  const pendientes = useRef(0);
  const captura = useRef<HTMLDivElement>(null);
  const espera = useRef<ReturnType<typeof setTimeout>>(undefined);
  const tactil = useRef(false);

  const decir = useCallback((txt: string) => { setAviso(txt); setTimeout(() => setAviso(null), 2600); }, []);

  const ponerTablero = useCallback((nuevo: Tablero) => {
    tRef.current = nuevo;
    setT(nuevo);
    completarJuegos(idsDe(nuevo)).then(setJuegos);
  }, []);

  /* ---------- Sincronización con la sala ---------- */
  useEffect(() => {
    tactil.current = matchMedia("(hover: none)").matches;
    setSonido(localStorage.getItem("tiers:sonido") !== "0");
    recordarSala(sala);
    const cliente = idCliente();
    let vivo = true, temporizador: ReturnType<typeof setTimeout>;

    async function pulso() {
      clearTimeout(temporizador);
      try {
        const r = await fetch(`/api/sala/${sala}?c=${cliente}&v=${version.current}`, { cache: "no-store" });
        if (r.status === 404) { setNoExiste(true); return; }
        if (r.ok) {
          const d = await r.json();
          setPresentes(d.n || 1);
          // Mientras arrastras o hay cambios tuyos en camino no se pisa lo que ves
          if (d.t && !ref.current && pendientes.current === 0) { version.current = d.v; ponerTablero(d.t); }
        }
      } catch { /* sin red: se reintenta */ }
      if (vivo) temporizador = setTimeout(pulso, document.hidden ? CADA_MS * 4 : CADA_MS);
    }
    pulso();
    const alVolver = () => { if (!document.hidden) pulso(); };
    document.addEventListener("visibilitychange", alVolver);
    return () => { vivo = false; clearTimeout(temporizador); document.removeEventListener("visibilitychange", alVolver); };
  }, [sala, ponerTablero]);

  const enviar = useCallback(async (op: Op) => {
    if (tRef.current) { tRef.current = aplicar(tRef.current, op); setT(tRef.current); }
    pendientes.current++;
    let d: { v?: number; t?: Tablero; error?: string } = {};
    let ok = false;
    try {
      const r = await fetch(`/api/sala/${sala}`, { method: "POST", body: JSON.stringify({ op }) });
      d = await r.json();
      ok = r.ok;
    } catch { /* sin red */ }
    pendientes.current--;
    if (!ok) {
      version.current = 0; // el siguiente pulso trae la versión buena
      decir(d.error ?? "No se pudo guardar el cambio");
    } else if (pendientes.current === 0 && !ref.current && d.t && d.v) {
      version.current = d.v;
      ponerTablero(d.t);
    }
  }, [sala, ponerTablero, decir]);

  /* ---------- Portada ampliada ---------- */
  const abrir = (el: HTMLElement) => setVista({ id: Number(el.dataset.id), desde: el.getBoundingClientRect() });
  const cerrar = useCallback(() => { clearTimeout(espera.current); setVista(null); }, []);
  useEffect(() => {
    const alDesplazar = () => setVista(null);
    addEventListener("scroll", alDesplazar, true);
    return () => removeEventListener("scroll", alDesplazar, true);
  }, []);

  /* ---------- Arrastrar ---------- */
  const empezar = (id: number, e: { clientX: number; clientY: number }, el: HTMLElement | null, directo = false) => {
    const r = el?.getBoundingClientRect();
    ref.current = { id, x0: e.clientX, y0: e.clientY, movido: false, directo, x: e.clientX, y: e.clientY, w: r?.width ?? 78, h: r?.height ?? 117 };
  };

  useEffect(() => {
    let bucle = 0;
    function colocar(x: number, y: number) {
      const a = ref.current;
      if (!a || !tRef.current) return;
      const zonaEl = document.elementFromPoint(x, y)?.closest<HTMLElement>("[data-zona]");
      setZonaEncima(zonaEl?.dataset.zona ?? null);
      if (!zonaEl) return;
      let antes: number | null = null;
      for (const c of zonaEl.querySelectorAll<HTMLElement>("[data-id]")) {
        const id = Number(c.dataset.id);
        if (id === a.id) continue;
        const r = c.getBoundingClientRect();
        if (y < r.top || (y <= r.bottom && x < r.left + r.width / 2)) { antes = id; break; }
      }
      const zona = zonaEl.dataset.zona!;
      const ahora = posicion(tRef.current, a.id);
      if (ahora?.zona === zona && ahora.antes === antes) return;
      tRef.current = aplicar(tRef.current, { tipo: "mover", id: a.id, zona, antes });
      setT(tRef.current);
    }
    function autoScroll() {
      const a = ref.current;
      if (!a?.movido) return;
      const borde = 90;
      let v = 0;
      if (a.y < borde) v = -Math.ceil((borde - a.y) / 5);
      else if (a.y > innerHeight - borde) v = Math.ceil((a.y - (innerHeight - borde)) / 5);
      if (v) { scrollBy(0, v); colocar(a.x, a.y); }
      bucle = requestAnimationFrame(autoScroll);
    }
    function mueve(e: PointerEvent) {
      const a = ref.current;
      if (!a) return;
      if (!a.movido) {
        if (!a.directo && Math.hypot(e.clientX - a.x0, e.clientY - a.y0) < 6) return;
        a.movido = true;
        a.origen = tRef.current ? posicion(tRef.current, a.id) : null;
        clearTimeout(espera.current);
        setVista(null);
        bucle = requestAnimationFrame(autoScroll);
      }
      a.x = e.clientX; a.y = e.clientY;
      setArrastre({ ...a });
      colocar(e.clientX, e.clientY);
    }
    function suelta(e: PointerEvent) {
      const a = ref.current;
      ref.current = null;
      cancelAnimationFrame(bucle);
      setArrastre(null);
      setZonaEncima(null);
      if (!a) return;
      if (a.movido && tRef.current) {
        const fin = posicion(tRef.current, a.id);
        if (fin && (fin.zona !== a.origen?.zona || fin.antes !== a.origen?.antes)) enviar({ tipo: "mover", id: a.id, ...fin });
      } else if (tactil.current && e.type === "pointerup") {
        const el = document.querySelector<HTMLElement>(`[data-zona] [data-id="${a.id}"]`);
        if (el) abrir(el);
      }
    }
    addEventListener("pointermove", mueve);
    addEventListener("pointerup", suelta);
    addEventListener("pointercancel", suelta);
    return () => { removeEventListener("pointermove", mueve); removeEventListener("pointerup", suelta); removeEventListener("pointercancel", suelta); };
  }, [enviar]);

  if (noExiste) {
    return (
      <><Barra paso={2} />
        <main className="tablero"><div className="estado">Esta tier list no existe o ha caducado. <Link href="/juegos" style={{ textDecoration: "underline" }}>Crear una nueva</Link></div></main></>
    );
  }
  if (!t) return <><Barra paso={2} sala={sala} /><main className="tablero"><div className="estado">Cargando…</div></main></>;

  /* ---------- Compartir y exportar ---------- */
  async function compartir() {
    const url = `${location.origin}/t/${sala}`;
    try {
      if (tactil.current && navigator.share) await navigator.share({ title: "¿A qué jugamos?", url });
      else { await navigator.clipboard.writeText(url); decir("Enlace copiado. Quien lo abra verá vuestros cambios en directo."); }
    } catch { prompt("Copia este enlace:", url); }
  }
  async function exportar() {
    if (!captura.current) return;
    decir("Preparando la imagen…");
    const { toPng } = await import("html-to-image");
    try {
      const el = captura.current;
      const png = await toPng(el, {
        backgroundColor: "#09090b", pixelRatio: 2,
        width: el.offsetWidth + 64, height: el.offsetHeight + 64, style: { padding: "32px" },
        filter: (n) => !(n instanceof HTMLElement && n.classList.contains("quitar")),
      });
      const a = document.createElement("a");
      a.href = png; a.download = "tier-list.png"; a.click();
    } catch { decir("No se pudo crear la imagen."); }
  }

  const total = idsDe(t).length;
  const carta = (id: number) => {
    const j = juegos[id];
    return (
      <div key={id} data-id={id} className={"carta" + (j && !j.vertical ? " ancha" : "") + (arrastre?.movido && arrastre.id === id ? " levantada" : "")}
        style={j ? { backgroundImage: `url("${j.portada}")` } : undefined} aria-label={j?.nombre}
        onPointerDown={(e) => { if (e.button === 0) empezar(id, e, e.currentTarget); }}
        onPointerEnter={(e) => {
          if (e.pointerType !== "mouse" || ref.current) return;
          const el = e.currentTarget;
          clearTimeout(espera.current);
          espera.current = setTimeout(() => abrir(el), 380);
        }}
        onPointerLeave={() => clearTimeout(espera.current)} />
    );
  };
  const zona = (id: string, lista: number[]) => (
    <div className={"zona" + (zonaEncima === id ? " encima" : "")} data-zona={id}>
      {lista.length ? lista.map(carta) : <span className="vacio">{id === "pool" ? "¡Todo clasificado!" : "Arrastra aquí"}</span>}
    </div>
  );
  const jv = vista ? juegos[vista.id] ?? null : null;

  return (
    <>
      <Barra paso={2} sala={sala}>
        <Link className="icono" href={`/juegos?sala=${sala}`} title="Añadir o quitar juegos"><Icono n="anadir" /></Link>
        <button className={"icono" + (sonido ? " on" : "")} title={sonido ? "Tráileres con sonido" : "Tráileres sin sonido"}
          onClick={() => { setSonido(!sonido); localStorage.setItem("tiers:sonido", sonido ? "0" : "1"); }}>
          <Icono n={sonido ? "sonido" : "mudo"} />
        </button>
        <button className="icono" title="Descargar como imagen" onClick={exportar}><Icono n="imagen" /></button>
        <button className="cta" onClick={compartir}><Icono n="enlace" /><span className="t">Compartir</span></button>
      </Barra>
      <main className="tablero">
        <div ref={captura}>
          <div className="titulo">
            <h1>¿A qué jugamos?</h1>
            <span>{total - t.pool.length} de {total} clasificados</span>
            {presentes > 1 && <span className="aqui"><i />{presentes} aquí ahora</span>}
          </div>
          <div className="filas">
            {t.tiers.map((f) => (
              <div className="fila" key={f.id}>
                <div className="etq" style={{ background: tinte(f.color, 0.16), color: f.color }}>
                  <button className="letra" title="Cambiar color"
                    onClick={() => enviar({ tipo: "fila", fila: f.id, color: COLORES[(COLORES.indexOf(f.color) + 1) % COLORES.length] })}>{f.id}</button>
                  <span className="txt" key={f.texto} contentEditable suppressContentEditableWarning spellCheck={false}
                    onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); e.currentTarget.blur(); } }}
                    onBlur={(e) => {
                      const texto = (e.currentTarget.textContent ?? "").trim().slice(0, 40);
                      if (texto && texto !== f.texto) enviar({ tipo: "fila", fila: f.id, texto });
                      else e.currentTarget.textContent = f.texto;
                    }}>{f.texto}</span>
                  {t.tiers.length > 1 && (
                    <button className="quitar" title="Quitar fila (sus juegos vuelven abajo)" onClick={() => enviar({ tipo: "quitarFila", fila: f.id })}><Icono n="x" /></button>
                  )}
                </div>
                {zona(f.id, f.juegos)}
              </div>
            ))}
          </div>
        </div>
        {t.tiers.length < MAX_FILAS && <button className="anadir" onClick={() => enviar({ tipo: "anadirFila" })}><Icono n="mas" />Añadir fila</button>}
        <div className="sin"><h3>Sin clasificar</h3>{zona("pool", t.pool)}</div>
      </main>
      <Vista juego={jv} desde={vista?.desde ?? null} sonido={sonido} onCerrar={cerrar}
        onAgarrar={(e) => { if (vista) { const id = vista.id; setVista(null); empezar(id, e, null, true); } }} />
      {arrastre?.movido && juegos[arrastre.id] && (
        <div className="carta fantasma" style={{ left: arrastre.x - arrastre.w / 2, top: arrastre.y - arrastre.h / 2, width: arrastre.w,
          backgroundImage: `url("${juegos[arrastre.id].portada}")` }} />
      )}
      {aviso && <div className="toast">{aviso}</div>}
    </>
  );
}
