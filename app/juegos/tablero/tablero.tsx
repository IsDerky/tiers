"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { Barra } from "@/components/barra";
import { Icono } from "@/components/iconos";
import {
  cacheJuegos, cargarTablero, claveCompartida, codificar, COLORES, decodificar, guardarJuegos, guardarTablero, idsDe,
} from "@/lib/estado";
import type { Juego, Tablero } from "@/lib/tipos";
import { Vista } from "./vista";

type Arrastre = { id: number; x0: number; y0: number; movido: boolean; directo?: boolean; x: number; y: number; w: number; h: number };

const tinte = (hex: string, a: number) => hex + Math.round(a * 255).toString(16).padStart(2, "0");

function mover(t: Tablero, id: number, zona: string, antesDe: number | null): Tablero {
  const quitar = (l: number[]) => l.filter((x) => x !== id);
  const poner = (l: number[]) => {
    const i = antesDe == null ? -1 : l.indexOf(antesDe);
    return i < 0 ? [...l, id] : [...l.slice(0, i), id, ...l.slice(i)];
  };
  return {
    tiers: t.tiers.map((x) => ({ ...x, juegos: x.id === zona ? poner(quitar(x.juegos)) : quitar(x.juegos) })),
    pool: zona === "pool" ? poner(quitar(t.pool)) : quitar(t.pool),
  };
}

