export type Valoracion = {
  texto: string;
  nota: number; // 1-9, la escala de Steam
  porcentaje: number;
  total: number;
};

export type Juego = {
  id: number;
  nombre: string;
  portada: string; // vertical 600x900 si existe; si no, la cabecera
  vertical: boolean;
  cabecera: string;
  hero: string | null;
  trailer: string | null; // HLS
  micro: string | null; // microtráiler mp4 de pocos segundos
  descripcion: string;
  generos: string[];
  modos: string[];
  coop: boolean;
  valoracion: Valoracion | null;
  precio: string;
  precioAntes: string;
  descuento: number;
};

export type Tier = { id: string; texto: string; color: string; juegos: number[] };
export type Tablero = { tiers: Tier[]; pool: number[] };

export const CATEGORIAS = [
  { id: "ventas", nombre: "Más vendidos" },
  { id: "coop", nombre: "Cooperativo" },
  { id: "gratis", nombre: "Gratis" },
  { id: "indie", nombre: "Indies" },
] as const;
export type Categoria = (typeof CATEGORIAS)[number]["id"];
