import type { Weapon } from '../simulation/weapons'

export type AdsMode = 'iron' | 'holo' | 'scope_acog' | 'scope_sniper' | 'brace'

export interface WeaponVariant {
  readonly id: string
  readonly weapon: Weapon
  readonly name: string
  readonly modelUrl: string
  /** Optional owner character ID driving weapon-owned upper-body animations. */
  readonly ownerId: string
  readonly sightX?: number
  readonly sightY: number
  readonly adsZ: number
  readonly adsMode: AdsMode
  readonly reticle?: string
  /** Optical magnification when aiming: sniper scope 4, ACOG 2.5, iron/holo 2, brace 1.25. */
  readonly zoom: number
  /** Barrel mouth [x, y] in GLB space, on the front plane. */
  readonly muzzle: readonly [x: number, y: number]
  /** Gun length on its owner's rig, before body scale. Matches `gunScale` in weapon-poses.json. */
  readonly nativeLength: number
}

/** Every gun a player can hold or see: only handmade 1:1 NIKKE models. */
export const weaponCatalog: readonly WeaponVariant[] = [
  // HG — Pistols
  {
    id: 'hg_soline',
    weapon: 'HG',
    name: 'Soline · Crossfire',
    modelUrl: '/viewmodel/custom/hg_soline.glb',
    ownerId: 'c071_00',
    sightX: -0.0166,
    sightY: 0.249,
    adsZ: -0.56,
    adsMode: 'iron',
    zoom: 2,
    muzzle: [-0.0166, 0.128],
    nativeLength: 0.665,
  },
  {
    id: 'hg_quency',
    weapon: 'HG',
    name: 'Quency · Escape Queen',
    modelUrl: '/viewmodel/custom/hg_quency.glb',
    ownerId: 'c403_00',
    sightY: 0.289,
    adsZ: -0.62,
    adsMode: 'iron',
    zoom: 2,
    muzzle: [0, 0.175],
    nativeLength: 0.7083,
  },

  // AR — Assault Rifles
  {
    id: 'ar_rapi',
    weapon: 'AR',
    name: 'Rapi · Military AR',
    modelUrl: '/viewmodel/custom/ar_rapi.glb',
    ownerId: 'c010_00',
    sightY: 0.1774,
    adsZ: -0.36,
    adsMode: 'scope_acog',
    reticle: '#ff5263',
    zoom: 2.5,
    muzzle: [0, 0.058],
    nativeLength: 0.9629,
  },
  {
    id: 'ar_dorothy',
    weapon: 'AR',
    name: 'Dorothy · Ungrateful OZ',
    modelUrl: '/viewmodel/custom/ar_dorothy.glb',
    ownerId: 'c233_01',
    sightY: 0.184,
    adsZ: -0.4,
    adsMode: 'iron',
    zoom: 2,
    muzzle: [0, 0.072],
    nativeLength: 1.2361,
  },

  // SMG — Submachine Guns
  {
    id: 'smg_miranda',
    weapon: 'SMG',
    name: 'Miranda · Police PDW',
    modelUrl: '/viewmodel/custom/smg_miranda.glb',
    ownerId: 'c032_00',
    sightX: -0.006,
    sightY: 0.168,
    adsZ: -0.44,
    adsMode: 'holo',
    zoom: 2,
    muzzle: [-0.006, 0.07],
    nativeLength: 1.529,
  },

  // SG — Shotguns
  {
    id: 'sg_neon',
    weapon: 'SG',
    name: 'Neon · Firepower!',
    modelUrl: '/viewmodel/custom/sg_neon.glb',
    ownerId: 'c011_00',
    sightY: 0.192,
    adsZ: -0.44,
    adsMode: 'holo',
    zoom: 2,
    muzzle: [0, 0.068],
    nativeLength: 1.5258,
  },
  {
    id: 'sg_drake',
    weapon: 'SG',
    name: 'Drake · Villain Shotgun',
    modelUrl: '/viewmodel/custom/sg_drake.glb',
    ownerId: 'c101_00',
    sightY: 0.129,
    adsZ: -0.36,
    adsMode: 'iron',
    zoom: 2,
    muzzle: [0, 0.074],
    nativeLength: 1.5301,
  },

  // MG — Machine Guns
  {
    id: 'mg_diesel',
    weapon: 'MG',
    name: 'Diesel · Infinity Rail',
    modelUrl: '/viewmodel/custom/mg_diesel.glb',
    ownerId: 'c072_00',
    sightY: 0.1435,
    adsZ: -0.35,
    adsMode: 'iron',
    zoom: 2,
    muzzle: [0, 0.076],
    nativeLength: 2.0767,
  },
  {
    id: 'mg_elegg',
    weapon: 'MG',
    name: 'Elegg · BOOM Plasma',
    modelUrl: '/viewmodel/custom/mg_elegg.glb',
    ownerId: 'c500_00',
    sightY: 0.264,
    adsZ: -0.56,
    adsMode: 'brace',
    zoom: 1.25,
    muzzle: [0, 0.041],
    nativeLength: 1.2731,
  },

  // SR — Sniper Rifles
  {
    id: 'sr_delta',
    weapon: 'SR',
    name: 'Delta · Recon SR',
    modelUrl: '/viewmodel/custom/sr_delta.glb',
    ownerId: 'c020_00',
    sightY: 0.16,
    adsZ: -0.34,
    adsMode: 'scope_sniper',
    reticle: '#98ff3b',
    zoom: 4,
    muzzle: [0, 0.068],
    nativeLength: 1.5974,
  },
  {
    id: 'sr_alice',
    weapon: 'SR',
    name: 'Alice · Wonderland',
    modelUrl: '/viewmodel/custom/sr_alice.glb',
    ownerId: 'c191_00',
    sightY: 0.154,
    adsZ: -0.34,
    adsMode: 'scope_sniper',
    reticle: '#ff78b8',
    zoom: 4,
    muzzle: [0, 0.07],
    nativeLength: 1.9751,
  },
  {
    id: 'sr_redhood',
    weapon: 'SR',
    name: 'Red Hood · Wolfsbane',
    modelUrl: '/viewmodel/custom/sr_redhood.glb',
    ownerId: 'c470_00',
    sightY: 0.156,
    adsZ: -0.34,
    adsMode: 'scope_sniper',
    reticle: '#ff3648',
    zoom: 4,
    muzzle: [0, 0.074],
    nativeLength: 2.0702,
  },

  // RL — Rocket Launchers (braced focus, no top sight)
  {
    id: 'rl_anis',
    weapon: 'RL',
    name: 'Anis · Libertine Tail',
    modelUrl: '/viewmodel/custom/rl_anis.glb',
    ownerId: 'c012_00',
    sightY: 0.24,
    adsZ: -0.44,
    adsMode: 'brace',
    zoom: 1.25,
    muzzle: [0, 0.072],
    nativeLength: 1.7486,
  },
  {
    id: 'rl_laplace',
    weapon: 'RL',
    name: 'Laplace · Hero Cannon',
    modelUrl: '/viewmodel/custom/rl_laplace.glb',
    ownerId: 'c100_00',
    sightY: 0.223,
    adsZ: -0.44,
    adsMode: 'brace',
    zoom: 1.25,
    muzzle: [0, 0.068],
    nativeLength: 1.7877,
  },

  // BLADE — Swung wonder weapon, posed by `blade.ts` instead of a recorded firing pose
  {
    id: 'blade_goddeath',
    weapon: 'BLADE',
    name: 'Scarlet · Goddeath',
    modelUrl: '/viewmodel/custom/blade_goddeath.glb',
    ownerId: 'c472_00',
    sightY: 0.05,
    adsZ: -0.44,
    adsMode: 'brace',
    zoom: 1.25,
    muzzle: [0, -0.0211],
    nativeLength: 2.4632,
  },
]

