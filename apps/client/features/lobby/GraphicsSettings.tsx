import { ArrowLeft } from 'lucide-react'
import { useEffect, useState } from 'react'
import {
  graphicsPreset,
  type Profile,
  qualities,
  selectedGraphicsPreset,
} from '../../../../packages/progression'
import './graphics-settings.css'

type GraphicsProps = {
  p: Profile
  patch: (values: Partial<Profile>) => void
}

const switches = [
  ['sunlight', 'Sunlight'],
  ['shadows', 'Shadows'],
  ['hdri', 'HDRI lighting'],
  ['reflections', 'Reflections'],
  ['materials', 'Material detail'],
  ['fog', 'Distance fog'],
  ['toneMapping', 'Tone mapping'],
  ['adaptive', 'Adaptive resolution'],
  ['motion', 'Motion effects'],
  ['reducedFlashes', 'Reduce flashes'],
] as const

const sliders = [
  ['bloom', 'Bloom', 0, 1, 0.01],
  ['motionBlur', 'Motion blur', 0, 1, 0.01],
  ['brightness', 'Map brightness', 0.75, 1.6, 0.05],
  ['resolution', 'Resolution', 0.5, 1.5, 0.01],
] as const

export function GraphicsSettings({ p, patch }: GraphicsProps) {
  const preset = selectedGraphicsPreset(p)
  const [reduceMotion, setReduceMotion] = useState(false)
  useEffect(() => {
    const preference = matchMedia('(prefers-reduced-motion: reduce)')
    const sync = () => setReduceMotion(preference.matches)
    sync()
    preference.addEventListener('change', sync)
    return () => preference.removeEventListener('change', sync)
  }, [])
  const blocked = {
    bloom: p.reducedFlashes && 'Reduce flashes is on',
    motionBlur: reduceMotion ? 'Device requests reduced motion' : !p.motion && 'Motion effects are off',
    brightness: false,
    resolution: false,
  }
  return (
    <section className="graphics-settings" aria-label="Map graphics">
      <label className="graphics-preset">
        Graphics
        <select
          aria-label="Graphics"
          value={preset}
          onChange={(e) => patch(graphicsPreset(+e.target.value))}
        >
          {qualities.map((name, i) =>
            i === qualities.length - 1 && i !== preset ? null : (
              <option key={name} value={i} disabled={i === qualities.length - 1}>
                {name}
              </option>
            ),
          )}
        </select>
      </label>
      <div className="graphics-switches">
        {switches.map(([key, label]) => (
          <label key={key}>
            {label}
            <input type="checkbox" checked={p[key]} onChange={() => patch({ [key]: !p[key] })} />
          </label>
        ))}
      </div>
      {sliders.map(([key, label, min, max, step]) => {
        const reason = blocked[key]
        const text = reason || !p[key] ? 'Off' : Math.round(p[key] * 100) + '%'
        return (
          <label className="graphics-slider" key={key}>
            {label}
            <input
              aria-label={label}
              aria-valuetext={text}
              aria-describedby={reason ? key + '-disabled' : undefined}
              type="range"
              min={min}
              max={max}
              step={step}
              disabled={!!reason}
              value={reason ? 0 : p[key]}
              onChange={(e) => patch({ [key]: +e.target.value })}
            />
            <span>{text}</span>
            {reason && <span id={key + '-disabled'}>{reason}</span>}
          </label>
        )
      })}
    </section>
  )
}

export function PauseGraphics({
  p,
  patch,
  online,
  back,
}: GraphicsProps & { online: boolean; back: () => void }) {
  return (
    <div className="veil pause-graphics" role="dialog" aria-modal="true" aria-label="Graphics settings">
      <article>
        <div className="graphics-bar">
          <button type="button" autoFocus onClick={back}>
            <ArrowLeft /> Back
          </button>
          <span>
            {online && <b>Your online match is still running.</b>}Texture quality updates next match.
          </span>
        </div>
        <GraphicsSettings p={p} patch={patch} />
      </article>
    </div>
  )
}
