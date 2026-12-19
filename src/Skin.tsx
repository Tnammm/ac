import { useEffect, useRef, useState } from "react";
import * as T from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { expand, glitch, natural, validPalette, type Dino } from "./domain";
import { download, useSaved } from "./store";
function Preview({ colors }: { colors: string[] }) {
  const ref = useRef<HTMLDivElement>(null);
  const update = useRef<(c: string[]) => void>(() => {});
  useEffect(() => {
    const el = ref.current!;
    let r: T.WebGLRenderer;
    try {
      r = new T.WebGLRenderer({ alpha: true, antialias: true });
    } catch {
      el.textContent = "WebGL không khả dụng";
      return;
    }
    el.appendChild(r.domElement);
    const scene = new T.Scene(),
      cam = new T.PerspectiveCamera(32, 1, 0.1, 100);
    const controls = new OrbitControls(cam, r.domElement);
    cam.position.set(3, 2, 8);
    controls.minDistance = 3;
    controls.maxDistance = 18;
    controls.enablePan = false;
    const mats = colors.map(
      (color) => new T.MeshStandardMaterial({ color, flatShading: true }),
    );
    const shapes = [
      new T.SphereGeometry(1, 14, 10),
      new T.ConeGeometry(1, 1, 7),
    ];
    function part(
      i: number,
      x: number,
      y: number,
      z: number,
      a: number,
      b: number,
      c: number,
      angle = 0,
      shape = 0,
    ) {
      const o = new T.Mesh(shapes[shape], mats[i]);
      o.position.set(x, y, z);
      o.scale.set(a, b, c);
      o.rotation.z = angle;
      scene.add(o);
    }
    part(0, 0, 0.1, 0, 1.02, 0.54, 0.46, 0.14);
    part(2, 0.1, -0.08, 0, 0.85, 0.42, 0.43, 0.13);
    part(0, 0.82, 0.51, 0, 0.4, 0.68, 0.38, -0.73);
    part(0, 1.36, 0.89, 0, 0.49, 0.43, 0.39);
    part(3, 1.69, 0.8, 0, 0.43, 0.26, 0.33);
    part(2, 1.65, 0.57, 0, 0.44, 0.105, 0.32);
    for (let i = 0; i < 14; i++) {
      const k = 1 - i / 15;
      part(
        i % 4 === 2 ? 1 : 8,
        -0.75 - i * 0.146,
        0.11 + i * i * 0.002,
        0,
        0.32 * k + 0.12,
        0.365 * k,
        0.33 * k,
        -i * 0.02,
      );
    }
    for (let i = 0; i < 10; i++)
      part(
        6,
        -1.2 + i * 0.22,
        0.43 + Math.sin(i * 0.25) * 0.24,
        0,
        0.085,
        0.18,
        0.08,
        0.3,
        1,
      );
    for (const s of [-1, 1]) {
      part(4, 1.48, 0.99, s * 0.36, 0.083, 0.085, 0.047);
      part(5, 1.5, 1, s * 0.4, 0.03, 0.054, 0.018);
      part(7, 1.32, 1.32, 0.26 * s, 0.15, 0.38, 0.1, 0.4, 1);
      part(5, 1.99, 0.86, 0.22 * s, 0.05, 0.033, 0.024);
      for (let j = 0; j < 5; j++)
        part(7, 1.52 + j * 0.11, 0.615, 0.263 * s, 0.04, 0.1, 0.04, Math.PI, 1);
      part(9, 0.68, -0.12, 0.37 * s, 0.115, 0.27, 0.089, 0.4);
      part(8, -0.38, 0.0, 0.35 * s, 0.38, 0.59, 0.24, 0.32);
      part(8, -0.28, -0.67, 0.35 * s, 0.16, 0.45, 0.14, -0.45);
      part(9, -0.33, -1.09, 0.35 * s, 0.095, 0.29, 0.09, 0.26);
      part(7, -0.17, -1.36, 0.35 * s, 0.3, 0.097, 0.16);
      for (let j = 0; j < 5; j++)
        part(
          1,
          j * 0.235 - 0.65,
          0.345 + j * 0.015,
          s * (0.32 + 0.095 * Math.sin(j * 0.7)),
          0.08,
          0.22,
          0.068,
          0.4,
        );
    }
    const sun = new T.DirectionalLight(0xfff7ef, 2.5);
    sun.position.set(4, 6, 3);
    scene.add(sun, new T.HemisphereLight(0xffffff, 0x9db2ca, 1.65));
    function render() {
      r.render(scene, cam);
    }
    controls.addEventListener("change", render);
    const ro = new ResizeObserver(() => {
      cam.aspect = el.clientWidth / Math.max(1, el.clientHeight);
      cam.position.z = Math.max(8, 10 / cam.aspect);
      cam.updateProjectionMatrix();
      controls.update();
      r.setSize(el.clientWidth, el.clientHeight);
      render();
    });
    ro.observe(el);
    update.current = (c) => {
      mats.forEach((m, i) => m.color.set(c[i]));
      render();
    };
    return () => {
      ro.disconnect();
      controls.dispose();
      shapes.forEach((g) => g.dispose());
      mats.forEach((m) => m.dispose());
      r.dispose();
      r.domElement.remove();
    };
  }, []);
  useEffect(() => update.current(colors), [colors]);
  return <div style={{ height: 320 }} ref={ref} />;
}
export default function Skin({
  d,
  apply,
}: {
  d: Dino;
  apply?: (colors: string[]) => void;
}) {
  const base = validPalette(d.palette) ? d.palette : natural;
  const [history, H] = useState([base]),
    [idx, J] = useState(0);
  const [saved, S] = useSaved<{ name: string; colors: string[] }[]>(
    "skins:" + d.species,
    [],
  );
  const c = history[idx];
  function edit(next: string[]) {
    if (!validPalette(next)) return alert("Cần 10 mã màu HEX");
    const list = [...history.slice(0, idx + 1), next].slice(-80);
    H(list);
    J(list.length - 1);
  }
  return (
    <section>
      <h2>{d.species} · 3D minh họa</h2>
      <Preview colors={c} />
      {[
        "Da nền",
        "Vân",
        "Bụng",
        "Mõm",
        "Mắt",
        "Đồng tử",
        "Gai",
        "Sừng",
        "Đùi",
        "Chi",
      ].map((n, i) => (
        <label key={n}>
          {n}
          <input
            type="color"
            value={c[i]}
            onChange={(e) =>
              edit(c.map((v, j) => (i === j ? e.target.value : v)))
            }
          />
        </label>
      ))}
      <h2>Glitch Collection</h2>
      {Object.entries(glitch).map(([n, v]) => (
        <button
          key={n}
          style={{ borderColor: v[0] }}
          onClick={() => edit(expand(v))}
        >
          {n}
        </button>
      ))}
      <p />
      <button disabled={!idx} onClick={() => J(idx - 1)}>
        Undo
      </button>
      <button disabled={idx === history.length - 1} onClick={() => J(idx + 1)}>
        Redo
      </button>
      <button onClick={() => edit(base)}>Reset</button>
      <button
        onClick={() =>
          edit(expand(Object.values(glitch)[Math.floor(Math.random() * 10)]))
        }
      >
        Random Glitch
      </button>
      <button
        onClick={() => {
          const name = prompt("Tên bộ màu");
          if (name) S([...saved, { name, colors: c }]);
        }}
      >
        Lưu preset
      </button>
      {apply && <button onClick={() => apply(c)}>Áp dụng Demo</button>}
      <button onClick={() => download("skin.json", JSON.stringify(c))}>
        Xuất JSON
      </button>
      <label>
        Nhập JSON
        <input
          type="file"
          accept=".json"
          onChange={async (e) => {
            const f = e.target.files?.[0];
            if (f)
              try {
                edit(JSON.parse(await f.text()));
              } catch {
                alert("JSON không hợp lệ");
              }
          }}
        />
      </label>
      <p />
      {saved.map(({ name, colors }, i) => (
        <span key={i}>
          <button onClick={() => edit(colors)}>{name}</button>
          <button onClick={() => S(saved.filter((_, j) => i !== j))}>×</button>
        </span>
      ))}
    </section>
  );
}
