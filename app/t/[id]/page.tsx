import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { TableroCliente } from "@/components/tablero";
import { ID_SALA } from "@/lib/salas";

export const metadata: Metadata = { title: "¿A qué jugamos? · Tiers" };

export default async function Pagina({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!ID_SALA.test(id)) notFound();
  return <TableroCliente sala={id} />;
}
