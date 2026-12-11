import type { Match } from "../simulation/types";

export interface Palette {
  base: string;
  deck: string;
  paint: string;
  trim: string;
  casing: string;
  edge: string;
  light: string;
}

const yard: Palette = {
  base: "#516882",
  deck: "#405271",
  paint: "#ffc458",
  trim: "#1b334f",
  casing: "#637d9b",
  edge: "#afc4d1",
  light: "#53edff",
};
const sector: Palette = {
  base: "#203056",
  deck: "#17264a",
  paint: "#59e9ff",
  trim: "#121839",
  casing: "#384975",
  edge: "#6582a6",
  light: "#4affed",
};
const dome: Palette = {
  base: "#574278",
  deck: "#412f64",
  paint: "#ffcb66",
  trim: "#241b48",
  casing: "#644487",
  edge: "#c992d8",
  light: "#ff4697",
};
const clinic: Palette = {
  base: "#587683",
  deck: "#3d586d",
  paint: "#ffbe50",
  trim: "#1c405a",
  casing: "#456c81",
  edge: "#cedcdd",
  light: "#53fff3",
};
const bunker: Palette = {
  base: "#3a4758",
  deck: "#303444",
  paint: "#dbab6e",
  trim: "#171d2d",
  casing: "#53596a",
  edge: "#787886",
  light: "#ff644a",
};
const swamp: Palette = {
  base: "#365452",
  deck: "#273e47",
  paint: "#c9e066",
  trim: "#152739",
  casing: "#466363",
  edge: "#779a87",
  light: "#8de271",
};
const freight: Palette = {
  base: "#735858",
  deck: "#553f4a",
  paint: "#ffc461",
  trim: "#342447",
  casing: "#8d5559",
  edge: "#cd8d69",
  light: "#ffb253",
};
export function palette(s: Match): Palette {
  if (s.mode === "zombies")
    return [bunker, swamp, freight, clinic][s.map] ?? bunker;
  if (s.mode === "strike") return s.map ? clinic : freight;
  return [yard, sector, dome][s.map] ?? yard;
}
export const blue = "#3cdaff";
export const red = "#ff6684";
