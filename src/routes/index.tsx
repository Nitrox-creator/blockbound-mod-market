import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { OptionsPanel } from "@/components/game/OptionsPanel";
import { BUILTIN_MODS, type Mod } from "@/game/mods";
import { DEFAULT_SETTINGS, loadActiveId, loadInstalled, loadSettings, saveActiveId, saveInstalled, saveSettings, type Settings } from "@/game/storage";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Cubeterre — jeu de cubes dans le navigateur" },
      { name: "description", content: "Construisez, explorez et survivez en vue subjective. Mods RPG, Dark Souls, horreur et store communautaire." },
      { property: "og:title", content: "Cubeterre" },
      { property: "og:description", content: "Jeu de cubes en vue subjective avec store de mods communautaire." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Menu,
});

function Menu() {
  const [installed, setInstalled] = useState<Mod[]>([]);
  const [active, setActive] = useState("vanilla");
  const [settings, setSettings] = useState<Settings>(DEFAULT_SETTINGS);
  const navigate = useNavigate();
  useEffect(() => { setInstalled(loadInstalled()); setActive(loadActiveId()); setSettings(loadSettings()); }, []);
  const mods = [...BUILTIN_MODS, ...installed];
  const pick = (id: string) => { setActive(id); saveActiveId(id); };
  const remove = (id: string) => { const n = installed.filter((m) => m.id !== id); setInstalled(n); saveInstalled(n); if (active === id) pick("vanilla"); };

  return (
    <main className="min-h-screen bg-background text-foreground menu-bg">
      <div className="mx-auto max-w-5xl px-4 py-10">
        <header className="text-center">
          <h1 className="font-pixel text-5xl sm:text-7xl text-primary drop-shadow-[0_4px_0_var(--color-shadow)]">CUBETERRE</h1>
          <p className="mt-3 text-muted-foreground">Construisez, explorez, survivez — en vue subjective, dans votre navigateur.</p>
        </header>
        <div className="mt-8 flex flex-wrap justify-center gap-3">
          <Button size="lg" className="font-pixel px-10" onClick={() => navigate({ to: "/play" })}>Jouer</Button>
          <Dialog>
            <DialogTrigger asChild><Button size="lg" variant="secondary" className="font-pixel">Options</Button></DialogTrigger>
            <DialogContent><DialogHeader><DialogTitle className="font-pixel">Options</DialogTitle></DialogHeader>
              <OptionsPanel value={settings} onChange={(s) => { setSettings(s); saveSettings(s); }} />
            </DialogContent>
          </Dialog>
          <Button size="lg" variant="outline" className="font-pixel" asChild><Link to="/store">Store de mods</Link></Button>
        </div>
        <section className="mt-12">
          <h2 className="font-pixel text-xl mb-4">Choisir un mod</h2>
          <div className="grid gap-3 sm:grid-cols-2">
            {mods.map((m) => (
              <div key={m.id} role="button" tabIndex={0} onClick={() => pick(m.id)} onKeyDown={(e) => e.key === "Enter" && pick(m.id)}
                className={`block-card cursor-pointer p-4 text-left ${active === m.id ? "ring-3 ring-primary" : ""}`}>
                <div className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-2">
                  <div className="min-w-0">
                    <h3 className="font-pixel text-base truncate">{m.name}</h3>
                    <p className="text-xs text-muted-foreground">par {m.author}{m.builtin ? " · inclus" : " · installé"}</p>
                  </div>
                  {active === m.id ? <span className="text-xs font-pixel text-primary">ACTIF</span> : !m.builtin && (
                    <button className="text-xs text-destructive underline" onClick={(e) => { e.stopPropagation(); remove(m.id); }}>Retirer</button>
                  )}
                </div>
                <p className="mt-2 text-sm">{m.description}</p>
              </div>
            ))}
          </div>
        </section>
        <section className="mt-12 block-card p-5 text-sm">
          <h2 className="font-pixel text-base mb-3">Commandes</h2>
          <div className="grid gap-1 sm:grid-cols-2">
            <p>ZQSD / WASD — se déplacer</p><p>Espace — sauter · Maj — sprinter (descendre en créatif)</p>
            <p>Clic gauche — miner / attaquer</p><p>Clic droit — poser un bloc</p>
            <p>1-9, 0 ou molette — choisir un bloc</p><p>E — table de craft ou feu de camp</p>
            <p>C — ouvrir l'atelier · créatif : Espace pour voler</p>
            <p>Survie : récoltez et dépensez vos blocs pour construire</p>
            <p>Échap — pause</p>
            <p className="sm:col-span-2">Tactile — pavé directionnel, glisser pour regarder, boutons d'action</p>
          </div>
        </section>
      </div>
    </main>
  );
}
