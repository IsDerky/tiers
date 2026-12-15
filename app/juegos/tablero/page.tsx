"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { salasRecientes } from "@/lib/estado";

// Dirección antigua: lleva a la última tier list abierta en este navegador
export default function Pagina() {
  const router = useRouter();
  useEffect(() => {
    const ultima = salasRecientes()[0];
    router.replace(ultima ? `/t/${ultima}` : "/juegos");
  }, [router]);
  return null;
}
