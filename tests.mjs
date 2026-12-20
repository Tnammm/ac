import test from "node:test";
import assert from "node:assert/strict";
import {
  growth,
  hpDelta,
  advise,
  calcBone,
  expand,
  validPalette,
  glitch,
} from "./src/domain.ts";
const player = {
  id: "player-1",
  name: "Example player",
  species: "Carnotaurus",
  health: 1656,
  maxHealth: 1800,
  growth: 0.85,
  online: true,
  steamId: "76561198000000000",
  server: "Test server",
};
test("Growth", () => assert.equal(growth(player), 85));
test("HP", () =>
  assert.equal(hpDelta(player, { ...player, health: 1600 }, 1).value, -56));
test("Server change", () =>
  assert.equal(
    hpDelta(player, { ...player, server: "B", health: 1600 }, 1),
    undefined,
  ));
test("Bones", () => assert.equal(calcBone(600, 90, 100), 7));
test("Colors", () =>
  Object.values(glitch).forEach((p) => assert.ok(validPalette(expand(p)))));
test("Suggestions", () => assert.equal(advise(player, 1).length, 3));
