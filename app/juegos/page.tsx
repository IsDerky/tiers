import type { Metadata } from "next";
import { Selector } from "./selector";

export const metadata: Metadata = { title: "Elegir juegos · Tiers" };

export default function Pagina() {
  return <Selector />;
}
