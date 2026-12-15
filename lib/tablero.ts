// Lógica del tablero compartida por el navegador y el servidor: el cliente aplica cada
// operación al momento y el servidor la vuelve a aplicar sobre la última versión guardada.
import type { Tablero, Tier } from "./tipos";

export const COLORES = ["#f87171", "#fb923c", "#facc15", "#4ade80", "#60a5fa", "#c084fc", "#f472b6", "#2dd4bf", "#a1a1aa"];
export const MAX_JUEGOS = 150;
export const MAX_FILAS = 12;
const LETRAS = [..."SABCDEFGHIJKL"];

export function filasIniciales(): Tier[] {
  return [
    { id: "S", texto: "¡Este!", color: COLORES[0], juegos: [] },
    { id: "A", texto: "Me apetece mucho", color: COLORES[1], juegos: [] },
    { id: "B", texto: "Puede ser", color: COLORES[2], juegos: [] },
    { id: "C", texto: "Meh", color: COLORES[3], juegos: [] },
    { id: "D", texto: "Ni de broma", color: COLORES[4], juegos: [] },
  ];
}

export function idsDe(t: Tablero): number[] {
  return [...t.tiers.flatMap((x) => x.juegos), ...t.pool];
}

export type Op =
  | { tipo: "mover"; id: number; zona: string; antes: number | null }
  | { tipo: "fila"; fila: string; texto?: string; color?: string }
  | { tipo: "quitarFila"; fila: string }
  | { tipo: "anadirFila" }
  | { tipo: "juegos"; ids: number[] };

const esId = (n: unknown): n is number => typeof n === "number" && Number.isInteger(n) && n > 0;

/** Comprueba una operación que llega de fuera. Devuelve null si no es válida. */
export function validarOp(o: unknown): Op | null {
  if (!o || typeof o !== "object") return null;
  const x = o as Record<string, unknown>;
  switch (x.tipo) {
    case "mover":
      return esId(x.id) && typeof x.zona === "string" && (x.antes === null || esId(x.antes))
        ? { tipo: "mover", id: x.id, zona: x.zona.slice(0, 4), antes: x.antes as number | null } : null;
    case "fila":
      if (typeof x.fila !== "string") return null;
      return {
        tipo: "fila", fila: x.fila.slice(0, 3),
        texto: typeof x.texto === "string" ? x.texto.trim().slice(0, 40) || undefined : undefined,
        color: typeof x.color === "string" && /^#[0-9a-f]{6}$/i.test(x.color) ? x.color : undefined,
      };
    case "quitarFila":
      return typeof x.fila === "string" ? { tipo: "quitarFila", fila: x.fila.slice(0, 3) } : null;
    case "anadirFila":
      return { tipo: "anadirFila" };
    case "juegos":
      return Array.isArray(x.ids) ? { tipo: "juegos", ids: [...new Set(x.ids.filter(esId))].slice(0, MAX_JUEGOS) } : null;
  }
  return null;
}

/** Aplica una operación. Si no cambia nada devuelve el mismo objeto. */
export function aplicar(t: Tablero, op: Op): Tablero {
  switch (op.tipo) {
    case "mover": {
      if (!idsDe(t).includes(op.id)) return t;
      if (op.zona !== "pool" && !t.tiers.some((x) => x.id === op.zona)) return t;
      const quitar = (l: number[]) => l.filter((x) => x !== op.id);
      const poner = (l: number[]) => {
        const i = op.antes == null ? -1 : l.indexOf(op.antes);
        return i < 0 ? [...l, op.id] : [...l.slice(0, i), op.id, ...l.slice(i)];
      };
      return {
        tiers: t.tiers.map((x) => ({ ...x, juegos: x.id === op.zona ? poner(quitar(x.juegos)) : quitar(x.juegos) })),
        pool: op.zona === "pool" ? poner(quitar(t.pool)) : quitar(t.pool),
      };
    }
    case "fila":
      return {
        ...t,
        tiers: t.tiers.map((x) => (x.id === op.fila
          ? { ...x, texto: op.texto ?? x.texto, color: op.color ?? x.color } : x)),
      };
    case "quitarFila": {
      if (t.tiers.length <= 1) return t;
      const fila = t.tiers.find((x) => x.id === op.fila);
      if (!fila) return t;
      return { tiers: t.tiers.filter((x) => x.id !== op.fila), pool: [...t.pool, ...fila.juegos] };
    }
    case "anadirFila": {
      const id = LETRAS.find((l) => !t.tiers.some((x) => x.id === l));
      if (!id || t.tiers.length >= MAX_FILAS) return t;
      const color = COLORES.find((c) => !t.tiers.some((x) => x.color === c)) ?? COLORES[8];
      return { ...t, tiers: [...t.tiers, { id, texto: "Nueva fila", color, juegos: [] }] };
    }
    case "juegos": {
      // Deja exactamente estos juegos: los nuevos van a «Sin clasificar», los quitados desaparecen
      const quedan = new Set(op.ids);
      const tiers = t.tiers.map((x) => ({ ...x, juegos: x.juegos.filter((id) => quedan.has(id)) }));
      const pool = t.pool.filter((id) => quedan.has(id));
      const ya = new Set([...tiers.flatMap((x) => x.juegos), ...pool]);
      return { tiers, pool: [...pool, ...op.ids.filter((id) => !ya.has(id))] };
    }
  }
}
