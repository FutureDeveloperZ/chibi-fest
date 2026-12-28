import type { Weapon } from '../simulation/weapons'

export type AdsMode = 'iron' | 'holo' | 'scope_acog' | 'scope_sniper' | 'brace'

export interface WeaponVariant {
  readonly id: string
  readonly weapon: Weapon
  readonly name: string
  readonly modelUrl: string
  /** Optional owner character ID driving weapon-owned upper-body animations. */
  readonly ownerId?: string
  readonly sightX?: number
  readonly sightY: number
  readonly adsZ: number
  readonly adsMode: AdsMode
  readonly reticle?: string
  readonly zoom: number
  readonly classic?: boolean
}

export const weaponCatalog: readonly WeaponVariant[] = [
  // HG — Pistols
  {
    id: 'hg_soline',
    weapon: 'HG',
    name: 'Soline · Crossfire (1:1)',
    modelUrl: '/viewmodel/custom/hg_soline.glb',
    ownerId: 'c071_00',
    sightX: -0.0166,
    sightY: 0.249,
    adsZ: -0.56,
    adsMode: 'iron',
    zoom: 2,
  },
  {
    id: 'hg_quency',
    weapon: 'HG',
    name: 'Quency · Escape Queen (1:1)',
    modelUrl: '/viewmodel/custom/hg_quency.glb',
    ownerId: 'c403_00',
    sightY: 0.289,
    adsZ: -0.62,
    adsMode: 'iron',
    zoom: 2,
  },
  {
    id: 'classic_hg',
    weapon: 'HG',
    name: 'Classic Pistol (Original)',
    modelUrl: '/viewmodel/c071_00.glb',
    sightY: 0.16,
    adsZ: -0.55,
    adsMode: 'iron',
    zoom: 2,
    classic: true,
  },

  // AR — Assault Rifles
  {
    id: 'ar_rapi',
    weapon: 'AR',
    name: 'Rapi · Military AR (1:1)',
    modelUrl: '/viewmodel/custom/ar_rapi.glb',
    ownerId: 'c010_00',
    sightY: 0.1774,
    adsZ: -0.36,
    adsMode: 'scope_acog',
    reticle: '#ff5263',
    zoom: 2,
  },
  {
    id: 'ar_dorothy',
    weapon: 'AR',
    name: 'Dorothy · Ungrateful OZ (1:1)',
    modelUrl: '/viewmodel/custom/ar_dorothy.glb',
    ownerId: 'c233_01',
    sightY: 0.184,
    adsZ: -0.4,
    adsMode: 'iron',
    zoom: 2,
  },
  {
    id: 'classic_ar',
    weapon: 'AR',
    name: 'Classic AR (Original)',
    modelUrl: '/viewmodel/c010_00.glb',
    sightY: 0.15,
    adsZ: -0.55,
    adsMode: 'iron',
    zoom: 2,
    classic: true,
  },

  // SMG — Submachine Guns
  {
    id: 'smg_signal',
    weapon: 'SMG',
    name: 'Signal · Tactical SMG (1:1)',
    modelUrl: '/viewmodel/custom/smg_signal.glb',
    ownerId: 'c022_00',
    sightY: 0.247,
    adsZ: -0.66,
    adsMode: 'iron',
    zoom: 2,
  },
  {
    id: 'smg_miranda',
    weapon: 'SMG',
    name: 'Miranda · Police PDW (1:1)',
    modelUrl: '/viewmodel/custom/smg_miranda.glb',
    ownerId: 'c032_00',
    sightX: -0.006,
    sightY: 0.168,
    adsZ: -0.44,
    adsMode: 'holo',
    zoom: 2,
  },
  {
    id: 'classic_smg',
    weapon: 'SMG',
    name: 'Classic SMG (Original)',
    modelUrl: '/viewmodel/c022_00.glb',
    sightY: 0.14,
    adsZ: -0.55,
    adsMode: 'iron',
    zoom: 2,
    classic: true,
  },

  // SG — Shotguns
  {
    id: 'sg_neon',
    weapon: 'SG',
    name: 'Neon · Firepower! (1:1)',
    modelUrl: '/viewmodel/custom/sg_neon.glb',
    ownerId: 'c011_00',
    sightY: 0.192,
    adsZ: -0.44,
    adsMode: 'holo',
    zoom: 2,
  },
  {
    id: 'sg_drake',
    weapon: 'SG',
    name: 'Drake · Villain Shotgun (1:1)',
    modelUrl: '/viewmodel/custom/sg_drake.glb',
    ownerId: 'c101_00',
    sightY: 0.129,
    adsZ: -0.36,
    adsMode: 'iron',
    zoom: 2,
  },
  {
    id: 'classic_sg',
    weapon: 'SG',
    name: 'Classic Shotgun (Original)',
    modelUrl: '/viewmodel/c011_00.glb',
    sightY: 0.14,
    adsZ: -0.55,
    adsMode: 'iron',
    zoom: 2,
    classic: true,
  },

  // MG — Machine Guns
  {
    id: 'mg_diesel',
    weapon: 'MG',
    name: 'Diesel · Infinity Rail (1:1)',
    modelUrl: '/viewmodel/custom/mg_diesel.glb',
    ownerId: 'c072_00',
    sightY: 0.1435,
    adsZ: -0.35,
    adsMode: 'iron',
    zoom: 2,
  },
  {
    id: 'mg_elegg',
    weapon: 'MG',
    name: 'Elegg · BOOM Plasma (1:1)',
    modelUrl: '/viewmodel/custom/mg_elegg.glb',
    ownerId: 'c500_00',
    sightY: 0.264,
    adsZ: -0.56,
    adsMode: 'brace',
    zoom: 1.25,
  },
  {
    id: 'classic_mg',
    weapon: 'MG',
    name: 'Classic MG (Original)',
    modelUrl: '/viewmodel/c072_00.glb',
    sightY: 0.15,
    adsZ: -0.55,
    adsMode: 'iron',
    zoom: 2,
    classic: true,
  },

  // SR — Sniper Rifles
  {
    id: 'sr_delta',
    weapon: 'SR',
    name: 'Delta · Recon SR (1:1)',
    modelUrl: '/viewmodel/custom/sr_delta.glb',
    ownerId: 'c020_00',
    sightY: 0.16,
    adsZ: -0.34,
    adsMode: 'scope_sniper',
    reticle: '#98ff3b',
    zoom: 2,
  },
  {
    id: 'sr_alice',
    weapon: 'SR',
    name: 'Alice · Wonderland (1:1)',
    modelUrl: '/viewmodel/custom/sr_alice.glb',
    ownerId: 'c191_00',
    sightY: 0.154,
    adsZ: -0.34,
    adsMode: 'scope_sniper',
    reticle: '#ff78b8',
    zoom: 2,
  },
  {
    id: 'sr_redhood',
    weapon: 'SR',
    name: 'Red Hood · Wolfsbane (1:1)',
    modelUrl: '/viewmodel/custom/sr_redhood.glb',
    ownerId: 'c470_00',
    sightY: 0.156,
    adsZ: -0.34,
    adsMode: 'scope_sniper',
    reticle: '#ff3648',
    zoom: 2,
  },
  {
    id: 'classic_sr',
    weapon: 'SR',
    name: 'Classic SR (Original)',
    modelUrl: '/viewmodel/c020_00.glb',
    sightY: 0.15,
    adsZ: -0.36,
    adsMode: 'scope_sniper',
    reticle: '#98ff3b',
    zoom: 2,
    classic: true,
  },

  // RL — Rocket Launchers (braced focus, no top sight)
  {
    id: 'rl_anis',
    weapon: 'RL',
    name: 'Anis · Libertine Tail (1:1)',
    modelUrl: '/viewmodel/custom/rl_anis.glb',
    ownerId: 'c012_00',
    sightY: 0.24,
    adsZ: -0.44,
    adsMode: 'brace',
    zoom: 1.25,
  },
  {
    id: 'rl_laplace',
    weapon: 'RL',
    name: 'Laplace · Hero Cannon (1:1)',
    modelUrl: '/viewmodel/custom/rl_laplace.glb',
    ownerId: 'c100_00',
    sightY: 0.223,
    adsZ: -0.44,
    adsMode: 'brace',
    zoom: 1.25,
  },
  {
    id: 'classic_rl',
    weapon: 'RL',
    name: 'Classic RL (Original)',
    modelUrl: '/viewmodel/c012_00.glb',
    sightY: 0.16,
    adsZ: -0.55,
    adsMode: 'brace',
    zoom: 1.25,
    classic: true,
  },
]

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
}

export const weaponClasses: readonly Weapon[] = ['HG', 'AR', 'SMG', 'SG', 'MG', 'SR', 'RL']

export function weaponVariantsFor(weapon: Weapon): WeaponVariant[] {
  return weaponCatalog.filter((v) => v.weapon === weapon)
}

export function resolveWeaponVariant(
  weapon: Weapon,
  skins?: Partial<Record<Weapon, string>>,
): WeaponVariant {
  const id = skins?.[weapon] ?? defaultWeaponSkins[weapon]
  const found = byId.get(id)
  if (found && found.weapon === weapon) return found
  return byId.get(defaultWeaponSkins[weapon])!
}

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
