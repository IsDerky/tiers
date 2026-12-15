import type { Metadata } from "next";
import { TableroCliente } from "./tablero";

export const metadata: Metadata = { title: "Clasificar · Tiers" };

export default function Pagina() {
  return <TableroCliente />;
}
