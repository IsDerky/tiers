import { buscar } from "@/lib/steam";

export async function GET(req: Request) {
  const q = new URL(req.url).searchParams.get("q") ?? "";
  const juegos = await buscar(q);
  return Response.json({ juegos }, { headers: { "Cache-Control": "public, s-maxage=3600, stale-while-revalidate=86400" } });
}
