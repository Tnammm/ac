import { chromium } from "playwright";
import assert from "node:assert/strict";
const b = await chromium.launch({
  executablePath: process.env.CHROME || "/usr/bin/chromium",
  args: ["--no-sandbox", "--enable-unsafe-swiftshader"],
});
try {
  const p = await b.newPage();
  p.setDefaultTimeout(5000);
  const errors = [];
  p.on("pageerror", (e) => errors.push(String(e)));
  await p.goto("http://localhost:4173");
  for (let i = 0; i < 9; i++) {
    await p.locator("aside button").nth(i).click();
    if (i === 6) await p.getByText("Cyberpunk").click();
  }
  await p.keyboard.press("F11");
  await p.locator(".hud").waitFor();
  await p.keyboard.press("F11");
  await p.locator("aside").waitFor();
  assert.deepEqual(errors, []);
  console.log("9 tabs + HUD OK");
} finally {
  await b.close();
}