export function TableroCliente() {
  const router = useRouter();
  const [t, setT] = useState<Tablero | null>(null);
  const [juegos, setJuegos] = useState<Record<number, Juego>>({});
  const [clave, setClave] = useState<string | undefined>(undefined);
  const [compartida, setCompartida] = useState(false);
  const [sonido, setSonido] = useState(true);
  const [aviso, setAviso] = useState<string | null>(null);
  const [vista, setVista] = useState<{ id: number; desde: DOMRect } | null>(null);
  const [arrastre, setArrastre] = useState<Arrastre | null>(null);
  const [zonaEncima, setZonaEncima] = useState<string | null>(null);
  const ref = useRef<Arrastre | null>(null);
  const captura = useRef<HTMLDivElement>(null);
  const espera = useRef<ReturnType<typeof setTimeout>>(undefined);
  const tactil = useRef(false);

  // Carga: lista compartida (?l=) o la propia
  useEffect(() => {
    tactil.current = matchMedia("(hover: none)").matches;
    setSonido(localStorage.getItem("tiers:sonido") !== "0");
    const codigo = new URLSearchParams(location.search).get("l");
    let tab: Tablero | null;
    if (codigo) {
      const k = claveCompartida(codigo);
      tab = cargarTablero(k) ?? decodificar(codigo);
      setClave(k);
      setCompartida(true);
    } else {
      tab = cargarTablero();
    }
    if (!tab || !idsDe(tab).length) { router.replace("/juegos"); return; }
    setT(tab);
    const cache = cacheJuegos();
    setJuegos(cache);
    const faltan = idsDe(tab).filter((id) => !cache[id]);
    if (faltan.length) {
      fetch(`/api/juegos?ids=${faltan.join(",")}`).then((r) => r.json()).then((d) => {
        guardarJuegos(d.juegos);
        setJuegos(cacheJuegos());
      });
    }
  }, [router]);

  useEffect(() => { if (t) guardarTablero(t, clave); }, [t, clave]);

  const decir = useCallback((txt: string) => { setAviso(txt); setTimeout(() => setAviso(null), 2600); }, []);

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
      if (!a) return;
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
      setT((tab) => {
        if (!tab) return tab;
        const lista = zona === "pool" ? tab.pool : tab.tiers.find((x) => x.id === zona)?.juegos ?? [];
        const i = lista.indexOf(a.id);
        if (i >= 0 && (lista[i + 1] ?? null) === antes) return tab; // ya está ahí
        return mover(tab, a.id, zona, antes);
      });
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
      if (a && !a.movido && tactil.current && e.type === "pointerup") {
        const el = document.querySelector<HTMLElement>(`[data-zona] [data-id="${a.id}"]`);
        if (el) abrir(el);
      }
    }
    addEventListener("pointermove", mueve);
    addEventListener("pointerup", suelta);
    addEventListener("pointercancel", suelta);
    return () => { removeEventListener("pointermove", mueve); removeEventListener("pointerup", suelta); removeEventListener("pointercancel", suelta); };
  }, []);

  if (!t) return <><Barra paso={2} /><main className="tablero"><div className="estado">Cargando…</div></main></>;

  /* ---------- Filas ---------- */
  const cambiarFila = (id: string, cambio: Partial<{ texto: string; color: string }>) =>
    setT({ ...t, tiers: t.tiers.map((x) => (x.id === id ? { ...x, ...cambio } : x)) });
  const quitarFila = (id: string) => {
    const fila = t.tiers.find((x) => x.id === id);
    setT({ tiers: t.tiers.filter((x) => x.id !== id), pool: [...t.pool, ...(fila?.juegos ?? [])] });
  };
  const anadirFila = () => {
    const id = [..."SABCDEFGHIJKL"].find((l) => !t.tiers.some((x) => x.id === l));
    if (!id) return;
    const color = COLORES.find((c) => !t.tiers.some((x) => x.color === c)) ?? COLORES[8];
    setT({ ...t, tiers: [...t.tiers, { id, texto: "Nueva fila", color, juegos: [] }] });
  };

  /* ---------- Compartir y exportar ---------- */
  async function compartir() {
    const url = `${location.origin}/juegos/tablero?l=${codificar(t!)}`;
    try {
      if (tactil.current && navigator.share) await navigator.share({ title: "Mi tier list de juegos", url });
      else { await navigator.clipboard.writeText(url); decir("Enlace copiado. Pégalo por Steam o WhatsApp."); }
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
        filter: (n) => !(n instanceof HTMLElement && (n.classList.contains("quitar") || n.classList.contains("anadir"))),
      });
      const a = document.createElement("a");
      a.href = png; a.download = "tier-list.png"; a.click();
    } catch { decir("No se pudo crear la imagen."); }
  }
  function hacerlaMia() {
    guardarTablero(t!);
    location.href = "/juegos/tablero";
  }

  const total = idsDe(t).length;
  const carta = (id: number) => {
    const j = juegos[id];
    return (
      <div key={id} data-id={id} className={"carta" + (j && !j.vertical ? " ancha" : "") + (arrastre?.id === id ? " levantada" : "")}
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
      <Barra paso={2}>
        {!compartida && <Link className="icono" href="/juegos" title="Añadir o quitar juegos"><Icono n="anadir" /></Link>}
        <button className={"icono" + (sonido ? " on" : "")} title={sonido ? "Tráileres con sonido" : "Tráileres sin sonido"}
          onClick={() => { setSonido(!sonido); localStorage.setItem("tiers:sonido", sonido ? "0" : "1"); }}>
          <Icono n={sonido ? "sonido" : "mudo"} />
        </button>
        <button className="icono" title="Descargar como imagen" onClick={exportar}><Icono n="imagen" /></button>
        <button className="cta" onClick={compartir}><Icono n="enlace" /><span className="t">Compartir</span></button>
      </Barra>
      <main className="tablero">
        {compartida && (
          <div className="aviso">
            <span>Estás viendo una tier list que te han compartido. Puedes moverla; tus cambios no tocan la tuya.</span>
            <span className="hueco" />
            <button onClick={hacerlaMia}>Hacerla mía</button>
            <button onClick={() => (location.href = "/juegos/tablero")}>Ir a la mía</button>
          </div>
        )}
        <div ref={captura}>
          <div className="titulo"><h1>¿A qué jugamos?</h1><span>{total - t.pool.length} de {total} clasificados</span></div>
          <div className="filas">
            {t.tiers.map((f) => (
              <div className="fila" key={f.id}>
                <div className="etq" style={{ background: tinte(f.color, 0.16), color: f.color }}>
                  <button className="letra" title="Cambiar color"
                    onClick={() => cambiarFila(f.id, { color: COLORES[(COLORES.indexOf(f.color) + 1) % COLORES.length] })}>{f.id}</button>
                  <span className="txt" contentEditable suppressContentEditableWarning spellCheck={false}
                    onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); e.currentTarget.blur(); } }}
                    onBlur={(e) => cambiarFila(f.id, { texto: (e.currentTarget.textContent ?? "").trim().slice(0, 40) || f.texto })}>{f.texto}</span>
                  {t.tiers.length > 1 && (
                    <button className="quitar" title="Quitar fila (sus juegos vuelven abajo)" onClick={() => quitarFila(f.id)}><Icono n="x" /></button>
                  )}
                </div>
                {zona(f.id, f.juegos)}
              </div>
            ))}
          </div>
        </div>
        {t.tiers.length < 12 && <button className="anadir" onClick={anadirFila}><Icono n="mas" />Añadir fila</button>}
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
