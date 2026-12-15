import { crearSala, salas } from "@/lib/salas";
import { MAX_JUEGOS } from "@/lib/tablero";

export async function POST(req: Request) {
  if (!salas()) return Response.json({ error: "Falta configurar la base de datos" }, { status: 503 });
  const cuerpo = await req.json().catch(() => null);
  const ids = Array.isArray(cuerpo?.ids)
    ? [...new Set<number>(cuerpo.ids.filter((n: unknown) => Number.isInteger(n) && (n as number) > 0))].slice(0, MAX_JUEGOS)
    : [];
  if (ids.length < 2) return Response.json({ error: "Hacen falta al menos 2 juegos" }, { status: 400 });
  return Response.json({ id: await crearSala(ids) });
}
