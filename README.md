# Tiers

Tier list de juegos de Steam: pasas el ratón por una portada y sale el tráiler. Pensada para decidir a qué jugar.

Esto es el piloto (HTML estático). La versión con Next.js y tableros en tiempo real vendrá en `main` más adelante.

## Uso

```sh
# un appid de Steam por línea
nano juegos.txt
node construir.mjs   # genera tierlist.html con los datos dentro
```

Los datos salen de la API de la tienda de Steam (`appdetails`). Los tráileres son HLS y se reproducen con hls.js.

Para compartir una lista, el botón «Compartir mi lista» copia un enlace con el orden codificado en `?l=`.

## Licencia

MIT
