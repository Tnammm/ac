export type Dino = {
  id?: string;
  name?: string;
  species?: string;
  server?: string;
  steamId?: string;
  online?: boolean;
  hasData?: boolean;
  growth?: number;
  health?: number;
  maxHealth?: number;
  stamina?: number;
  maxStamina?: number;
  hunger?: number;
  maxHunger?: number;
  thirst?: number;
  maxThirst?: number;
  weight?: number;
  position?: { x: number; y: number; yaw?: number };
  nutrition?: { protein: number; carb: number; lipid: number };
  bones?: { percent: number; broken?: boolean; recovery?: number }[];
  prime?: {
    eligible?: boolean;
    elder?: boolean;
    done: number;
    required: number;
    quests?: { name: string; done: boolean }[];
  };
  mutations?: { active: string[] };
  palette?: string[];
};
export type Hit = {
  time: number;
  kind: "IN" | "OUT" | "HP";
  value: number;
  opponent?: string;
};
export const demo: Dino = {
  id: "carno",
  name: "Atlas",
  species: "Carnotaurus",
  weight: 1800,
  health: 1656,
  maxHealth: 1800,
  stamina: 74,
  maxStamina: 100,
  hunger: 81,
  maxHunger: 100,
  thirst: 52,
  maxThirst: 100,
  growth: 0.85,
  server: "Gateway • Demo",
  online: true,
  position: { x: -126400, y: 23700, yaw: -60 },
  nutrition: { carb: 82, protein: 90, lipid: 65 },
  prime: {
    done: 4,
    required: 6,
    eligible: false,
    elder: false,
    quests: [
      "Đến khu bảo tồn khi còn nhỏ",
      "Duy trì khả năng sinh sản",
      "Hoàn thành một lần di cư",
      "Đạt chế độ ăn hoàn hảo",
      "Ghé thăm khu tuần tra",
      "Sống sót đến tuổi trưởng thành",
    ].map((name, i) => ({ name, done: i < 4 })),
  },
  mutations: { active: ["Efficient Digestion"] },
  bones: [{ percent: 100 }, { percent: 76 }, { percent: 42, recovery: 28 }],
};
export function pct(n?: number, max = 100) {
  return Number.isFinite(n) && max > 0
    ? Math.round(Math.max(0, Math.min(100, (n! * 100) / max)))
    : undefined;
}
export function growth(d: Dino) {
  return pct(d.growth, (d.growth ?? 0) <= 1 ? 1 : 100);
}
export function hpDelta(a: Dino, b: Dino, time: number): Hit | undefined {
  if (
    !a.online ||
    !b.online ||
    !a.species ||
    a.species !== b.species ||
    a.steamId !== b.steamId ||
    a.server !== b.server ||
    a.maxHealth !== b.maxHealth ||
    a.health === b.health ||
    !Number.isFinite(a.health) ||
    !Number.isFinite(b.health)
  )
    return;
  return {
    time,
    kind: "HP",
    value: Number((b.health! - a.health!).toFixed(2)),
  };
}
export function calcBone(hp: number, damage: number, remaining: number) {
  if (
    ![hp, damage, remaining].every(Number.isFinite) ||
    hp <= 0 ||
    damage <= 0 ||
    remaining < 0 ||
    remaining > 100
  )
    return;
  return Math.ceil((hp * remaining) / 100 / damage);
}
export const glitch: Record<string, string[]> = {
  Cyberpunk: ["#B300FF", "#00FFFF"],
  Toxic: ["#39FF14", "#101010"],
  Electric: ["#0055FF", "#00FFFF"],
  "Blood Moon": ["#FF003C", "#080808"],
  "Glitch Pink": ["#FF00CC", "#00FFCC"],
  Inferno: ["#FF4500", "#FFD700"],
  Void: ["#050505", "#8B00FF"],
  Ghost: ["#FFFFFF", "#80FFFF"],
  Rainbow: [
    "#ff0055",
    "#ff9100",
    "#ffff00",
    "#00ff88",
    "#00ccff",
    "#4400ff",
    "#ff00cc",
  ],
  Radioactive: ["#CCFF00", "#00FF66"],
};
export const validPalette = (p: unknown): p is string[] =>
  Array.isArray(p) &&
  p.length === 10 &&
  p.every((c) => typeof c === "string" && /^#[0-9a-f]{6}$/i.test(c));
export const expand = (colors: string[]) =>
  Array.from({ length: 10 }, (_, i) => colors[i % colors.length]);
export const natural = [
  "#486159",
  "#233c36",
  "#ba945e",
  "#8e5d43",
  "#f7b036",
  "#171717",
  "#d48f61",
  "#897655",
  "#43594b",
  "#344a45",
];
export const mutations = [
  ["Efficient Digestion", "Giảm tốc độ tiêu hao thức ăn", 3, 0, 0],
  ["Reabsorption", "Bổ sung nước khi trời mưa", 3, 0, 1],
  ["Photosynthetic Tissue", "Hỗ trợ hồi thể lực ban ngày", 2, 1, 3],
  ["Nocturnal", "Hỗ trợ hoạt động về đêm", 1, 1, 3],
  ["Tactile Endurance", "Hồi thể lực khi chịu sát thương", 0, 4, 1],
  [
    "Congenital Hypoalgesia",
    "Giảm sát thương khi gặp đối thủ lớn hơn",
    0,
    4,
    0,
  ],
  ["Hemomania", "Tận dụng tình trạng chảy máu của đối thủ", 0, 3, 0],
  ["Hydrodynamic", "Hỗ trợ bơi", 1, 0, 2],
] as const;
export function advise(d: Dino, style: number) {
  const meat =
    /carno|cera|rex|tyranno|raptor|deino|dilo|herra|ptera|troodon|allo/i.test(
      d.species || "",
    );
  const young = (growth(d) ?? 100) < 50;
  return mutations
    .filter(
      ([name]) =>
        !d.mutations?.active?.includes(name) && (meat || name !== "Hemomania"),
    )
    .map((row) => {
      const n = row[0],
        bonus =
          n === "Hydrodynamic" && /deino|beipi/i.test(d.species || "")
            ? 5
            : n === "Congenital Hypoalgesia" && young
              ? 2
              : n === "Efficient Digestion" && young
                ? 2
                : n === "Hemomania" && meat
                  ? 1.5
                  : 0;
      return { name: n, detail: row[1], score: Number(row[style + 2]) + bonus };
    })
    .sort((a, b) => b.score - a.score)
    .slice(0, 3);
}
