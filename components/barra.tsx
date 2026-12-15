import Link from "next/link";

export function Logo() {
  return (
    <Link href="/" className="logo" aria-label="Tiers, inicio">
      <span className="barras"><i /><i /><i /><i /><i /></span>Tiers
    </Link>
  );
}

const PASOS = [
  { n: 1, texto: "Elegir juegos", href: "/juegos" },
  { n: 2, texto: "Clasificar", href: "/juegos/tablero" },
  { n: 3, texto: "Compartir", href: null },
];

export function Barra({ paso, children }: { paso: 1 | 2; children?: React.ReactNode }) {
  return (
    <nav className="nav">
      <Logo />
      <span className="pasos">
        {PASOS.map((p, i) => {
          const contenido = <><span className="n">{p.n}</span>{p.texto}</>;
          return (
            <span key={p.n} style={{ display: "contents" }}>
              {i > 0 && <span>—</span>}
              {p.n === paso ? <b>{contenido}</b>
                : p.n < paso && p.href ? <Link className="hecho" href={p.href}>{contenido}</Link>
                : <span>{contenido}</span>}
            </span>
          );
        })}
      </span>
      <span className="hueco" />
      {children}
    </nav>
  );
}
