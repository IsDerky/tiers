import { lista } from "@/lib/steam";
import { CATEGORIAS, type Categoria } from "@/lib/tipos";

export async function GET(req: Request) {
  const cat = new URL(req.url).searchParams.get("cat") as Categoria;
  if (!CATEGORIAS.some((c) => c.id === cat)) return Response.json({ error: "categoría desconocida" }, { status: 400 });
  const juegos = await lista(cat);
  return Response.json({ juegos }, { headers: { "Cache-Control": "public, s-maxage=21600, stale-while-revalidate=86400" } });
}
