import test from "node:test";
import assert from "node:assert/strict";
import {
  demo,
  growth,
  hpDelta,
  advise,
  calcBone,
  expand,
  validPalette,
  glitch,
} from "./src/domain.ts";
test("Growth", () => assert.equal(growth(demo), 85));
test("HP", () =>
  assert.equal(hpDelta(demo, { ...demo, health: 1600 }, 1).value, -56));
test("Server change", () =>
  assert.equal(
    hpDelta(demo, { ...demo, server: "B", health: 1600 }, 1),
    undefined,
  ));
test("Bones", () => assert.equal(calcBone(600, 90, 100), 7));
test("Colors", () =>
  Object.values(glitch).forEach((p) => assert.ok(validPalette(expand(p)))));
test("Suggestions", () => assert.equal(advise(demo, 1).length, 3));
