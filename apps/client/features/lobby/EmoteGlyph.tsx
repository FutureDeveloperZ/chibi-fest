import type { EmoteMotif } from './locker-data'

export function EmoteGlyph({
  motif,
  accent,
  size = 44,
}: {
  motif: EmoteMotif
  accent: string
  size?: number
}) {
  return (
    <svg
      className="emote-glyph"
      width={size}
      height={size}
      viewBox="0 0 64 64"
      fill="none"
      aria-hidden="true"
    >
      <circle cx="32" cy="34" r="24" fill={accent} fillOpacity="0.14" />
      <ellipse cx="32" cy="54" rx="14" ry="3.2" fill="#041022" fillOpacity="0.45" />
      {motif === 'wave' && (
        <g stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="4.2">
          <circle cx="30" cy="17" r="6" fill="currentColor" stroke="none" />
          <path d="M30 25v14l-7 12M30 39l7 12" />
          <path d="M30 28l-10 7" />
          <path d="M30 28l11-8 5-7" stroke={accent} />
          <path d="M47 10c4 2 5 6 4 10" stroke={accent} strokeWidth="2.8" />
        </g>
      )}
      {motif === 'cheer' && (
        <g stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="4.2">
          <circle cx="32" cy="18" r="6" fill="currentColor" stroke="none" />
          <path d="M32 26v13l-8 12M32 39l8 12" />
          <path d="M32 29L18 17M32 29l14-12" />
          <path d="M13 11l4 2m34-2l-4 2M32 6v4" stroke={accent} strokeWidth="3" />
        </g>
      )}
      {motif === 'sprint' && (
        <g stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="4.2">
          <circle cx="39" cy="16" r="5.8" fill="currentColor" stroke="none" />
          <path d="M36 24l-6 12-11 4M30 36l8 6-4 10" />
          <path d="M35 26l11 3M34 27l-11-2" />
          <path d="M10 24h9M8 32h11M12 40h7" stroke={accent} strokeWidth="2.8" />
        </g>
      )}
      {motif === 'rest' && (
        <g stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="4.2">
          <circle cx="32" cy="17" r="6" fill="currentColor" stroke="none" />
          <path d="M32 25v15l-5 12M32 40l5 12" />
          <path d="M32 28l-9 9M32 28l9 9" />
          <path d="M43 13h7l-6 7h7" stroke={accent} strokeWidth="2.8" />
        </g>
      )}
      {motif === 'guitar' && (
        <g stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="4">
          <circle cx="28" cy="16" r="5.6" fill="currentColor" stroke="none" />
          <path d="M28 24l1 15-8 12M29 39l10 12" />
          <path d="M20 35l22-11" stroke={accent} strokeWidth="5.2" />
          <circle cx="22" cy="35" r="5" fill={accent} stroke="none" />
          <path d="M44 19l6-3" stroke={accent} strokeWidth="3.2" />
          <path d="M28 27l9 2M28 27l-6 7" />
        </g>
      )}
      {motif === 'heart' && (
        <g stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="4">
          <path
            d="M32 49S15 38 15 25c0-6 4.6-10.5 10.2-10.5 3.4 0 5.6 1.7 6.8 4 1.2-2.3 3.4-4 6.8-4C44.4 14.5 49 19 49 25c0 13-17 24-17 24Z"
            fill={accent}
            fillOpacity="0.32"
            stroke={accent}
            strokeWidth="3.8"
          />
          <circle cx="32" cy="24" r="4.2" fill="currentColor" stroke="none" />
          <path d="M32 30v9l-5 6M32 39l5 6M25 32l7-1 7 1" strokeWidth="3.4" />
        </g>
      )}
      {motif === 'star' && (
        <g stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="4">
          <path
            d="M32 9l5.5 11.4L50 22.2l-9 8.8 2.2 12.5L32 37.6l-11.2 5.9L23 31l-9-8.8 12.5-1.8L32 9Z"
            fill={accent}
            fillOpacity="0.28"
            stroke={accent}
            strokeWidth="3.2"
          />
          <circle cx="32" cy="23" r="4.2" fill="currentColor" stroke="none" />
          <path d="M32 29v11l-6 10M32 40l6 10M22 28l10 3 10-3" strokeWidth="3.6" />
        </g>
      )}
      {motif === 'flame' && (
        <g stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="4">
          <path
            d="M34 10c2 8-5 11-5 17 0 3.2 2.4 5.5 5 5.5 3.6 0 6-3.2 6-7.5 4.8 4.4 7.5 9.8 7.5 15.2 0 8.8-7 15.3-15.5 15.3S16.5 49 16.5 40.2c0-7.2 4.8-13.2 10.5-18.8 1.4-1.4 4.8-5.4 7-11.4Z"
            fill={accent}
            fillOpacity="0.28"
            stroke={accent}
            strokeWidth="3.4"
          />
          <circle cx="32" cy="28" r="4" fill="currentColor" stroke="none" />
          <path d="M32 34v10l-5 7M32 44l5 7M24 34l8 3 8-5" strokeWidth="3.4" />
        </g>
      )}
      {motif === 'crown' && (
        <g stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="4">
          <path
            d="M15 24l6-11 11 8 11-8 6 11-4 4H19l-4-4Z"
            fill={accent}
            fillOpacity="0.34"
            stroke={accent}
            strokeWidth="3.2"
          />
          <circle cx="32" cy="31" r="4.5" fill="currentColor" stroke="none" />
          <path d="M32 37v8l-6 7M32 45l6 7M22 40l10-1 10 1" strokeWidth="3.6" />
        </g>
      )}
      {motif === 'spark' && (
        <g stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="4">
          <circle cx="32" cy="17" r="5.6" fill="currentColor" stroke="none" />
          <path d="M32 25v14l-9 11M32 39l9 11" />
          <path d="M32 28l-11-2-4-7M32 28l11 2 4-7" />
          <path d="M12 14l6-4-2 8 6-3M50 38l-5 8 7-2-4 7" stroke={accent} strokeWidth="2.8" />
        </g>
      )}
      {motif === 'bounce' && (
        <g stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="4.2">
          <circle cx="32" cy="15" r="5.6" fill="currentColor" stroke="none" />
          <path d="M32 23l-2 12-10 6 4 9M30 35l11 4-2 11" />
          <path d="M31 26l-11-5M31 26l12-6" />
          <path d="M18 52c8 4 20 4 28 0" stroke={accent} strokeWidth="3" />
        </g>
      )}
      {motif === 'spin' && (
        <g stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="4">
          <circle cx="32" cy="16" r="5.6" fill="currentColor" stroke="none" />
          <path d="M32 24v15l-6 12M32 39l9 10" />
          <path d="M18 27l14 2 14-5" />
          <path
            d="M14 38c0 5 8 8 18 8s18-3 18-8"
            stroke={accent}
            strokeWidth="3"
            strokeDasharray="6 4"
          />
          <path d="M46 34l5 4-6 3" stroke={accent} strokeWidth="2.8" />
        </g>
      )}
      {motif === 'groove' && (
        <g stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="4.2">
          <circle cx="34" cy="16" r="5.6" fill="currentColor" stroke="none" />
          <path d="M33 24l-4 14-9 12M29 38l11 5 1 8" />
          <path d="M32 27l-12 3-4-7M32 27l12-4 5 5" />
          <path d="M14 14v8M14 14l7-2v7" stroke={accent} strokeWidth="2.8" />
          <circle cx="12" cy="23" r="2.2" fill={accent} stroke="none" />
        </g>
      )}
      {motif === 'vibe' && (
        <g stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="4.2">
          <circle cx="30" cy="16" r="5.6" fill="currentColor" stroke="none" />
          <path d="M30 24l4 14-8 13M34 38l9 13" />
          <path d="M31 27l-12-4M31 27l13 5" />
          <path d="M45 13c4 3 4 9 0 12M50 10c6 5 6 13 0 18" stroke={accent} strokeWidth="2.8" />
        </g>
      )}
    </svg>
  )
}
