import { aplicar, filasIniciales, type Op } from "./tablero";
import type { Tablero } from "./tipos";

// Cada sala es un hash con v (versión) y t (tablero en JSON). Los cambios se aplican
// leyendo la última versión y guardando con compare-and-set; si otra persona escribió
// entre medias, se reintenta sobre lo suyo.

const UN_ANO = 60 * 60 * 24 * 365;
const PRESENTE_MS = 8000;

export const ID_SALA = /^[A-Za-z0-9]{10}$/;

export function nuevoId(): string {
  const abc = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789";
  const b = crypto.getRandomValues(new Uint8Array(10));
  return Array.from(b, (n) => abc[n % abc.length]).join("");
}

type Pulso = { v: number; n: number; t?: Tablero } | null;

interface Almacen {
  crear(id: string, t: Tablero): Promise<void>;
  leer(id: string): Promise<{ v: number; t: Tablero } | null>;
  /** Guarda si la versión sigue siendo la esperada. Devuelve la nueva versión o 0. */
  cas(id: string, v: number, t: Tablero): Promise<number>;
  /** Marca a este cliente como presente y devuelve la versión, cuántos hay y el tablero si cambió. */
  pulso(id: string, cliente: string, vConocida: number): Promise<Pulso>;
}

/* ---------- Upstash (REST) ---------- */
const SCRIPT_CAS = `
if redis.call('HGET', KEYS[1], 'v') == ARGV[1] then
  local nv = tonumber(ARGV[1]) + 1
  redis.call('HSET', KEYS[1], 'v', nv, 't', ARGV[2])
  redis.call('EXPIRE', KEYS[1], ARGV[3])
  return nv
end
return 0`;
const SCRIPT_PULSO = `
local ahora = tonumber(ARGV[2])
redis.call('HSET', KEYS[2], ARGV[1], ahora)
redis.call('EXPIRE', KEYS[2], 60)
local p = redis.call('HGETALL', KEYS[2])
local n = 0
for i = 2, #p, 2 do
  if ahora - tonumber(p[i]) < tonumber(ARGV[4]) then n = n + 1 else redis.call('HDEL', KEYS[2], p[i - 1]) end
end
local v = redis.call('HGET', KEYS[1], 'v')
if not v then return {-1, n} end
if v == ARGV[3] then return {tonumber(v), n} end
return {tonumber(v), n, redis.call('HGET', KEYS[1], 't')}`;

function upstash(url: string, token: string): Almacen {
  async function cmd<T>(...args: (string | number)[]): Promise<T> {
    const r = await fetch(url, {
      method: "POST",
      headers: { Authorization: `Bearer ${token}` },
      body: JSON.stringify(args.map(String)),
      cache: "no-store",
    });
    const d = await r.json();
    if (d.error) throw new Error(`Upstash: ${d.error}`);
    return d.result as T;
  }
  const k = (id: string) => `tiers:sala:${id}`;
  return {
    async crear(id, t) {
      await cmd("HSET", k(id), "v", 1, "t", JSON.stringify(t));
      await cmd("EXPIRE", k(id), UN_ANO);
    },
    async leer(id) {
      const [v, t] = await cmd<[string | null, string | null]>("HMGET", k(id), "v", "t");
      return v && t ? { v: Number(v), t: JSON.parse(t) } : null;
    },
    async cas(id, v, t) {
      return Number(await cmd("EVAL", SCRIPT_CAS, 1, k(id), v, JSON.stringify(t), UN_ANO));
    },
    async pulso(id, cliente, vConocida) {
      const r = await cmd<[number, number, string?]>("EVAL", SCRIPT_PULSO, 2, k(id), `tiers:aqui:${id}`,
        cliente, Date.now(), vConocida, PRESENTE_MS);
      if (r[0] === -1) return null;
      return { v: r[0], n: r[1], t: r[2] ? JSON.parse(r[2]) : undefined };
    },
  };
}

/* ---------- Memoria (solo pruebas locales con TIERS_MEMORIA=1) ---------- */
function memoria(): Almacen {
  const g = globalThis as unknown as { __salas?: Map<string, { v: number; t: Tablero }>; __aqui?: Map<string, Map<string, number>> };
  const salas = (g.__salas ??= new Map());
  const aqui = (g.__aqui ??= new Map());
  return {
    async crear(id, t) { salas.set(id, { v: 1, t }); },
    async leer(id) { return salas.get(id) ?? null; },
    async cas(id, v, t) {
      const s = salas.get(id);
      if (!s || s.v !== v) return 0;
      salas.set(id, { v: v + 1, t });
      return v + 1;
    },
    async pulso(id, cliente, vConocida) {
      const p = aqui.get(id) ?? new Map<string, number>();
      aqui.set(id, p);
      p.set(cliente, Date.now());
      for (const [c, ts] of p) if (Date.now() - ts >= PRESENTE_MS) p.delete(c);
      const s = salas.get(id);
      if (!s) return null;
      return { v: s.v, n: p.size, t: s.v === vConocida ? undefined : s.t };
    },
  };
}

let almacen: Almacen | null = null;
export function salas(): Almacen | null {
  if (almacen) return almacen;
  // La integración de Upstash en Vercel crea KV_REST_API_*; la cuenta directa, UPSTASH_REDIS_REST_*
  const url = process.env.KV_REST_API_URL ?? process.env.UPSTASH_REDIS_REST_URL;
  const token = process.env.KV_REST_API_TOKEN ?? process.env.UPSTASH_REDIS_REST_TOKEN;
  if (url && token) almacen = upstash(url, token);
  else if (process.env.TIERS_MEMORIA === "1") almacen = memoria();
  return almacen;
}

export async function crearSala(ids: number[]): Promise<string> {
  const id = nuevoId();
  await salas()!.crear(id, { tiers: filasIniciales(), pool: ids });
  return id;
}

export async function cambiarSala(id: string, op: Op): Promise<{ v: number; t: Tablero } | null> {
  const a = salas()!;
  for (let intento = 0; intento < 6; intento++) {
    const s = await a.leer(id);
    if (!s) return null;
    const nuevo = aplicar(s.t, op);
    if (nuevo === s.t) return s;
    const v = await a.cas(id, s.v, nuevo);
    if (v) return { v, t: nuevo };
  }
  throw new Error("Demasiados cambios a la vez");
}
