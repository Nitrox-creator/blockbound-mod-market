import { describe, expect, it } from "vitest";
import { B, World } from "./world";

describe("World", () => {
  it("supports larger configured dimensions and keeps out-of-bounds blocks empty", () => {
    const world = new World(1234, 192, false);

    expect(world.size).toBe(192);
    world.set(191, 10, 191, B.BRICK);
    expect(world.get(191, 10, 191)).toBe(B.BRICK);
    expect(world.get(192, 10, 191)).toBe(B.AIR);
    expect(world.biomeAt(20, 20)).toBe("Plaines");
  });

  it("generates distinct biome regions when biome generation is enabled", () => {
    const world = new World(1234, 128, true);
    const generatedBiomes = new Set<string>();

    for (let x = 0; x < world.size; x += 8)
      for (let z = 0; z < world.size; z += 8)
        generatedBiomes.add(world.biomeAt(x, z));

    expect(generatedBiomes.size).toBeGreaterThan(1);
  });
});