/**
 * First-person model scale. The GLBs are all one unit long, so the square root of native length
 * keeps size order (a pistol below a sniper rifle) without pushing long guns off screen.
 */
export function viewScale(variant: WeaponVariant) {
  return Math.sqrt(variant.nativeLength / 1.53)
}

const byId = new Map<string, WeaponVariant>(weaponCatalog.map((v) => [v.id, v]))

export type WeaponSkins = Record<Weapon, string>

export const defaultWeaponSkins: WeaponSkins = {
  HG: 'hg_soline',
  AR: 'ar_rapi',
  SMG: 'smg_miranda',
  SG: 'sg_neon',
  MG: 'mg_diesel',
  SR: 'sr_delta',
  RL: 'rl_anis',
  BLADE: 'blade_goddeath',
}

export const weaponClasses: readonly Weapon[] = ['HG', 'AR', 'SMG', 'SG', 'MG', 'SR', 'RL', 'BLADE']

export function resolveWeaponVariant(
  weapon: Weapon,
  skins?: Partial<Record<Weapon, string>>,
): WeaponVariant {
  const id = skins?.[weapon] ?? defaultWeaponSkins[weapon]
  const found = byId.get(id)
  if (found && found.weapon === weapon) return found
  return byId.get(defaultWeaponSkins[weapon])!
}

/** Unknown, cross-class and retired saves (`classic_*`, `smg_signal`) become the class default. */
export function sanitizeWeaponSkins(raw: unknown): WeaponSkins {
  const out: WeaponSkins = { ...defaultWeaponSkins }
  if (!raw || typeof raw !== 'object') return out
  const src = raw as Partial<Record<Weapon, unknown>>
  for (const w of weaponClasses) {
    const id = src[w]
    if (typeof id === 'string') {
      const found = byId.get(id)
      if (found && found.weapon === w) out[w] = found.id
    }
  }
  return out
}
