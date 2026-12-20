import { useState } from "react";
import DinoModel from "./DinoModel";
import { expand, glitch, natural, validPalette, type Dino } from "./domain";
import { download, useSaved } from "./store";

const channels = ["Base", "Pattern", "Belly", "Muzzle", "Eye", "Pupil", "Spikes", "Horns", "Thighs", "Feet"];
export default function Skin({ d }: { d: Dino }) {
  const base = validPalette(d.palette) ? d.palette : natural;
  const [history, setHistory] = useState([base]);
  const [index, setIndex] = useState(0);
  const [saved, setSaved] = useSaved<{ name: string; colors: string[] }[]>("skins:" + d.species, []);
  const colors = history[index];
  function edit(next: string[]) {
    if (!validPalette(next)) return alert("A palette needs 10 valid HEX colors");
    const nextHistory = [...history.slice(0, index + 1), next].slice(-80);
    setHistory(nextHistory);
    setIndex(nextHistory.length - 1);
  }
  return (
    <section>
      <h2>{d.species ?? "No active species"} · GLB preview</h2>
      <DinoModel species={d.species} />
      <p>Color presets are saved locally and exported as JSON. Live skin application is not available.</p>
      {channels.map((name, i) => (
        <label key={name}>
          {name}
          <input type="color" value={colors[i]} onChange={(e) => edit(colors.map((v, j) => j === i ? e.target.value : v))} />
        </label>
      ))}
      <h2>Color presets</h2>
      {Object.entries(glitch).map(([name, palette]) => (
        <button key={name} style={{ borderColor: palette[0] }} onClick={() => edit(expand(palette))}>{name}</button>
      ))}
      <p />
      <button disabled={!index} onClick={() => setIndex(index - 1)}>Undo</button>
      <button disabled={index === history.length - 1} onClick={() => setIndex(index + 1)}>Redo</button>
      <button onClick={() => edit(base)}>Reset</button>
      <button onClick={() => edit(expand(Object.values(glitch)[Math.floor(Math.random() * Object.keys(glitch).length)]))}>Random preset</button>
      <button onClick={() => { const name = prompt("Preset name"); if (name?.trim()) setSaved([...saved, { name: name.trim(), colors }]); }}>Save preset</button>
      <button onClick={() => download("skin.json", JSON.stringify(colors))}>Export JSON</button>
      <label>
        Import JSON
        <input type="file" accept=".json" onChange={async (e) => {
          const file = e.target.files?.[0];
          if (file) try { edit(JSON.parse(await file.text())); } catch { alert("Invalid skin JSON"); }
        }} />
      </label>
      <p />
      {saved.map(({ name, colors: palette }, i) => (
        <span key={`${name}-${i}`}>
          <button onClick={() => edit(palette)}>{name}</button>
          <button onClick={() => setSaved(saved.filter((_, j) => j !== i))}>×</button>
        </span>
      ))}
    </section>
  );
}
