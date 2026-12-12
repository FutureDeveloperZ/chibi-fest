import {addDetail} from "./surfaces"
import {sky} from "./sky"
import {scenery} from "./scenery"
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
  const field=deck(s,colors)
  scene.add(field);
  if (s.mode !== "royale") scene.add(banners(s, colors));
  architecture(scene, s, colors);
  if(s.mode==="zombies"||s.mode==="royale"||s.mode==="strike"){
  sky(scene,s)
  addDetail(field.material,true)
  if(s.mode!=="strike")scenery(scene,s)
  }
}
