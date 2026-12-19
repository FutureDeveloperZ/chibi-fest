import type { SharedJoint } from "../packages/characters/shared-skeleton";

export interface ConvertedDanceJoint {
  parent: SharedJoint | null;
  rest: number[];
  frames: number[];
}

export interface ConvertedDanceSpec {
  version: 1;
  id: string;
  label: string;
  fps: number;
  duration: number;
  joints: Partial<Record<SharedJoint, ConvertedDanceJoint>>;
  source: { animation: string; unmapped: string[] };
}

export function jointSlug(name: string): string;
export function sharedJointFor(name: string): SharedJoint | undefined;
export function readGlb(buffer: ArrayBuffer | Uint8Array): {
  gltf: Record<string, unknown>;
  bin: Uint8Array;
};
export function convertGlb(
  buffer: ArrayBuffer | Uint8Array,
  options: { id: string; label?: string; fps?: number; animation?: string },
): ConvertedDanceSpec;
