import { describe, expect, it } from "vitest";
import { modConfigSchema, parseModConfig, VANILLA } from "./mods";

describe("mod world settings", () => {
  it("defaults older mod configs to the original world size and enabled biomes", () => {
    const { worldSize: _worldSize, biomes: _biomes, ...legacyConfig } = VANILLA;

    expect(parseModConfig(legacyConfig)).toMatchObject({ worldSize: 128, biomes: true });
  });

  it("rejects world sizes outside the supported presets", () => {
    expect(modConfigSchema.safeParse({ ...VANILLA, worldSize: 512 }).success).toBe(false);
    expect(parseModConfig({ ...VANILLA, worldSize: 256, biomes: false })).toMatchObject({ worldSize: 256, biomes: false });
  });
});
