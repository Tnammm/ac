import { useState, useEffect, useRef, lazy, Suspense } from "react";
import { createRoot } from "react-dom/client";
import { invoke } from "@tauri-apps/api/core";
import { getCurrentWindow } from "@tauri-apps/api/window";
import { listen } from "@tauri-apps/api/event";
import { register, unregisterAll } from "@tauri-apps/plugin-global-shortcut";
import { api, native, init, useSaved, download, read, save } from "./store";
import {
  demo,
  pct,
  growth,
  hpDelta,
  calcBone,
  advise,
  type Dino,
  type Hit,
} from "./domain";
import Island from "./Island";
import "./style.css";
const Skin = lazy(() => import("./Skin"));
const pages = [
  "Tổng quan",
  "Bản đồ",
  "Prime",
  "Kiểm tra xương",
  "Chiến đấu",
  "Mutation",
  "Skin Editor",
  "Gara",
  "Cài đặt",
];
const initial = {
  active: demo,
  garage: [
    { id: "rex", species: "Tyrannosaurus", name: "Bão", growth: 0.92 },
    { id: "pachy", species: "Pachycephalosaurus", name: "Đá", growth: 0.61 },
  ] as Dino[],
};
const win = native ? getCurrentWindow() : null;
function App() {
  const [page, P] = useState(0),
    [hud, H] = useState(false),
    [lock, K] = useState(false),
    [hide, V] = useState(false);
  const [sim, S] = useSaved("demo", true),
    [state, D] = useSaved("demoData", initial),
    [live, L] = useState<Dino>({});
  const [status, E] = useState(""),
    [error, Err] = useState(""),
    [alpha, A] = useSaved("opacity", 92);
  const [garage, G] = useState<Dino[]>([]),
    [sell, Sale] = useState(false),
    [busy, B] = useState(false),
    [edit, X] = useState<Dino>();
  const [mode, M] = useSaved("playstyle", 0),
    [hp, F] = useState(600),
    [damage, J] = useState(90),
    [remain, R] = useState(100);
  const [history, T] = useState<Hit[]>([]),
    [demoHits, U] = useState<Hit[]>([
      { time: Date.now(), kind: "OUT", value: 245, opponent: "Ceratosaurus" },
    ]);
  const d = sim ? state.active : live,
    all = sim ? state.garage : garage,
    hits = sim ? demoHits : history;
  const action = useRef((key: string) => {});
  async function overlay(on: boolean, locked = false) {
    try {
      const ignore = locked && !error;
      await win?.setIgnoreCursorEvents(ignore);
      if (!ignore) await win?.setFocus();
      K(ignore);
      H(on);
    } catch (e) {
      Err(String(e));
    }
  }
  function go(i: number, target?: Dino) {
    P(i);
    X(target);
    if (hud) void overlay(false);
  }
  action.current = (k) => {
    if (k === "F8") {
      if (error) return;
      if (hide) win?.show();
      else win?.hide();
      V(!hide);
    } else if (k === "F9") overlay(true, !lock);
    else if (k === "F11") overlay(!hud, !hud && native);
    else if (k === "F10") go(1);
    else if (k === "F6") go(3);
    else if (k === "F7") go(4);
    else if (!hud && k === "Ctrl+S") go(6);
    else if (!hud && k === "Ctrl+G") go(7);
  };
  useEffect(() => {
    const keys = ["F6", "F7", "F8", "F9", "F10", "F11"];
    const press = (e: KeyboardEvent) => {
      const key = (e.ctrlKey ? "Ctrl+" : "") + e.key.toUpperCase();
      if (keys.includes(key) || ["Ctrl+S", "Ctrl+G"].includes(key)) {
        e.preventDefault();
        if (!e.repeat && (!native || e.ctrlKey)) action.current(key);
      }
    };
    window.addEventListener("keydown", press);
    if (native)
      unregisterAll()
        .then(async () => {
          for (const key of keys)
            await register(key, (e) => {
              if (e.state === "Pressed") action.current(key);
            });
        })
        .catch((e) => Err(String(e)));
    const off = native
      ? listen<boolean>("auth-result", (e) => {
          if (e.payload) {
            S(false);
            P(0);
          } else alert("Lỗi đăng nhập");
        })
      : null;
    return () => {
      window.removeEventListener("keydown", press);
      off?.then((f) => f());
    };
  }, []);
  useEffect(() => {
    L({});
    T([]);
    E("");
    G([]);
    Sale(false);
    if (sim || !native) return;
    let stopped = false,
      timer = 0,
      last: Dino = {},
      delay = 2000;
    async function poll() {
      try {
        const next = await api<Dino>("me");
        if (stopped) return;
        if (!next.hasData) throw Error("Chưa có nhân vật");
        const key = JSON.stringify([next.server, next.steamId, next.species]),
          rows = read<Hit[]>(key, []);
        const delta = hpDelta(last, next, Date.now());
        if (delta) {
          rows.push(delta);
          if (rows.length > 2000) rows.shift();
          save(key, rows);
        }
        T(rows);
        L(next);
        last = next;
        delay = 2000;
        E(next.online ? "" : "Ngoại tuyến");
      } catch (e) {
        if (stopped) return;
        last = {};
        E(String(e));
        L({});
        T([]);
        delay = Math.min(delay * 2, 60000);
      }
      if (!stopped) timer = window.setTimeout(poll, delay);
    }
    poll();
    return () => {
      stopped = true;
      clearTimeout(timer);
    };
  }, [sim]);
  async function refresh() {
    B(true);
    G([]);
    Sale(false);
    try {
      const list = await api<{
        dinos: Dino[];
        settings?: { sellingEnabled?: boolean };
      }>("garage");
      G(list.dinos.map((x) => ({ ...x, id: String(x.id ?? "") })));
      Sale(!!list.settings?.sellingEnabled);
    } catch (e) {
      alert(String(e));
    } finally {
      B(false);
    }
  }
  useEffect(() => {
    if (page === 7 && !sim && d.online) void refresh();
    else G([]);
  }, [page, sim, d.server, d.steamId, d.online]);
  async function change(op: string, item?: Dino) {
    const name = op === "rename" ? prompt("Tên mới")?.trim() : "";
    if (op === "rename" && !name) return;
    if (
      !confirm(
        [
          d.server,
          op,
          item?.name ?? d.species,
          "Thay đổi này có thể thay thế hoặc xóa nhân vật. Tiếp tục?",
        ].join(" · "),
      )
    )
      return;
    if (sim) {
      const rest = all.filter((x) => x.id !== item?.id);
      if (op === "park")
        D({ active: { server: demo.server }, garage: [...all, d] });
      if (op === "restore")
        D({
          active: { ...item, server: demo.server, online: true },
          garage: d.species ? [...rest, d] : rest,
        });
      if (op === "rename")
        D({
          active: d,
          garage: all.map((x) => (x.id === item?.id ? { ...x, name } : x)),
        });
      if (op === "sell") D({ active: d, garage: rest });
      return;
    }
    B(true);
    try {
      await api(op, {
        server: d.server,
        steamId: d.steamId,
        species: d.species,
        id: item?.id,
        name,
      });
      await refresh();
    } catch (e) {
      G([]);
      alert(String(e) + " · Kiểm tra gara trước khi thử lại");
    } finally {
      B(false);
    }
  }
  const prime = (
    <section>
      <h2>
        Prime · {d.prime?.done ?? "—"} / {d.prime?.required ?? "—"}
      </h2>
      {d.prime?.elder ? "Elder" : d.prime?.eligible ? "Đủ điều kiện" : ""}
      {page === 2 &&
        !hud &&
        d.prime?.quests?.map((q, i) => (
          <p key={i}>
            {q.done ? "✓" : "○"} {q.name}
          </p>
        ))}
    </section>
  );
  const bones = (
    <section>
      <h2>Kiểm tra xương</h2>
      {["Đầu", "Thân", "Chân"].map((n, i) => {
        const b = d.bones?.[i];
        return (
          <p key={n}>
            {n} · {b?.broken ? "Gãy" : (b?.percent ?? "—") + "%"}{" "}
            {b?.recovery != null && " · Hồi " + b.recovery + "%"}
          </p>
        );
      })}
    </section>
  );
  const vitals = (
    <section>
      <h2>
        {d.species ?? "—"} · {d.weight ?? "—"} kg
      </h2>
      {(
        [
          ["Máu", pct(d.health, d.maxHealth ?? 0)],
          ["Thể lực", pct(d.stamina, d.maxStamina ?? 0)],
          ["Thức ăn", pct(d.hunger, d.maxHunger ?? 0)],
          ["Nước", pct(d.thirst, d.maxThirst ?? 0)],
          ["Growth", growth(d)],
        ] as const
      ).map(([n, v], i) => (
        <div className="stat" key={n}>
          {n}
          <progress
            style={{
              accentColor: [
                "#ff707c",
                "#f3c666",
                "#ed9756",
                "#63baff",
                "#4adbb5",
              ][i],
            }}
            value={v ?? 0}
            max="100"
          />
          {v ?? "—"}%
        </div>
      ))}
      <p>
        Protein {d.nutrition?.protein ?? "—"} · Carb {d.nutrition?.carb ?? "—"}{" "}
        · Lipid {d.nutrition?.lipid ?? "—"}
      </p>
    </section>
  );
  const combat = (
    <section>
      <h2>Nhật ký chiến đấu</h2>
      {hits
        .slice(-100)
        .reverse()
        .map((h, i) => (
          <p key={i}>
            {new Date(h.time).toLocaleTimeString()} · {h.kind} {h.opponent} ·{" "}
            {h.value}
          </p>
        ))}
      {sim &&
        (["IN", "OUT"] as const).map((kind) => (
          <button
            key={kind}
            onClick={() =>
              U([
                ...hits,
                { kind, value: 120, opponent: "Pachy", time: Date.now() },
              ])
            }
          >
            Demo {kind}
          </button>
        ))}
      <button
        onClick={() =>
          download(
            "combat.csv",
            "time,type,value,opponent\n" +
              hits
                .map((h) => [h.time, h.kind, h.value, h.opponent].join(","))
                .join("\n"),
          )
        }
      >
        CSV
      </button>
    </section>
  );
  const map = <Island pos={d.position} />;
  const label = sim ? "Demo" : status || d.server || "Đang kết nối";
  if (hide) return native ? null : <button onClick={() => V(false)}>F8</button>;
  if (hud)
    return (
      <div className="hud" style={{ opacity: alpha / 100 }}>
        <div>
          <button onClick={() => overlay(false)}>Menu F11</button>
          {label} · {lock ? "Xuyên chuột" : "Tương tác"} F9{vitals}
          {prime}
          {bones}
        </div>
        <div>{map}</div>
      </div>
    );
  return (
    <div className="app">
      <aside>
        <h2>
          <img src="/logo.png" width="40" /> EVRIMA
        </h2>
        {pages.map((n, i) => (
          <button
            key={n}
            className={page === i ? "active" : ""}
            onClick={() => go(i)}
          >
            {n}
          </button>
        ))}
      </aside>
      <main>
        <header>
          <h2>{pages[page]}</h2>
          <small>{label}</small>
          <button onClick={() => overlay(true, native)}>HUD · F11</button>
          {native && (
            <>
              <button onClick={() => win?.minimize()}>−</button>
              <button onClick={() => win?.close()}>×</button>
            </>
          )}
        </header>
        {error}
        {page === 0 && (
          <div className="grid">
            <div>
              {vitals}
              {combat}
            </div>
            <div>
              {map}
              {prime}
              {bones}
            </div>
          </div>
        )}
        {page === 1 && map}
        {page === 2 && prime}
        {page === 3 && (
          <>
            {bones}
            <section>
              <h2>Ước tính số đòn · {calcBone(hp, damage, remain) ?? "—"}</h2>
              {(
                [
                  ["Độ bền tối đa", hp, F],
                  ["Sát thương xương", damage, J],
                  ["Còn lại %", remain, R],
                ] as const
              ).map(([n, v, set]) => (
                <label key={n}>
                  {n}
                  <input
                    type="number"
                    value={v}
                    onChange={(e) => set(+e.target.value)}
                  />
                </label>
              ))}
            </section>
          </>
        )}
        {page === 4 && combat}
        {page === 5 && (
          <section>
            {["Sinh tồn", "PvP", "Di chuyển"].map((n, i) => (
              <button
                className={mode === i ? "active" : ""}
                key={n}
                onClick={() => M(i)}
              >
                {n}
              </button>
            ))}
            {advise(d, mode).map((x) => (
              <p key={x.name}>
                {x.name} · {x.detail}
              </p>
            ))}
          </section>
        )}
        {page === 6 && (
          <Suspense fallback="Đang tải">
            <Skin
              key={(edit ?? d).species}
              d={edit ?? d}
              apply={
                sim
                  ? (palette) => {
                      D(
                        edit
                          ? {
                              ...state,
                              garage: all.map((x) =>
                                x.id === edit.id ? { ...x, palette } : x,
                              ),
                            }
                          : { ...state, active: { ...d, palette } },
                      );
                      go(7);
                    }
                  : undefined
              }
            />
          </Suspense>
        )}
        {page === 7 && (
          <>
            <button
              disabled={!d.species || busy || !d.online}
              onClick={() => change("park")}
            >
              Gửi vào gara
            </button>
            {!sim && (
              <button disabled={busy || !d.online} onClick={refresh}>
                Tải lại
              </button>
            )}
            {all.map((x, i) => (
              <section key={i}>
                <h2>
                  {x.name} · {x.species} · {growth(x) ?? "—"}%
                </h2>
                <button onClick={() => go(6, x)}>3D & Skin</button>
                {["restore", "rename", ...(sim || sell ? ["sell"] : [])].map(
                  (op) => (
                    <button
                      disabled={busy || !x.id}
                      key={op}
                      onClick={() => change(op, x)}
                    >
                      {op}
                    </button>
                  ),
                )}
              </section>
            ))}
          </>
        )}
        {page === 8 && (
          <section>
            <button onClick={() => S(true)}>Demo</button>
            <button onClick={() => D(initial)}>Đặt lại Demo</button>
            {native && (
              <>
                <button onClick={() => S(false)}>IslePilot</button>
                <button onClick={() => invoke("login").catch(alert)}>
                  Đăng nhập Steam
                </button>
                <button
                  onClick={() =>
                    api("logout")
                      .then(() => S(true))
                      .catch(alert)
                  }
                >
                  Đăng xuất
                </button>
              </>
            )}
            <p>
              Độ đục HUD{" "}
              <input
                type="range"
                min={35}
                max={100}
                value={alpha}
                onChange={(e) => A(+e.target.value)}
              />
            </p>
          </section>
        )}
      </main>
    </div>
  );
}
init()
  .catch(() => alert("Dùng localStorage thay SQLite"))
  .finally(() => createRoot(document.getElementById("root")!).render(<App />));
