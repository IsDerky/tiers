"use client";

import type { Juego, Tablero, Tier } from "./tipos";

const CLAVE = "tiers:tablero:v1";
const CACHE = "tiers:juegos:v1";

export const COLORES = ["#f87171", "#fb923c", "#facc15", "#4ade80", "#60a5fa", "#c084fc", "#f472b6", "#2dd4bf", "#a1a1aa"];

export function filasIniciales(): Tier[] {
  return [
    { id: "S", texto: "¡Este!", color: COLORES[0], juegos: [] },
    { id: "A", texto: "Me apetece mucho", color: COLORES[1], juegos: [] },
    { id: "B", texto: "Puede ser", color: COLORES[2], juegos: [] },
    { id: "C", texto: "Meh", color: COLORES[3], juegos: [] },
    { id: "D", texto: "Ni de broma", color: COLORES[4], juegos: [] },
  ];
}

export function tableroVacio(): Tablero {
  return { tiers: filasIniciales(), pool: [] };
}

export function idsDe(t: Tablero): number[] {
  return [...t.tiers.flatMap((x) => x.juegos), ...t.pool];
}

export function cargarTablero(clave = CLAVE): Tablero | null {
  try {
    const t = JSON.parse(localStorage.getItem(clave) ?? "null");
    return t?.tiers ? t : null;
  } catch {
    return null;
  }
}

export function guardarTablero(t: Tablero, clave = CLAVE) {
  localStorage.setItem(clave, JSON.stringify(t));
}

/** Deja en el tablero exactamente estos juegos: los nuevos van a «Sin clasificar», los quitados desaparecen. */
export function conJuegos(t: Tablero, ids: number[]): Tablero {
  const quedan = new Set(ids);
  const tiers = t.tiers.map((x) => ({ ...x, juegos: x.juegos.filter((id) => quedan.has(id)) }));
  const pool = t.pool.filter((id) => quedan.has(id));
  const ya = new Set([...tiers.flatMap((x) => x.juegos), ...pool]);
  return { tiers, pool: [...pool, ...ids.filter((id) => !ya.has(id))] };
}

export function cacheJuegos(): Record<number, Juego> {
  try {
    return JSON.parse(localStorage.getItem(CACHE) ?? "{}");
  } catch {
    return {};
  }
}

export function guardarJuegos(lista: Juego[]) {
  const c = cacheJuegos();
  for (const j of lista) c[j.id] = j;
  localStorage.setItem(CACHE, JSON.stringify(c));
}

// Enlace para compartir: JSON compacto en base64url dentro de ?l=
export function codificar(t: Tablero): string {
  const json = JSON.stringify({ v: 1, t: t.tiers.map((x) => [x.id, x.texto, x.color, x.juegos]), p: t.pool });
  const bytes = new TextEncoder().encode(json);
  let bin = "";
  bytes.forEach((b) => (bin += String.fromCharCode(b)));
  return btoa(bin).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

export function decodificar(codigo: string): Tablero | null {
  try {
    const bin = atob(codigo.replace(/-/g, "+").replace(/_/g, "/"));
    const d = JSON.parse(new TextDecoder().decode(Uint8Array.from(bin, (c) => c.charCodeAt(0))));
    if (d.v !== 1 || !Array.isArray(d.t)) return null;
    const num = (a: unknown) => (Array.isArray(a) ? a.map(Number).filter((n) => Number.isInteger(n) && n > 0) : []);
    return {
      tiers: d.t.slice(0, 12).map((x: unknown[]) => ({
        id: String(x[0]).slice(0, 3),
        texto: String(x[1]).slice(0, 40),
        color: /^#[0-9a-f]{6}$/i.test(String(x[2])) ? String(x[2]) : COLORES[8],
        juegos: num(x[3]),
      })),
      pool: num(d.p),
    };
  } catch {
    return null;
  }
}

export function claveCompartida(codigo: string) {
  return "tiers:compartida:" + codigo.slice(0, 64);
}
