// Lee juegos.txt, pide cada juego a la API de la tienda de Steam y genera tierlist.html
// con los datos dentro (un solo archivo que se puede abrir o pasar tal cual).
// Uso: node construir.mjs
import { readFile, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const aqui = dirname(fileURLToPath(import.meta.url));
const espera = (ms) => new Promise((r) => setTimeout(r, ms));

const ids = (await readFile(join(aqui, "juegos.txt"), "utf8"))
  .split(/\r?\n/)
  .map((l) => l.replace(/#.*/, "").trim())
  .filter((l) => /^\d+$/.test(l));

async function existe(url) {
  try {
    const r = await fetch(url, { method: "HEAD" });
    return r.ok;
  } catch {
    return false;
  }
}

// Resumen de reseñas de todas las lenguas. /appreviews redirige a la portada desde dic-2026;
// IStoreBrowseService/GetItems es lo que usa la tienda y no pide clave.
async function valoracion(id) {
  const input = { ids: [{ appid: Number(id) }], context: { language: "spanish", country_code: "ES" }, data_request: { include_reviews: true } };
  try {
    const r = await fetch(`https://api.steampowered.com/IStoreBrowseService/GetItems/v1/?input_json=${encodeURIComponent(JSON.stringify(input))}`);
    const s = (await r.json()).response?.store_items?.[0]?.reviews?.summary_filtered;
    if (!s?.review_count) return null;
    return { texto: s.review_score_label, nota: s.review_score, porcentaje: s.percent_positive, total: s.review_count };
  } catch {
    return null;
  }
}

const juegos = [];
for (const id of ids) {
  const r = await fetch(`https://store.steampowered.com/api/appdetails?appids=${id}&l=spanish&cc=es`);
  const j = await r.json().catch(() => null);
  const d = j?.[id]?.success ? j[id].data : null;
  if (!d) {
    console.warn(`  ${id}: no encontrado, se salta`);
    continue;
  }
  const base = `https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/${id}`;
  const vertical = `${base}/library_600x900.jpg`;
  const pelis = d.movies || [];
  const peli = pelis.find((m) => m.highlight && m.hls_h264) || pelis.find((m) => m.hls_h264);
  const juego = {
    id: Number(id),
    nombre: d.name,
    portada: (await existe(vertical)) ? vertical : d.header_image,
    cabecera: d.header_image,
    trailer: peli?.hls_h264 || null,
    miniatura: peli?.thumbnail || null,
    descripcion: d.short_description || "",
    generos: (d.genres || []).map((g) => g.description).slice(0, 3),
    coop: (d.categories || []).some((c) => /cooperativ|co-op/i.test(c.description)),
    fecha: d.release_date?.date || "",
    precio: d.is_free ? "Gratis" : d.price_overview?.final_formatted || "",
    precioAntes: d.price_overview?.discount_percent ? d.price_overview.initial_formatted : "",
    descuento: d.price_overview?.discount_percent || 0,
    modos: (d.categories || []).map((c) => c.description)
      .filter((c) => /cooperativ|pvp|multijugador|un jugador|pantalla compartida/i.test(c)),
    valoracion: await valoracion(id),
  };
  juegos.push(juego);
  console.log(`  ${id}: ${juego.nombre}${juego.trailer ? "" : " (sin tráiler)"}`);
  await espera(400); // la API de la tienda limita a ~200 peticiones cada 5 min
}

const plantilla = await readFile(join(aqui, "plantilla.html"), "utf8");
const html = plantilla.replace("/*DATOS*/[]", JSON.stringify(juegos).replace(/</g, "\\u003c"));
await writeFile(join(aqui, "tierlist.html"), html);
console.log(`\n${juegos.length} juegos → tierlist.html`);
