# Tiers

Tier list de juegos de Steam para decidir a qué jugar: eliges los juegos, pasas el ratón por una portada y crece con su tráiler, y los colocas de S a D. La lista se comparte con un enlace.

## Cómo funciona

1. **Elegir juegos** (`/juegos`): buscador de Steam y más vendidos por categoría (cooperativo, gratis, indies). Al pasar el ratón sale el microtráiler.
2. **Clasificar** (`/juegos/tablero`): arrastrar con ratón o dedo, filas editables, ficha con tráiler, valoración, modos y precio.
3. **Compartir**: el tablero va codificado en `?l=` (base64url); quien lo abre trabaja sobre una copia aparte. También se puede descargar como imagen.

El estado vive en `localStorage`; no hay base de datos.

## Datos de Steam

Todo sale de la tienda pública, sin clave:

- `IStoreBrowseService/GetItems`: portadas, tráileres (HLS y microtráiler mp4), reseñas, precio y etiquetas, en lotes de 50.
- `api/storesearch` para buscar y `search/results?json=1&filter=topsellers` para las listas.
- `IStoreService/GetTagList` para los nombres de las etiquetas en español.

Steam no manda cabeceras CORS en sus APIs, por eso pasan por las rutas de `app/api/`. Las imágenes y los vídeos sí se cargan directamente desde su CDN. Las sugerencias filtran contenido adulto con `content_descriptorids`.

## Desarrollo

```sh
pnpm install
pnpm dev
```

`piloto/` es la primera versión en HTML estático (sigue publicada en GitHub Pages).

## Licencia

MIT
