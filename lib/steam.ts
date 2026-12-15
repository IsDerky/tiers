import type { Categoria, Juego } from "./tipos";

// Todo sale de la tienda pública de Steam; ninguna llamada necesita clave.
const CDN = "https://shared.akamai.steamstatic.com/store_item_assets/";
const VIDEO = "https://video.akamai.steamstatic.com/store_trailers/";
const CONTEXTO = { language: "spanish", country_code: "ES" };
const SEIS_HORAS = 21600;

type ItemSteam = {
  appid: number;
  name: string;
  success: number;
  visible?: boolean;
  type?: number;
  is_free?: boolean;
  content_descriptorids?: number[];
  tagids?: number[];
  categories?: { supported_player_categoryids?: number[] };
  basic_info?: { short_description?: string };
  reviews?: { summary_filtered?: { review_count: number; percent_positive: number; review_score: number; review_score_label: string } };
  assets?: Record<string, string>;
  trailers?: {
    highlights?: Trailer[];
    other_trailers?: Trailer[];
  };
  best_purchase_option?: {
    formatted_final_price?: string;
    formatted_original_price?: string;
    discount_pct?: number;
  };
};
type Trailer = {
  microtrailer?: { filename: string; type: string }[];
  adaptive_trailers?: { cdn_path: string; encoding: string }[];
};

let etiquetas: { mapa: Map<number, string>; hasta: number } | null = null;

async function nombresDeEtiquetas(): Promise<Map<number, string>> {
  if (etiquetas && etiquetas.hasta > Date.now()) return etiquetas.mapa;
  try {
    const r = await fetch("https://api.steampowered.com/IStoreService/GetTagList/v1/?language=spanish", {
      next: { revalidate: 86400 },
    });
    const d = await r.json();
    const mapa = new Map<number, string>(d.response.tags.map((t: { tagid: number; name: string }) => [t.tagid, t.name]));
    etiquetas = { mapa, hasta: Date.now() + 86400_000 };
    return mapa;
  } catch {
    return new Map();
  }
}

// Categorías de jugadores de Steam: 38 coop en línea, 48 coop LAN, 39 y 24 pantalla compartida, 49/36 PvP, 2 un jugador
function modos(cats: number[]): string[] {
  const m: string[] = [];
  if (cats.includes(38)) m.push("Coop en línea");
  if (cats.includes(48)) m.push("Coop en LAN");
  if (cats.includes(39) || cats.includes(24)) m.push("Pantalla compartida");
  if (!m.length && cats.includes(9)) m.push("Cooperativo");
  if (cats.includes(49) || cats.includes(36)) m.push("PvP");
  if (!m.length && cats.includes(1)) m.push("Multijugador");
  return m;
}

function mapear(i: ItemSteam, tags: Map<number, string>): Juego {
  const a = i.assets ?? {};
  const url = (f?: string) => (f && a.asset_url_format ? CDN + a.asset_url_format.replace("${FILENAME}", f) : null);
  const cabecera = url(a.header) ?? `${CDN}steam/apps/${i.appid}/header.jpg`;
  const t = i.trailers?.highlights?.[0] ?? i.trailers?.other_trailers?.[0];
  const hls = t?.adaptive_trailers?.find((x) => x.encoding === "hls_h264")?.cdn_path;
  const micro = t?.microtrailer?.find((x) => x.type === "video/mp4")?.filename;
  const cats = i.categories?.supported_player_categoryids ?? [];
  const rv = i.reviews?.summary_filtered;
  const p = i.best_purchase_option;
  return {
    id: i.appid,
    nombre: i.name,
    portada: url(a.library_capsule) ?? cabecera,
    vertical: !!a.library_capsule,
    cabecera,
    hero: url(a.library_hero),
    trailer: hls ? VIDEO + hls : null,
    micro: micro ? VIDEO + micro : null,
    descripcion: i.basic_info?.short_description ?? "",
    generos: (i.tagids ?? []).map((id) => tags.get(id)).filter((x): x is string => !!x).slice(0, 3),
    modos: modos(cats),
    coop: cats.some((c) => [9, 38, 48, 39].includes(c)),
    valoracion: rv?.review_count
      ? { texto: rv.review_score_label, nota: rv.review_score, porcentaje: rv.percent_positive, total: rv.review_count }
      : null,
    precio: i.is_free ? "Gratis" : (p?.formatted_final_price ?? ""),
    precioAntes: p?.discount_pct ? (p.formatted_original_price ?? "") : "",
    descuento: p?.discount_pct ?? 0,
  };
}

