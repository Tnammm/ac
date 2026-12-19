import { useState } from "react";
import { useSaved } from "./store";
import type { Dino } from "./domain";
export default function Island({ pos }: { pos: Dino["position"] }) {
  const [src, B] = useSaved("gateway", ""),
    [pins, M] = useSaved<{ name: string; x: number; y: number }[]>("pins", []);
  const [zoom, Z] = useState(1),
    [bounds, C] = useSaved("bounds", [-500000, -500000, 500000, 500000]);
  const [left, top, right, bottom] = bounds;
  return (
    <section>
      <h2>
        Gateway · {pos ? Math.round(pos.x) + " / " + Math.round(pos.y) : "—"}
      </h2>
      <div style={{ overflow: "auto", maxHeight: "58vh" }}>
        <div
          className="map"
          style={{
            width: zoom * 100 + "%",
            backgroundImage: src ? "url(" + src + ")" : undefined,
          }}
          onClick={(e) => {
            const rect = e.currentTarget.getBoundingClientRect(),
              name = prompt("Tên điểm đến");
            if (name)
              M([
                ...pins,
                {
                  x: (e.clientX - rect.left) / rect.width,
                  y: (e.clientY - rect.top) / rect.height,
                  name,
                },
              ]);
          }}
        >
          {pins.map((p, i) => (
            <button
              key={i}
              style={{
                position: "absolute",
                left: p.x * 100 + "%",
                top: p.y * 100 + "%",
              }}
              onClick={(e) => {
                e.stopPropagation();
                if (confirm("Xóa " + p.name + "?"))
                  M(pins.filter((_, j) => i !== j));
              }}
            >
              {p.name}
            </button>
          ))}
          {pos && (
            <b
              style={{
                position: "absolute",
                fontSize: 24,
                color: "cyan",
                left: ((pos.x - left) / (right - left)) * 100 + "%",
                top: ((pos.y - top) / (bottom - top)) * 100 + "%",
                transform:
                  "translate(-50%,-50%) rotate(" + (pos.yaw ?? 0) + "deg)",
              }}
            >
              ➤
            </b>
          )}
        </div>
      </div>
      <button onClick={() => Z(Math.max(1, zoom - 1))}>−</button>
      <button onClick={() => Z(Math.min(6, zoom + 1))}>+</button>
      <label>
        Ảnh Gateway
        <input
          type="file"
          accept="image/jpeg,image/png"
          onChange={(e) => {
            const f = e.target.files?.[0];
            if (!f) return;
            const a = prompt(
              "X trái,Y trên,X phải,Y dưới (cm)",
              bounds.join(","),
            )
              ?.split(",")
              .map(Number);
            if (
              !a ||
              a.length !== 4 ||
              !a.every(Number.isFinite) ||
              a[0] === a[2] ||
              a[1] === a[3]
            )
              return;
            const r = new FileReader();
            r.onload = () => {
              C(a);
              B(String(r.result));
            };
            r.readAsDataURL(f);
          }}
        />
      </label>
    </section>
  );
}
