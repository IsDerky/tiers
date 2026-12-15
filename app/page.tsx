import { Logo } from "@/components/barra";
import { Icono } from "@/components/iconos";
import { PanelSteam } from "@/components/panel-steam";
import { juegos, lista } from "@/lib/steam";

export const revalidate = 21600;

const DESTACADO = 1426210; // It Takes Two: arte del panel de Steam

export default async function Inicio() {
  const [coop, [destacado]] = await Promise.all([lista("coop"), juegos([DESTACADO])]);
  const portadas = coop.filter((j) => j.vertical).map((j) => j.portada);
  const mosaico = portadas.length ? Array.from({ length: 63 }, (_, i) => portadas[i % portadas.length]) : [];

  return (
    <main className="inicio">
      <div className="mosaico" aria-hidden="true">
        {mosaico.map((p, i) => <div key={i} style={{ backgroundImage: `url("${p}")` }} />)}
      </div>
      <div className="velo" />
      <header className="barra">
        <Logo />
        <nav className="enlaces">
          <a href="/juegos">Juegos</a>
          <span>Películas <span className="pronto">Pronto</span></span>
          <span>Anime <span className="pronto">Pronto</span></span>
        </nav>
      </header>
      <div className="cabecera">
        <h1>¿A qué jugamos?</h1>
        <p className="lema">Elige unos cuantos juegos de Steam, mira sus tráileres y ordénalos de «¡este!» a «ni de broma».</p>
      </div>
      <div className="paneles">
        <PanelSteam fondo={destacado?.hero ?? destacado?.cabecera ?? null} trailer={destacado?.trailer ?? null} />
        <div className="panel apagado">
          <span className="ico"><Icono n="peli" /></span>
          <div className="txt"><h2>Películas</h2><p>Con pósters y tráileres.</p><span className="pronto">Pronto</span></div>
        </div>
        <div className="panel apagado">
          <span className="ico"><Icono n="estrella" /></span>
          <div className="txt"><h2>Anime</h2><p>Series y películas de anime.</p><span className="pronto">Pronto</span></div>
        </div>
      </div>
    </main>
  );
}
