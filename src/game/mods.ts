import { z } from "zod";

// A mod is pure data: the engine reads these values, so a published mod can never run code.
export const enemySchema = z.object({
  name: z.string().max(30),
  color: z.string().regex(/^#[0-9a-fA-F]{6}$/),
  health: z.number().min(1).max(500),
  damage: z.number().min(0).max(100),
  speed: z.number().min(0).max(15),
  count: z.number().int().min(0).max(30),
  nightOnly: z.boolean(),
  xp: z.number().min(0).max(1000),
  // "stalker" only moves while the player is not looking at it.
  behavior: z.enum(["chase", "stalker"]),
  size: z.number().min(0.5).max(4),
});

export const modConfigSchema = z.object({
  worldSize: z.union([z.literal(128), z.literal(192), z.literal(256)]).default(128),
  biomes: z.boolean().default(true),
  gravity: z.number().min(2).max(60),
  walkSpeed: z.number().min(1).max(30),
  jumpPower: z.number().min(2).max(30),
  maxHealth: z.number().min(1).max(500),
  regen: z.number().min(0).max(20),
  stamina: z.boolean(),
  staminaMax: z.number().min(10).max(500),
  attackStaminaCost: z.number().min(0).max(100),
  sprintStaminaCost: z.number().min(0).max(100),
  attackDamage: z.number().min(1).max(200),
  rpg: z.boolean(),
  bonfires: z.boolean(),
  flashlight: z.boolean(),
  skyColor: z.string().regex(/^#[0-9a-fA-F]{6}$/),
  nightSkyColor: z.string().regex(/^#[0-9a-fA-F]{6}$/),
  fogColor: z.string().regex(/^#[0-9a-fA-F]{6}$/),
  fogDistance: z.number().min(8).max(200),
  dayLengthSeconds: z.number().min(30).max(3600),
  startTime: z.number().min(0).max(1),
  brightness: z.number().min(0.02).max(2),
  heartbeat: z.boolean(),
  deathMessage: z.string().max(60),
  enemies: z.array(enemySchema).max(5),
});

export type EnemyDef = z.infer<typeof enemySchema>;
export type ModConfig = z.infer<typeof modConfigSchema>;
export type Mod = { id: string; name: string; author: string; description: string; config: ModConfig; builtin?: boolean };

export const VANILLA: ModConfig = {
  worldSize: 128, biomes: true,
  gravity: 26, walkSpeed: 5, jumpPower: 8.4, maxHealth: 20, regen: 0.5,
  stamina: false, staminaMax: 100, attackStaminaCost: 0, sprintStaminaCost: 0, attackDamage: 5,
  rpg: false, bonfires: false, flashlight: false,
  skyColor: "#8fc4f2", nightSkyColor: "#0b1026", fogColor: "#b8d8f5", fogDistance: 90,
  dayLengthSeconds: 600, startTime: 0.3, brightness: 1, heartbeat: false,
  deathMessage: "Vous êtes mort",
  enemies: [{ name: "Zombie", color: "#3f7a3a", health: 20, damage: 3, speed: 2.6, count: 6, nightOnly: true, xp: 5, behavior: "chase", size: 1 }],
};

export const BUILTIN_MODS: Mod[] = [
  { id: "vanilla", builtin: true, name: "Classique", author: "Équipe Cubeterre", description: "Le monde de base : construire, miner, survivre aux zombies la nuit.", config: VANILLA },
  {
    id: "rpg", builtin: true, name: "Chroniques de Bordeciel", author: "Équipe Cubeterre",
    description: "RPG façon Elder Scrolls : gagnez de l'expérience, montez de niveau, augmentez vie et force en chassant bandits et draugrs.",
    config: { ...VANILLA, rpg: true, stamina: true, staminaMax: 120, attackStaminaCost: 8, sprintStaminaCost: 10, maxHealth: 30, regen: 1,
      skyColor: "#a9c8e8", fogColor: "#d7e3ee", deathMessage: "Votre légende s'achève ici",
      enemies: [
        { name: "Bandit", color: "#8a5a2b", health: 25, damage: 4, speed: 3.2, count: 6, nightOnly: false, xp: 20, behavior: "chase", size: 1 },
        { name: "Draugr", color: "#5d7f88", health: 60, damage: 7, speed: 2.2, count: 3, nightOnly: true, xp: 60, behavior: "chase", size: 1.2 },
        { name: "Dragon", color: "#7a1f1f", health: 300, damage: 18, speed: 4, count: 1, nightOnly: false, xp: 500, behavior: "chase", size: 3.2 },
      ] },
  },
  {
    id: "souls", builtin: true, name: "Âmes Cendrées", author: "Équipe Cubeterre",
    description: "Façon Dark Souls : endurance stricte, ennemis brutaux, feux de camp (bloc orange) pour se reposer. Préparez-vous à mourir.",
    config: { ...VANILLA, stamina: true, staminaMax: 80, attackStaminaCost: 22, sprintStaminaCost: 25, maxHealth: 15, regen: 0, attackDamage: 7, bonfires: true,
      skyColor: "#7b7468", nightSkyColor: "#141110", fogColor: "#6e665a", fogDistance: 55, brightness: 0.7, startTime: 0.7,
      deathMessage: "VOUS ÊTES MORT",
      enemies: [
        { name: "Carcasse", color: "#5b5348", health: 30, damage: 6, speed: 3, count: 8, nightOnly: false, xp: 50, behavior: "chase", size: 1 },
        { name: "Chevalier noir", color: "#1e1e24", health: 120, damage: 12, speed: 3.8, count: 2, nightOnly: false, xp: 400, behavior: "chase", size: 1.4 },
      ] },
  },
  {
    id: "horror", builtin: true, name: "Nuit Sans Fin", author: "Équipe Cubeterre",
    description: "Horreur : nuit éternelle, brouillard épais, lampe torche. Quelque chose vous suit… et ne bouge que quand vous ne le regardez pas.",
    config: { ...VANILLA, flashlight: true, heartbeat: true, regen: 0.2, startTime: 0.0, dayLengthSeconds: 3600,
      skyColor: "#050507", nightSkyColor: "#020203", fogColor: "#030304", fogDistance: 22, brightness: 0.08,
      deathMessage: "Il vous a trouvé",
      enemies: [
        { name: "L'Observateur", color: "#e8e4dc", health: 500, damage: 40, speed: 7, count: 1, nightOnly: false, xp: 0, behavior: "stalker", size: 1.3 },
        { name: "Rampant", color: "#2a1414", health: 15, damage: 4, speed: 3.5, count: 5, nightOnly: false, xp: 5, behavior: "chase", size: 0.7 },
      ] },
  },
];

export function parseModConfig(raw: unknown): ModConfig | null {
  const r = modConfigSchema.safeParse(raw);
  return r.success ? r.data : null;
}
