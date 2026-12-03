import { Slider } from "@/components/ui/slider";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import type { Settings } from "@/game/storage";

export function OptionsPanel({ value, onChange }: { value: Settings; onChange: (s: Settings) => void }) {
  const row = (label: string, k: "fov" | "sensitivity" | "renderDistance" | "volume", min: number, max: number, step: number, fmt: (n: number) => string) => (
    <div className="space-y-2">
      <div className="flex justify-between text-sm"><Label>{label}</Label><span className="text-muted-foreground tabular-nums">{fmt(value[k])}</span></div>
      <Slider aria-label={label} min={min} max={max} step={step} value={[value[k]]} onValueChange={(v) => onChange({ ...value, [k]: v[0] ?? value[k] })} />
    </div>
  );
  return (
    <div className="space-y-5">
      <div className="space-y-2">
        <Label htmlFor="game-mode">Mode de jeu</Label>
        <select id="game-mode" className="w-full rounded-md border bg-background px-3 py-2 text-sm" value={value.gameMode}
          onChange={(e) => {
            const mode = e.target.value;
            onChange({ ...value, gameMode: mode === "survival" || mode === "creative" ? mode : "classic" });
          }}>
          <option value="classic">Classique</option>
          <option value="survival">Survie — récolter et fabriquer</option>
          <option value="creative">Créatif — vol et blocs illimités</option>
        </select>
      </div>
      {row("Champ de vision", "fov", 50, 110, 1, (n) => `${n}°`)}
      {row("Sensibilité souris", "sensitivity", 0.2, 3, 0.1, (n) => n.toFixed(1))}
      {row("Distance d'affichage", "renderDistance", 0.5, 2, 0.1, (n) => `×${n.toFixed(1)}`)}
      {row("Volume", "volume", 0, 1, 0.05, (n) => `${Math.round(n * 100)}%`)}
      <div className="flex items-center justify-between"><Label htmlFor="inv">Inverser l'axe vertical</Label><Switch id="inv" checked={value.invertY} onCheckedChange={(c) => onChange({ ...value, invertY: c })} /></div>
      <div className="flex items-center justify-between"><Label htmlFor="fps">Afficher les FPS</Label><Switch id="fps" checked={value.showFps} onCheckedChange={(c) => onChange({ ...value, showFps: c })} /></div>
    </div>
  );
}
