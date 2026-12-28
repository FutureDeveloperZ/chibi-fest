import type { WeaponVariant } from '../../../../packages/viewmodel/catalog'

interface ScopeOverlayProps {
  variant: WeaponVariant
  hit: boolean
  headHit: boolean
}

/** CS:GO-style full-screen sniper / tactical ACOG scope lens pressed right up to the camera. */
export function ScopeOverlay({ variant, hit, headHit }: ScopeOverlayProps) {
  const isSniper = variant.adsMode === 'scope_sniper'
  const accent = variant.reticle ?? '#ff5263'
  const r = isSniper ? 45 : 41
  const maskId = isSniper ? 'scope-mask-sniper' : 'scope-mask-acog'
  const vigId = isSniper ? 'scope-vig-sniper' : 'scope-vig-acog'

  return (
    <div
      className={`scope-overlay ${isSniper ? 'scope-sniper' : 'scope-acog'}`}
      data-scope={variant.id}
      aria-hidden="true"
    >
      <svg viewBox="0 0 100 100" preserveAspectRatio="xMidYMid slice" className="scope-svg">
        <defs>
          <mask id={maskId}>
            <rect x="0" y="0" width="100" height="100" fill="white" />
            <circle cx="50" cy="50" r={r} fill="black" />
          </mask>
          <radialGradient id={vigId} cx="50%" cy="50%" r="50%">
            <stop offset="66%" stopColor="rgba(0,0,0,0)" />
            <stop offset="88%" stopColor="rgba(4,8,14,0.22)" />
            <stop offset="100%" stopColor="rgba(2,4,8,0.82)" />
          </radialGradient>
        </defs>

        {/* Peripheral blackout (sniper) or dark AUG-style rim (ACOG) */}
        <rect
          x="0"
          y="0"
          width="100"
          height="100"
          fill={isSniper ? '#04060a' : 'rgba(5, 8, 13, 0.78)'}
          mask={`url(#${maskId})`}
        />

        {/* Optical edge vignette inside lens */}
        <circle cx="50" cy="50" r={r} fill={`url(#${vigId})`} />

        {/* Machined ocular housing bezel */}
        <circle
          cx="50"
          cy="50"
          r={r + (isSniper ? 0.6 : 1.4)}
          fill="none"
          stroke={isSniper ? '#18202d' : '#101620'}
          strokeWidth={isSniper ? 1.6 : 3.2}
        />

        {isSniper ? (
          <g>
            {/* Full-lens CS:GO duplex crosshairs */}
            <line x1={50 - r} y1="50" x2={50 + r} y2="50" stroke="#080b10" strokeWidth="0.22" />
            <line x1="50" y1={50 - r} x2="50" y2={50 + r} stroke="#080b10" strokeWidth="0.22" />
            {/* Thick outer duplex posts */}
            <line x1={50 - r} y1="50" x2={50 - r * 0.44} y2="50" stroke="#080b10" strokeWidth="0.72" />
            <line x1={50 + r * 0.44} y1="50" x2={50 + r} y2="50" stroke="#080b10" strokeWidth="0.72" />
            <line x1="50" y1={50 + r * 0.44} x2="50" y2={50 + r} stroke="#080b10" strokeWidth="0.72" />
            {variant.id !== 'sr_redhood' && (
              <line x1="50" y1={50 - r} x2="50" y2={50 - r * 0.56} stroke="#080b10" strokeWidth="0.72" />
            )}
            {/* Mil-dot rangefinder ticks */}
            {[0.14, 0.25, 0.36].map((f) => {
              const d = r * f
              const t = f === 0.25 ? 1.2 : 0.75
              return (
                <g key={f} stroke="#0a0e14" strokeWidth="0.22">
                  <line x1={50 - d} y1={50 - t} x2={50 - d} y2={50 + t} />
                  <line x1={50 + d} y1={50 - t} x2={50 + d} y2={50 + t} />
                  <line x1={50 - t} y1={50 + d} x2={50 + t} y2={50 + d} />
                </g>
              )
            })}
            {/* Character-specific illuminated reticle accent */}
            {variant.id === 'sr_redhood' ? (
              <g stroke={accent} fill="none">
                <polyline points="47.8,52.0 50,50 52.2,52.0" strokeWidth="0.45" />
                <circle cx="50" cy="50" r="0.55" fill={accent} stroke="none" />
              </g>
            ) : (
              <g stroke={accent} fill="none">
                <circle cx="50" cy="50" r="2.6" strokeWidth="0.30" />
                <circle cx="50" cy="50" r="0.55" fill={accent} stroke="none" />
              </g>
            )}
          </g>
        ) : (
          <g>
            {/* Tactical 2x ACOG crosshair + BDC drop ticks */}
            <line x1={50 - r} y1="50" x2="46.2" y2="50" stroke="#080b10" strokeWidth="0.34" />
            <line x1="53.8" y1="50" x2={50 + r} y2="50" stroke="#080b10" strokeWidth="0.34" />
            <line x1="50" y1="53.2" x2="50" y2={50 + r} stroke="#080b10" strokeWidth="0.34" />
            {[
              [55, 2.2],
              [59, 1.6],
              [63, 1.1],
            ].map(([y, hw]) => (
              <line
                key={y}
                x1={50 - hw}
                y1={y}
                x2={50 + hw}
                y2={y}
                stroke="#080b10"
                strokeWidth="0.28"
              />
            ))}
            <polyline
              points="47.8,52.0 50,50 52.2,52.0"
              fill="none"
              stroke={accent}
              strokeWidth="0.52"
            />
            <circle cx="50" cy="50" r="0.5" fill={accent} />
          </g>
        )}

        {/* Crisp hit / headshot confirmation ticks inside the scope */}
        {(hit || headHit) && (
          <g stroke={headHit ? '#ff4d6d' : '#ffffff'} strokeWidth="0.45">
            <line x1="47.5" y1="47.5" x2="48.8" y2="48.8" />
            <line x1="52.5" y1="47.5" x2="51.2" y2="48.8" />
            <line x1="47.5" y1="52.5" x2="48.8" y2="51.2" />
            <line x1="52.5" y1="52.5" x2="51.2" y2="51.2" />
          </g>
        )}
      </svg>
    </div>
  )
}
