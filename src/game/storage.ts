import { parseModConfig, type Mod } from "./mods";

export type GameMode = "classic" | "survival" | "creative";
export type Settings = { fov: number; sensitivity: number; renderDistance: number; volume: number; invertY: boolean; showFps: boolean; gameMode: GameMode };
export const DEFAULT_SETTINGS: Settings = { fov: 75, sensitivity: 1, renderDistance: 1, volume: 0.6, invertY: false, showFps: true, gameMode: "classic" };

const S_KEY = "cubeterre.settings";
const M_KEY = "cubeterre.installedMods";
const A_KEY = "cubeterre.activeMod";

function read<T>(k: string, fb: T): T {
  try { const v = localStorage.getItem(k); return v ? { ...fb, ...JSON.parse(v) } : fb; } catch { return fb; }
}
export const loadSettings = (): Settings => read(S_KEY, DEFAULT_SETTINGS);
export const saveSettings = (s: Settings) => localStorage.setItem(S_KEY, JSON.stringify(s));

export function loadInstalled(): Mod[] {
  try {
    const stored: unknown = JSON.parse(localStorage.getItem(M_KEY) ?? "[]");
    if (!Array.isArray(stored)) return [];
    return stored.flatMap((entry): Mod[] => {
      if (!entry || typeof entry !== "object") return [];
      const mod = entry as Record<string, unknown>;
      const config = parseModConfig(mod["config"]);
      if (!config || typeof mod["id"] !== "string" || typeof mod["name"] !== "string" ||
          typeof mod["author"] !== "string" || typeof mod["description"] !== "string") return [];
      return [{ id: mod["id"], name: mod["name"], author: mod["author"], description: mod["description"], config }];
    });
  } catch { return []; }
}
export const saveInstalled = (m: Mod[]) => localStorage.setItem(M_KEY, JSON.stringify(m));
export const loadActiveId = () => localStorage.getItem(A_KEY) ?? "vanilla";
export const saveActiveId = (id: string) => localStorage.setItem(A_KEY, id);
