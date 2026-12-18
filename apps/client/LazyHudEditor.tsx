import { lazy, Suspense, type ComponentProps } from 'react'

const Editor = lazy(async () => ({ default: (await import('./HudEditor')).HudEditor }))

export function HudEditor(props: ComponentProps<typeof Editor>) {
  return (
    <Suspense fallback={<div role="status">Loading HUD editor…</div>}>
      <Editor {...props} />
    </Suspense>
  )
}
