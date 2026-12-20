import { useEffect, useRef, useState } from "react";
import * as T from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";

const files: [RegExp, string][] = [
  [/carnotaurus|carno/i, "/models/carnotaurus.glb"],
  [/pachycephalosaurus|pachy/i, "/models/pachycephalosaurus.glb"],
  [/tyrannosaurus|trex|t-rex/i, "/models/tyrannosaurus.glb"],
];
export function modelFor(species?: string) {
  return files.find(([pattern]) => pattern.test(species ?? ""))?.[1];
}

export default function DinoModel({
  species,
  compact = false,
}: {
  species?: string;
  compact?: boolean;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [message, setMessage] = useState("");
  const model = modelFor(species);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (!model) {
      setMessage(species ? `Chưa có model GLB cho ${species}` : "Chưa có loài để hiển thị");
      return;
    }
    let renderer: T.WebGLRenderer;
    try {
      renderer = new T.WebGLRenderer({ alpha: true, antialias: false, powerPreference: "low-power" });
    } catch {
      setMessage("WebGL không khả dụng");
      return;
    }
    const scene = new T.Scene();
    const camera = new T.PerspectiveCamera(32, 1, 0.01, 100);
    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enablePan = false;
    controls.enableDamping = false;
    scene.add(new T.HemisphereLight(0xffffff, 0x6d7c8a, 2));
    const key = new T.DirectionalLight(0xfff5e8, 2.2);
    key.position.set(4, 7, 5);
    scene.add(key);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.25));
    renderer.outputColorSpace = T.SRGBColorSpace;
    renderer.domElement.style.width = "100%";
    renderer.domElement.style.height = "100%";
    renderer.domElement.style.display = "block";
    el.appendChild(renderer.domElement);
    let root: T.Object3D | undefined;
    let disposed = false;
    const draw = () => renderer.render(scene, camera);
    controls.addEventListener("change", draw);
    const resize = new ResizeObserver(() => {
      const width = Math.max(1, el.clientWidth);
      const height = Math.max(1, el.clientHeight);
      camera.aspect = width / height;
      camera.updateProjectionMatrix();
      renderer.setSize(width, height, false);
      draw();
    });
    resize.observe(el);
    new GLTFLoader().load(
      model,
      (gltf) => {
        if (disposed) {
          gltf.scene.traverse((o) => {
            if (o instanceof T.Mesh) {
              o.geometry.dispose();
              const mats = Array.isArray(o.material) ? o.material : [o.material];
              mats.forEach((m) => m.dispose());
            }
          });
          return;
        }
        root = gltf.scene;
        const box = new T.Box3().setFromObject(root);
        const size = box.getSize(new T.Vector3());
        const center = box.getCenter(new T.Vector3());
        root.position.sub(center);
        const scale = Math.max(size.x, size.y, size.z);
        const distance = Math.max(2.8, scale * 1.65);
        camera.position.set(0, size.y * 0.12, distance);
        camera.near = Math.max(0.01, scale / 1000);
        camera.far = scale * 20;
        camera.updateProjectionMatrix();
        controls.target.set(0, 0, 0);
        controls.minDistance = scale * 0.7;
        controls.maxDistance = scale * 4;
        scene.add(root);
        resize.disconnect();
        resize.observe(el);
        setMessage("");
        draw();
      },
      undefined,
      () => setMessage("Model GLB không tải được"),
    );
    return () => {
      disposed = true;
      resize.disconnect();
      controls.dispose();
      if (root)
        root.traverse((o) => {
          if (o instanceof T.Mesh) {
            o.geometry.dispose();
            const mats = Array.isArray(o.material) ? o.material : [o.material];
            mats.forEach((m) => m.dispose());
          }
        });
      renderer.dispose();
      renderer.domElement.remove();
    };
  }, [model, species]);
  return (
    <div
      aria-label={species ? `${species} 3D model` : "Dinosaur model"}
      style={{ height: compact ? 150 : 320, position: "relative" }}
      ref={ref}
    >
      {message && <small>{message}</small>}
    </div>
  );
}
