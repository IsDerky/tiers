import Link from "next/link";

export function Logo() {
  return (
    <Link href="/" className="logo" aria-label="Tiers, inicio">
      <span className="barras"><i /><i /><i /><i /><i /></span>Tiers
    </Link>
  );
}

export function Barra({ paso, sala, children }: { paso: 1 | 2; sala?: string | null; children?: React.ReactNode }) {
  const PASOS = [
    { n: 1, texto: "Elegir juegos", href: sala ? `/juegos?sala=${sala}` : "/juegos" },
    { n: 2, texto: "Clasificar", href: sala ? `/t/${sala}` : null },
    { n: 3, texto: "Compartir", href: null },
  ];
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
                : p.href && p.n !== paso && sala ? <Link className="hecho" href={p.href}>{contenido}</Link>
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
