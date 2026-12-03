import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from "react";
import { Button } from "@/components/ui/button";
import { OptionsPanel } from "@/components/game/OptionsPanel";
import { CRAFTING_RECIPES, Game, HOTBAR, type Hud, type TouchKey } from "@/game/engine";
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
  const [touchDevice, setTouchDevice] = useState(false);
  const lookPointer = useRef<{ id: number; x: number; y: number } | null>(null);
  useEffect(() => {
    const media = window.matchMedia?.("(pointer: coarse)");
    const updateTouchDevice = () => setTouchDevice(Boolean(media?.matches || navigator.maxTouchPoints > 0));
    updateTouchDevice();
    media?.addEventListener("change", updateTouchDevice);
    const id = loadActiveId();
    const mod = [...BUILTIN_MODS, ...loadInstalled()].find((m) => m.id === id);
    setModName(mod?.name ?? "Classique");
    if (!ref.current) return () => media?.removeEventListener("change", updateTouchDevice);
    const g = new Game(ref.current, mod?.config ?? VANILLA, loadSettings(), setHud);
    game.current = g;
    return () => {
      media?.removeEventListener("change", updateTouchDevice);
      g.dispose();
    };
  }, []);
  const change = (s: Settings) => { setSettings(s); saveSettings(s); game.current?.applySettings(s); };
  const holdKey = (code: TouchKey) => ({
    onPointerDown: (event: ReactPointerEvent<HTMLButtonElement>) => {
      event.preventDefault();
      event.currentTarget.setPointerCapture(event.pointerId);
      game.current?.setTouchKey(code, true);
    },
    onPointerUp: () => game.current?.setTouchKey(code, false),
    onPointerCancel: () => game.current?.setTouchKey(code, false),
    onLostPointerCapture: () => game.current?.setTouchKey(code, false),
  });
  const startLook = (event: ReactPointerEvent<HTMLDivElement>) => {
    lookPointer.current = { id: event.pointerId, x: event.clientX, y: event.clientY };
    event.currentTarget.setPointerCapture(event.pointerId);
  };
  const moveLook = (event: ReactPointerEvent<HTMLDivElement>) => {
    const pointer = lookPointer.current;
    if (!pointer || pointer.id !== event.pointerId) return;
    game.current?.look(event.clientX - pointer.x, event.clientY - pointer.y);
    pointer.x = event.clientX;
    pointer.y = event.clientY;
  };
  const endLook = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (lookPointer.current?.id === event.pointerId) lookPointer.current = null;
  };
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
            <p>{modName} · {hud.timeLabel} · {hud.biome} · Monde {hud.worldSize}×{hud.worldSize}{settings.showFps ? ` · ${hud.fps} FPS` : ""}</p>
            <p>Mode : {hud.gameMode === "creative" ? "Créatif" : hud.gameMode === "survival" ? "Survie" : "Classique"}</p>
            {hud.quest && <p>{hud.quest}</p>}
            {hud.souls > 0 && <p>Âmes : {hud.souls}</p>}
            {hud.gameMode === "survival" && <p className="max-w-72">Inventaire : {Object.entries(hud.inventory).filter(([, count]) => count > 0).map(([block, count]) => `${BLOCK_NAMES[Number(block)]} ${count}`).join(" · ") || "vide"}</p>}
          </div>
          {hud.message && <p className="absolute left-1/2 top-1/3 -translate-x-1/2 text-base">{hud.message}</p>}
          <div className="absolute bottom-20 left-1/2 -translate-x-1/2 space-y-1">
            {bar(hud.health, hud.maxHealth, "bg-red-600")}
            {hud.staminaMax > 0 && game.current?.cfg.stamina && bar(hud.stamina, hud.staminaMax, "bg-green-500")}
            {game.current?.cfg.rpg && <div className="flex items-center gap-2">{bar(hud.xp, hud.xpNext, "bg-sky-400")}<span>Niv. {hud.level}</span></div>}
          </div>
          <div className={`absolute bottom-3 left-1/2 flex max-w-[calc(100vw-1rem)] -translate-x-1/2 gap-1 overflow-x-auto ${touchDevice ? "pointer-events-auto" : ""}`}>
            {HOTBAR.map((b, i) => (
              <button key={b} type="button" aria-label={`${i < 9 ? i + 1 : i === 9 ? 0 : "molette"} : ${BLOCK_NAMES[b]}`} onClick={() => game.current?.selectSlot(i)}
                className={`h-12 w-12 shrink-0 border-2 bg-black/50 flex flex-col items-center justify-center text-[9px] text-center sm:w-14 ${touchDevice ? "pointer-events-auto" : ""} ${hud.slot === i ? "border-white" : "border-white/30"}`}>
                <span>{i < 9 ? i + 1 : i === 9 ? 0 : "↻"}</span><span>{BLOCK_NAMES[b]}</span>
                <span>{hud.gameMode === "survival" ? hud.inventory[b] ?? 0 : "∞"}</span>
              </button>
            ))}
          </div>
        </div>
      )}
      {hud?.locked && touchDevice && !hud.dead && (
        <div className="pointer-events-none absolute inset-0 select-none text-white font-pixel text-xs">
          <div
            aria-label="Tourner la caméra"
            className="pointer-events-auto absolute right-0 top-1/4 bottom-40 w-1/2 touch-none"
            onPointerDown={startLook}
            onPointerMove={moveLook}
            onPointerUp={endLook}
            onPointerCancel={endLook}
            onLostPointerCapture={endLook}
          />
          <div className="pointer-events-auto absolute bottom-28 left-4 grid grid-cols-3 gap-1 touch-none">
            <span />
            <button type="button" aria-label="Avancer" className="touch-key" {...holdKey("KeyW")}>Z</button>
            <span />
            <button type="button" aria-label="Aller à gauche" className="touch-key" {...holdKey("KeyA")}>Q</button>
            <button type="button" aria-label="Reculer" className="touch-key" {...holdKey("KeyS")}>S</button>
            <button type="button" aria-label="Aller à droite" className="touch-key" {...holdKey("KeyD")}>D</button>
          </div>
          <div className="pointer-events-auto absolute bottom-28 right-4 flex flex-col gap-2">
            <button type="button" className="touch-key" onClick={() => game.current?.attack()}>Miner / attaquer</button>
            <button type="button" className="touch-key" onClick={() => game.current?.place()}>Poser</button>
            {(game.current?.hasCraftingTableNearby() || hud.gameMode !== "classic") && <button type="button" className="touch-key" onClick={() => game.current?.toggleCrafting()}>Craft</button>}
            {(game.current?.cfg.bonfires || hud.gameMode === "survival") && <button type="button" className="touch-key" onClick={() => game.current?.restAtBonfire()}>Feu de camp</button>}
            <button type="button" className="touch-key" {...holdKey("Space")}>Sauter</button>
            <button type="button" className="touch-key" {...holdKey("ShiftLeft")}>Sprinter</button>
          </div>
          <button type="button" className="touch-key pointer-events-auto absolute right-3 top-3" onClick={() => game.current?.pauseTouch()}>Pause</button>
        </div>
      )}
      {hud?.craftingOpen && (
        <div className="absolute inset-0 z-20 flex items-center justify-center bg-black/70 p-4">
          <section className="w-full max-w-lg space-y-4 rounded-md bg-card p-5 text-card-foreground shadow-xl">
            <div className="flex items-center justify-between gap-3">
              <div><h2 className="font-pixel text-2xl">Table de craft</h2><p className="text-sm text-muted-foreground">Fabriquez des blocs avec vos ressources.</p></div>
              <Button variant="outline" onClick={() => game.current?.resumeFromCrafting()}>Fermer</Button>
            </div>
            <div className="grid gap-2 sm:grid-cols-2">
              {CRAFTING_RECIPES.map((recipe) => (
                <div key={recipe.id} className="rounded border border-border p-3">
                  <p className="font-pixel">{recipe.name}</p>
                  <p className="mt-1 text-xs text-muted-foreground">
                    {recipe.ingredients.map(({ block, count }) => `${count} × ${BLOCK_NAMES[block]}`).join(" + ")}
                    {recipe.table && <span> · table requise</span>}
                  </p>
                  <Button size="sm" className="mt-3 w-full" disabled={!game.current?.canCraft(recipe.id)}
                    onClick={() => game.current?.craft(recipe.id)}>Fabriquer</Button>
                </div>
              ))}
            </div>
          </section>
        </div>
      )}
      {hud && !hud.locked && !hud.craftingOpen && (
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
                <Button className="w-full font-pixel" onClick={() => touchDevice ? game.current?.startTouch() : game.current?.lock()}>
                  {touchDevice ? "Jouer" : "Cliquer pour jouer"}
                </Button>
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
