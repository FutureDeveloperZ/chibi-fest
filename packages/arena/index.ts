import { banners } from "./banners";
import * as T from "three";
import type { Match } from "../simulation/types";
import { architecture } from "./architecture";
import { deck } from "./deck";
import { palette } from "./palette";

/** Construct the immutable part of a match. Mutable doors and stations belong to the match view. */
export function createArena(scene: T.Scene, s: Match): void {
  const colors = palette(s);
  scene.background = new T.Color(colors.trim);
  scene.add(deck(s, colors));
  if (s.mode !== "royale") scene.add(banners(s, colors));
  architecture(scene, s, colors);
}
