import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { OptionsPanel } from "@/components/game/OptionsPanel";
import { Game, HOTBAR, type Hud } from "@/game/engine";
import { BLOCK_NAMES } from "@/game/world";
import { BUILTIN_MODS, VANILLA } from "@/game/mods";
import { loadActiveId, loadInstalled, loadSettings, saveSettings, type Settings } from "@/game/storage";

export const Route = createFileRoute("/play")({
  ssr: false,
  head: () => ({ meta: [
    { title: "Jouer — Cubeterre" }, { name: "description", content: "Jouez à Cubeterre en vue subjective." },
    { property: "og:title", content: "Jouer — Cubeterre" }, { property: "og:description", content: "Jeu de cubes en vue subjective." },
    { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary_large_image" },
  ] }),
  component: Play,
});

function Play() {
  const ref = useRef<HTMLDivElement>(null);
  const game = useRef<Game | null>(null);
  const [hud, setHud] = useState<Hud | null>(null);
  const [settings, setSettings] = useState<Settings>(() => loadSettings());
  const [modName, setModName] = useState("");
  useEffect(() => {
    const id = loadActiveId();
    const mod = [...BUILTIN_MODS, ...loadInstalled()].find((m) => m.id === id);
    setModName(mod?.name ?? "Classique");
    if (!ref.current) return;
    const g = new Game(ref.current, mod?.config ?? VANILLA, loadSettings(), setHud);
    game.current = g;
    return () => g.dispose();
  }, []);
  const change = (s: Settings) => { setSettings(s); saveSettings(s); game.current?.applySettings(s); };
  const bar = (v: number, max: number, cls: string) => (
    <div className="h-3 w-56 bg-black/60 border border-white/30"><div className={`h-full ${cls}`} style={{ width: `${Math.max(0, (v / max) * 100)}%` }} /></div>
  );
  return (
    <div className="fixed inset-0 bg-black select-none">
      <div ref={ref} className="absolute inset-0" />
      {hud && (
        <div className="pointer-events-none absolute inset-0 text-white font-pixel text-xs">
          <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 text-xl">+</div>
          <div className="absolute left-3 top-3 space-y-1 drop-shadow">
            <p>{modName} · {hud.timeLabel}{settings.showFps ? ` · ${hud.fps} FPS` : ""}</p>
            {hud.quest && <p>{hud.quest}</p>}
            {hud.souls > 0 && <p>Âmes : {hud.souls}</p>}
          </div>
          {hud.message && <p className="absolute left-1/2 top-1/3 -translate-x-1/2 text-base">{hud.message}</p>}
          <div className="absolute bottom-20 left-1/2 -translate-x-1/2 space-y-1">
            {bar(hud.health, hud.maxHealth, "bg-red-600")}
            {hud.staminaMax > 0 && game.current?.cfg.stamina && bar(hud.stamina, hud.staminaMax, "bg-green-500")}
            {game.current?.cfg.rpg && <div className="flex items-center gap-2">{bar(hud.xp, hud.xpNext, "bg-sky-400")}<span>Niv. {hud.level}</span></div>}
          </div>
          <div className="absolute bottom-3 left-1/2 flex -translate-x-1/2 gap-1">
            {HOTBAR.map((b, i) => (
              <div key={b} className={`w-14 h-12 border-2 bg-black/50 flex items-center justify-center text-[9px] text-center ${hud.slot === i ? "border-white" : "border-white/30"}`}>{i + 1}<br />{BLOCK_NAMES[b]}</div>
            ))}
          </div>
        </div>
      )}
      {hud && !hud.locked && (
        <div className="absolute inset-0 flex items-center justify-center bg-black/70 p-4">
          <div className="w-full max-w-md rounded-md bg-card p-6 text-card-foreground space-y-5">
            {hud.dead ? (
              <>
                <h2 className="font-pixel text-3xl text-destructive text-center">{game.current?.cfg.deathMessage}</h2>
                <Button className="w-full font-pixel" onClick={() => game.current?.respawn()}>Réapparaître</Button>
              </>
            ) : (
              <>
                <h2 className="font-pixel text-2xl text-center">Pause</h2>
                <Button className="w-full font-pixel" onClick={() => game.current?.lock()}>Cliquer pour jouer</Button>
                <OptionsPanel value={settings} onChange={change} />
              </>
            )}
            <Button variant="outline" className="w-full" asChild><Link to="/">Menu principal</Link></Button>
          </div>
        </div>
      )}
    </div>
  );
}
