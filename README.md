# Tiers

Tier list de juegos de Steam para decidir a qué jugar: eliges los juegos, pasas el ratón por una portada y crece con su tráiler, y los colocas de S a D. La lista se comparte con un enlace.

## Cómo funciona

1. **Elegir juegos** (`/juegos`): buscador de Steam y más vendidos por categoría (cooperativo, gratis, indies). Al pasar el ratón sale el microtráiler.
2. **Clasificar** (`/t/<sala>`): arrastrar con ratón o dedo, filas editables, ficha con tráiler, valoración, modos y precio.
3. **Compartir**: quien abre el enlace de la sala la edita a la vez; los cambios llegan en uno o dos segundos. También se puede descargar como imagen.

## Salas en tiempo real

Cada tier list es una sala en Redis (Upstash): un hash con la versión y el tablero en JSON. El navegador aplica cada cambio al momento y manda la operación (`mover`, `fila`, `anadirFila`, `quitarFila`, `juegos`); el servidor la vuelve a aplicar sobre la última versión con un compare-and-set en Lua, así que dos personas moviendo a la vez no se pisan. Cada navegador pregunta cada 1,5 s si hay versión nueva; la misma llamada marca quién está dentro.

Variables: `KV_REST_API_URL` y `KV_REST_API_TOKEN` (las crea la integración de Upstash en Vercel) o `UPSTASH_REDIS_REST_URL` y `UPSTASH_REDIS_REST_TOKEN`. En local, `TIERS_MEMORIA=1` guarda las salas en memoria.

## Datos de Steam

Todo sale de la tienda pública, sin clave:

- `IStoreBrowseService/GetItems`: portadas, tráileres (HLS y microtráiler mp4), reseñas, precio y etiquetas, en lotes de 50.
- `api/storesearch` para buscar y `search/results?json=1&filter=topsellers` para las listas.
- `IStoreService/GetTagList` para los nombres de las etiquetas en español.

Steam no manda cabeceras CORS en sus APIs, por eso pasan por las rutas de `app/api/`. Las imágenes y los vídeos sí se cargan directamente desde su CDN. Las sugerencias filtran contenido adulto con `content_descriptorids`.

## Desarrollo

```sh
pnpm install
TIERS_MEMORIA=1 pnpm dev
```

`piloto/` es la primera versión en HTML estático (`node piloto/construir.mjs` genera `piloto/tierlist.html`).

## Licencia

MIT
