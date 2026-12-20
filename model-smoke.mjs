import { spawn } from "node:child_process";
import { existsSync } from "node:fs";
import test from "node:test";
import assert from "node:assert/strict";
import { chromium } from "playwright";

const chrome = process.env.CHROME_PATH || [
  "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe",
  "C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe",
].find(existsSync);
assert.ok(chrome, "Install Chrome or Edge, or set CHROME_PATH");

test("bundled dinosaur GLBs load and render through Three.js", async () => {
  const command = process.platform === "win32" ? "cmd.exe" : "npm";
  const args = process.platform === "win32"
    ? ["/d", "/s", "/c", "npm.cmd run dev -- --host 127.0.0.1"]
    : ["run", "dev", "--", "--host", "127.0.0.1"];
  const server = spawn(command, args, {
    stdio: "ignore",
    windowsHide: true,
  });
  let browser;
  try {
    let ready = false;
    for (let i = 0; i < 80; i++) {
      try {
        const response = await fetch("http://127.0.0.1:5173/");
        if (response.ok) { ready = true; break; }
      } catch {}
      await new Promise((resolve) => setTimeout(resolve, 250));
    }
    assert.ok(ready, "Vite dev server did not start");
    browser = await chromium.launch({
      executablePath: chrome,
      headless: true,
      args: ["--enable-webgl", "--use-gl=angle", "--use-angle=swiftshader"],
    });
    const page = await browser.newPage();
    const errors = [];
    page.on("pageerror", (error) => errors.push(error.message));
    await page.goto("http://127.0.0.1:5173/");
    const result = await page.evaluate(async () => {
      const THREE = await import("/node_modules/.vite/deps/three.js");
      const { GLTFLoader } = await import("/node_modules/three/examples/jsm/loaders/GLTFLoader.js");
      const loader = new GLTFLoader();
      const files = ["carnotaurus", "pachycephalosaurus", "tyrannosaurus"];
      const scene = new THREE.Scene();
      const camera = new THREE.PerspectiveCamera(35, 1.6, 0.01, 100);
      camera.position.set(0, 1, 6);
      const renderer = new THREE.WebGLRenderer({ alpha: true, antialias: false });
      renderer.setSize(640, 400);
      document.body.appendChild(renderer.domElement);
      const loaded = [];
      for (const name of files) {
        const gltf = await new Promise((resolve, reject) =>
          loader.load(`/models/${name}.glb`, resolve, undefined, reject),
        );
        let meshes = 0;
        gltf.scene.traverse((object) => { if (object.isMesh) meshes++; });
        if (loaded.length === 0) scene.add(gltf.scene);
        loaded.push({ name, meshes, animations: gltf.animations.map((clip) => clip.name) });
      }
      scene.add(new THREE.HemisphereLight(0xffffff, 0x808080, 2));
      renderer.render(scene, camera);
      const rendered = renderer.domElement.width === 640 && renderer.domElement.height === 400;
      renderer.dispose();
      return { loaded, rendered };
    });
    assert.deepEqual(result.loaded.map((model) => model.name), ["carnotaurus", "pachycephalosaurus", "tyrannosaurus"]);
    for (const model of result.loaded) {
      assert.ok(model.meshes > 0, `${model.name} contains no mesh`);
      assert.ok(model.animations.includes("idle"), `${model.name} has no idle clip`);
    }
    assert.equal(result.rendered, true);
    assert.deepEqual(errors, []);
  } finally {
    await browser?.close();
    server.kill();
  }
});
