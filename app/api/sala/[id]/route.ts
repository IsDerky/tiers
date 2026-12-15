import { cambiarSala, ID_SALA, salas } from "@/lib/salas";
import { validarOp } from "@/lib/tablero";

type Ctx = { params: Promise<{ id: string }> };
const SIN_CACHE = { "Cache-Control": "no-store" };
const CLIENTE = /^[A-Za-z0-9]{6,20}$/;

// Pulso: marca al cliente como presente y devuelve el tablero solo si cambió desde ?v=
export async function GET(req: Request, { params }: Ctx) {
  const { id } = await params;
  const a = salas();
  if (!a) return Response.json({ error: "Falta configurar la base de datos" }, { status: 503 });
  if (!ID_SALA.test(id)) return Response.json({ error: "Sala no válida" }, { status: 400 });
  const u = new URL(req.url).searchParams;
  const cliente = CLIENTE.test(u.get("c") ?? "") ? u.get("c")! : "anonimo";
  const r = await a.pulso(id, cliente, Number(u.get("v") ?? 0));
  if (!r) return Response.json({ error: "No existe" }, { status: 404, headers: SIN_CACHE });
  return Response.json(r, { headers: SIN_CACHE });
}

export async function POST(req: Request, { params }: Ctx) {
  const { id } = await params;
  if (!salas()) return Response.json({ error: "Falta configurar la base de datos" }, { status: 503 });
  if (!ID_SALA.test(id)) return Response.json({ error: "Sala no válida" }, { status: 400 });
  const op = validarOp((await req.json().catch(() => null))?.op);
  if (!op) return Response.json({ error: "Operación no válida" }, { status: 400 });
  try {
    const r = await cambiarSala(id, op);
    if (!r) return Response.json({ error: "No existe" }, { status: 404 });
    return Response.json(r, { headers: SIN_CACHE });
  } catch {
    return Response.json({ error: "Demasiados cambios a la vez, vuelve a intentarlo" }, { status: 409 });
  }
}
