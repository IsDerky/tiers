"use client";

import type { Juego } from "./tipos";

const CACHE = "tiers:juegos:v1";
const SALAS = "tiers:salas:v1";
const CLIENTE = "tiers:cliente";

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

/** Pide a la API los juegos que no estén ya en caché y devuelve la caché completa. */
export async function completarJuegos(ids: number[]): Promise<Record<number, Juego>> {
  const faltan = ids.filter((id) => !cacheJuegos()[id]);
  for (let i = 0; i < faltan.length; i += 100) {
    const r = await fetch(`/api/juegos?ids=${faltan.slice(i, i + 100).join(",")}`);
    if (r.ok) guardarJuegos((await r.json()).juegos);
  }
  return cacheJuegos();
}

/** Salas abiertas en este navegador, la última primero. */
export function salasRecientes(): string[] {
  try {
    return JSON.parse(localStorage.getItem(SALAS) ?? "[]");
  } catch {
    return [];
  }
}

export function recordarSala(id: string) {
  localStorage.setItem(SALAS, JSON.stringify([id, ...salasRecientes().filter((x) => x !== id)].slice(0, 20)));
}

export function idCliente(): string {
  let c = localStorage.getItem(CLIENTE);
  if (!c) {
    c = Array.from(crypto.getRandomValues(new Uint8Array(12)), (n) => "abcdefghijklmnopqrstuvwxyz0123456789"[n % 36]).join("");
    localStorage.setItem(CLIENTE, c);
  }
  return c;
}
