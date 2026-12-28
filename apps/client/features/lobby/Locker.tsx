import {
  ArrowLeft,
  Check,
  Heart,
  MoreHorizontal,
  Palette,
  Plus,
  Save,
  Shirt,
  Shuffle,
  Sparkles,
} from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { versionedAsset } from '../../../../packages/assets/version'
import { roster } from '../../../../packages/characters'
import type { SyncedInventory } from '../party/cloud'
import { EmoteSlots } from './EmoteWheel'
import {
  activeStyleForGroup,
  type CharacterGroup,
  filterAndSortGroups,
  findCharacterGroup,
  groupRoster,
  isGroupFavorited,
  rosterUnitCode,
  toggleEmoteFavorite,
  toggleGroupFavorite,
} from './locker-data'
import { MenuHeading } from './MenuHeading'
import type { MenuProps } from './menu'
import './locker.css'

const getChar = (id: string) => roster.find((c) => c.id === id) ?? roster[0]

export function Locker({
  p,
  patch,
  emote,
  go,
  inventory,
}: MenuProps & { inventory?: SyncedInventory | null }) {
  const [tab, setTab] = useState('Character')
  const [query, setQuery] = useState('')
  const [sort, setSort] = useState('Roster')
  const [menuUnit, setMenuUnit] = useState<string | null>(null)
  const [editingUnit, setEditingUnit] = useState<string | null>(null)
  const panelRef = useRef<HTMLElement>(null)

  const ownedRes = useMemo(
    () => (inventory ? new Set(inventory.resourceIds ?? Object.keys(inventory.units)) : null),
    [inventory],
  )
  const pool = useMemo(
    () =>
      ownedRes
        ? roster.filter((c) => {
            const code = rosterUnitCode(c.id)
            return (code && ownedRes.has(code)) || (ownedRes.size === 0 && c.id === 'c010_00')
          })
        : roster,
    [ownedRes],
  )
  const groups = useMemo(() => groupRoster(pool), [pool])
  const visibleGroups = useMemo(
    () => filterAndSortGroups(groups, query, sort, p.stars),
    [groups, query, sort, p.stars],
  )

  const hero = getChar(p.character)
  const activeGroup = useMemo(() => findCharacterGroup(groups, hero.id), [groups, hero.id])
  const activeStyle = activeGroup ? activeStyleForGroup(activeGroup, hero.id) : null
  const editingGroup = useMemo(
    () => (editingUnit ? (groups.find((g) => g.unitKey === editingUnit) ?? null) : null),
    [groups, editingUnit],
  )
  const menuGroup = useMemo(
    () => (menuUnit ? (groups.find((g) => g.unitKey === menuUnit) ?? null) : null),
    [groups, menuUnit],
  )

  useEffect(() => {
    if (!menuUnit) return
    const onPointerDown = (event: MouseEvent) => {
      const target = event.target
      if (target instanceof Element && target.closest('.tile-menu, .tile-more')) return
      setMenuUnit(null)
    }
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setMenuUnit(null)
    }
    window.addEventListener('pointerdown', onPointerDown)
    window.addEventListener('keydown', onKeyDown)
    return () => {
      window.removeEventListener('pointerdown', onPointerDown)
      window.removeEventListener('keydown', onKeyDown)
    }
  }, [menuUnit])

  const outfit = { character: p.character, effect: p.effect, pet: p.pet }

  function equipGroup(group: CharacterGroup) {
    const next = activeStyleForGroup(group, p.character)
    patch({ character: next.id })
  }

  function openEditStyle(group: CharacterGroup) {
    setMenuUnit(null)
    setTab('Character')
    setEditingUnit(group.unitKey)
    if (!group.styles.some((s) => s.id === p.character)) {
      patch({ character: group.base.id })
    }
  }

  function toggleStar(group: CharacterGroup) {
    const current = activeStyleForGroup(group, p.character)
    patch({ stars: toggleGroupFavorite(group, p.stars, current.id) })
  }

  return (
    <>
      <main className="panel locker" ref={panelRef}>
        <MenuHeading title="Locker" icon={Shirt} close={() => go('Play')} />
        <div className="row tabs">
          {['Character', 'Style', 'Emotes', 'Presets'].map((t) => (
            <button
              key={t}
              aria-pressed={tab === t}
              className={tab === t ? 'on' : ''}
              onClick={() => {
                setTab(t)
                setMenuUnit(null)
                if (t !== 'Character') setEditingUnit(null)
              }}
            >
              {t}
            </button>
          ))}
        </div>

        {tab === 'Character' ? (
          editingGroup ? (
            <section className="style-editor" aria-label={`Edit styles for ${editingGroup.baseName}`}>
              <div className="style-editor-head">
                <button className="style-back" onClick={() => setEditingUnit(null)}>
                  <ArrowLeft size={16} /> Back
                </button>
                <div className="style-editor-title">
                  <small>
                    {editingGroup.rarity} • {editingGroup.styles.length} Styles
                  </small>
                  <h2>{editingGroup.baseName}</h2>
                </div>
              </div>

              <p className="style-editor-hint">
                Select a style to preview and equip on {editingGroup.baseName}.
              </p>

              <div className="style-grid">
                {editingGroup.styles.map((style) => {
                  const selected = p.character === style.id
                  return (
                    <button
                      key={style.id}
                      type="button"
                      className={`style-card${selected ? ' equipped' : ''}`}
                      aria-label={`${editingGroup.baseName} — ${style.styleLabel}`}
                      aria-pressed={selected}
                      onClick={() => patch({ character: style.id })}
                    >
                      <span className="style-card-media">
                        <img loading="lazy" src={versionedAsset(style.portrait)} alt="" />
                        {selected && (
                          <span className="tile-check" aria-hidden="true">
                            <Check size={14} />
                          </span>
                        )}
                      </span>
                      <span className="style-card-label">
                        <strong>{style.styleLabel}</strong>
                        <small>{style.isBase ? 'Base' : 'Variant'}</small>
                      </span>
                    </button>
                  )
                })}
              </div>

              <div className="style-editor-foot">
                <button className="primary" onClick={() => setEditingUnit(null)}>
                  <Check size={16} /> Done
                </button>
                <button onClick={() => toggleStar(editingGroup)}>
                  <Heart size={16} fill={isGroupFavorited(editingGroup, p.stars) ? '#ff5799' : 'none'} />
                  {isGroupFavorited(editingGroup, p.stars) ? 'Favorited' : 'Favorite'}
                </button>
              </div>
            </section>
          ) : (
            <>
              <div className="row">
                <input
                  type="search"
                  aria-label="Search characters or styles"
                  placeholder="Find an outfit"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                />
                <select aria-label="Sort" value={sort} onChange={(e) => setSort(e.target.value)}>
                  {['Roster', 'A–Z', 'Favorites'].map((s) => (
                    <option key={s}>{s}</option>
                  ))}
                </select>
                <button
                  title="Random character"
                  disabled={!visibleGroups.length}
                  onClick={() => {
                    const pick = visibleGroups[Math.floor(Math.random() * visibleGroups.length)]
                    const style = pick.styles[Math.floor(Math.random() * pick.styles.length)]
                    patch({ character: style.id })
                  }}
                >
                  <Shuffle />
                </button>
              </div>
              {!visibleGroups.length && (
                <p>
                  {sort === 'Favorites'
                    ? 'No matching favorites. Use the heart or ••• menu to save a character.'
                    : 'No characters found.'}
                </p>
              )}
              <div className="character-grid">
                {visibleGroups.map((group) => {
                  const isEquipped = group.styles.some((s) => s.id === p.character)
                  const display = activeStyleForGroup(group, p.character)
                  const favorited = isGroupFavorited(group, p.stars)
                  const hasStyles = group.styles.length > 1
                  const menuOpen = menuUnit === group.unitKey
                  return (
                    <div
                      key={group.unitKey}
                      className={`locker-tile${isEquipped ? ' is-equipped' : ''}${menuOpen ? ' menu-open' : ''}`}
                    >
                      <button
                        type="button"
                        className={`tile-select${isEquipped ? ' equipped' : ''}`}
                        aria-label={group.baseName}
                        title={
                          hasStyles
                            ? `${group.baseName} (${group.styles.length} styles)`
                            : group.baseName
                        }
                        onClick={() => {
                          setMenuUnit(null)
                          equipGroup(group)
                        }}
                      >
                        <img loading="lazy" src={versionedAsset(display.portrait)} alt="" />
                        <span className={`rarity-bar rarity-${group.rarity.toLowerCase()}`} />
                        {favorited && (
                          <span className="tile-fav" aria-hidden="true">
                            <Heart size={12} fill="#ff5799" color="#ff5799" />
                          </span>
                        )}
                        {isEquipped && (
                          <span className="tile-check" aria-hidden="true">
                            <Check size={13} />
                          </span>
                        )}
                        {hasStyles && (
                          <span
                            className="tile-style-plus"
                            title={`${group.styles.length} styles available`}
                            aria-hidden="true"
                          >
                            <Plus size={11} strokeWidth={3.4} />
                          </span>
                        )}
                        <span className="tile-name">{group.baseName}</span>
                      </button>

                      <button
                        type="button"
                        className="tile-more"
                        aria-label={`Options for ${group.baseName}`}
                        aria-haspopup="menu"
                        aria-expanded={menuOpen}
                        title={`Options for ${group.baseName}`}
                        onClick={(event) => {
                          event.stopPropagation()
                          setMenuUnit(menuOpen ? null : group.unitKey)
                        }}
                      >
                        <MoreHorizontal size={15} />
                      </button>

                      {menuOpen && menuGroup && (
                        <div className="tile-menu" role="menu" aria-label={`${group.baseName} options`}>
                          {hasStyles && (
                            <button
                              type="button"
                              role="menuitem"
                              className="tile-menu-primary"
                              onClick={() => openEditStyle(group)}
                            >
                              <Palette size={15} />
                              <span>Edit Style</span>
                              <em className="style-count">{group.styles.length}</em>
                            </button>
                          )}
                          {!isEquipped && (
                            <button
                              type="button"
                              role="menuitem"
                              onClick={() => {
                                equipGroup(group)
                                setMenuUnit(null)
                              }}
                            >
                              <Check size={15} />
                              <span>Equip</span>
                            </button>
                          )}
                          <button
                            type="button"
                            role="menuitem"
                            onClick={() => {
                              toggleStar(group)
                              setMenuUnit(null)
                            }}
                          >
                            <Heart size={15} fill={favorited ? '#ff5799' : 'none'} />
                            <span>{favorited ? 'Unfavorite' : 'Favorite'}</span>
                          </button>
                        </div>
                      )}
                    </div>
                  )
                })}
              </div>
            </>
          )
        ) : tab === 'Style' ? (
          <>
            <h2>Aura</h2>
            <div className="style-chips">
              {p.owned
                .filter((n) => n !== 'Mochi')
                .map((n) => (
                  <button
                    key={n}
                    className={n === p.effect ? 'on' : ''}
                    onClick={() => patch({ effect: n })}
                  >
                    <Sparkles size={15} /> {n} {n === p.effect && <Check size={15} />}
                  </button>
                ))}
            </div>
            {p.owned.includes('Mochi') && (
              <>
                <h2>Companion</h2>
                <button className={p.pet ? 'on' : ''} onClick={() => patch({ pet: !p.pet })}>
                  Mochi {p.pet && <Check size={15} />}
                </button>
              </>
            )}
          </>
        ) : tab === 'Emotes' ? (
          <EmoteSlots
            slots={p.emoteSlots}
            stars={p.stars}
            assign={(emoteSlots) => patch({ emoteSlots })}
            toggleFavorite={(id) => patch({ stars: toggleEmoteFavorite(id, p.stars) })}
            preview={emote}
          />
        ) : (
          <>
            <button onClick={() => patch({ loadouts: [outfit, ...p.loadouts].slice(0, 10) })}>
              <Save /> Save current look
            </button>
            {!p.loadouts.length && <p>Save an outfit here to equip it again later.</p>}
            {p.loadouts.map((s, i) => (
              <div key={i} className="line">
                <button onClick={() => patch(s)}>
                  {getChar(s.character).name} • {s.effect}
                </button>
                <button onClick={() => patch({ loadouts: p.loadouts.filter((_, j) => j !== i) })}>
                  Remove
                </button>
              </div>
            ))}
          </>
        )}
      </main>
      <aside className="identity">
        <small>
          {hero.rarity} • Outfit
          {activeStyle && !activeStyle.isBase ? ` • ${activeStyle.styleLabel}` : ''}
        </small>
        <h2>{activeGroup?.baseName ?? hero.name}</h2>
        <div className="identity-actions">
          {activeGroup && activeGroup.styles.length > 1 && (
            <button className="identity-style-btn" onClick={() => openEditStyle(activeGroup)}>
              <Palette size={15} /> Edit Style ({activeGroup.styles.length})
            </button>
          )}
          <button
            onClick={() => {
              if (activeGroup) toggleStar(activeGroup)
            }}
          >
            <Heart
              size={15}
              fill={activeGroup && isGroupFavorited(activeGroup, p.stars) ? '#ff5799' : 'none'}
            />{' '}
            Favorite
          </button>
          <button
            onClick={() => {
              patch({ loadouts: [outfit, ...p.loadouts].slice(0, 10) })
              setTab('Presets')
              setEditingUnit(null)
            }}
          >
            <Save size={15} /> Save look
          </button>
        </div>
      </aside>
    </>
  )
}