// Descriptores de Steam: 1 algo de desnudez, 3 solo adultos, 4 desnudez o sexo frecuente, 5 contenido maduro general
export type Filtro = "normal" | "sugerencias";
function apto(i: ItemSteam, filtro: Filtro): boolean {
  const d = i.content_descriptorids ?? [];
  if (d.includes(3) || d.includes(4)) return false;
  // En las sugerencias no queremos juegos picantes poco conocidos; los grandes (BG3, Cyberpunk…) sí
  if (filtro === "sugerencias" && (d.includes(1) || d.includes(5))) {
    return (i.reviews?.summary_filtered?.review_count ?? 0) >= 5000;
  }
  return true;
}

/** Datos de varios juegos en el orden pedido. Descarta lo que no sea un juego visible o apto. */
export async function juegos(ids: number[], filtro: Filtro = "normal"): Promise<Juego[]> {
  const unicos = [...new Set(ids)].filter((n) => Number.isInteger(n) && n > 0);
  if (!unicos.length) return [];
  const tags = await nombresDeEtiquetas();
  const lotes: number[][] = [];
  for (let i = 0; i < unicos.length; i += 50) lotes.push(unicos.slice(i, i + 50));
  const respuestas = await Promise.all(
    lotes.map(async (lote) => {
      const input = {
        ids: lote.map((appid) => ({ appid })),
        context: CONTEXTO,
        data_request: { include_assets: true, include_trailers: true, include_reviews: true, include_basic_info: true, include_ratings: true, include_tag_count: 6 },
      };
      const r = await fetch(
        `https://api.steampowered.com/IStoreBrowseService/GetItems/v1/?input_json=${encodeURIComponent(JSON.stringify(input))}`,
        { next: { revalidate: SEIS_HORAS } },
      );
      if (!r.ok) return [];
      const d = await r.json();
      return (d.response?.store_items ?? []) as ItemSteam[];
    }),
  );
  const porId = new Map<number, Juego>();
  for (const i of respuestas.flat()) {
    if (i.success === 1 && i.visible !== false && (i.type ?? 0) === 0 && apto(i, filtro)) porId.set(i.appid, mapear(i, tags));
  }
  return unicos.map((id) => porId.get(id)).filter((j): j is Juego => !!j);
}

export async function buscar(q: string): Promise<Juego[]> {
  const termino = q.trim().slice(0, 80);
  if (termino.length < 2) return [];
  const r = await fetch(
    `https://store.steampowered.com/api/storesearch/?term=${encodeURIComponent(termino)}&l=spanish&cc=ES`,
    { next: { revalidate: 3600 } },
  );
  if (!r.ok) return [];
  const d = await r.json();
  const ids = (d.items ?? []).filter((x: { type: string }) => x.type === "app").map((x: { id: number }) => x.id);
  return juegos(ids);
}

const FILTROS: Record<Categoria, string> = {
  ventas: "",
  coop: "&category3=9",
  gratis: "&maxprice=free",
  indie: "&tags=492",
};

/** Listas de la tienda (más vendidos en España, filtrados por categoría). */
export async function lista(cat: Categoria): Promise<Juego[]> {
  const r = await fetch(
    `https://store.steampowered.com/search/results/?json=1&count=48&cc=ES&l=spanish&category1=998&filter=topsellers${FILTROS[cat]}`,
    { next: { revalidate: SEIS_HORAS } },
  );
  if (!r.ok) return [];
  const d = await r.json();
  // El JSON de búsqueda no trae el appid: va dentro de la URL del logo
  const ids = (d.items ?? [])
    .map((x: { logo?: string }) => Number(x.logo?.match(/\/apps\/(\d+)\//)?.[1]))
    .filter(Boolean);
  return juegos(ids, "sugerencias");
}
