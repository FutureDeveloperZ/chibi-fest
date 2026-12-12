import { read } from '../../packages/progression'
import { download } from './shared'

export function inspectSave() {
  const inspect = document.querySelector('pre')!
  const summary = document.querySelector('#summary')!
  const dialog = document.querySelector('dialog')!
  const reset = document.querySelector<HTMLButtonElement>('#reset')!
  const exportButton = document.querySelector<HTMLButtonElement>('#download')!
  function refresh() {
    try {
      const raw = localStorage.getItem('festival')
      reset.disabled = exportButton.disabled = raw === null
      inspect.textContent = raw ?? ''
      if (raw === null) {
        summary.textContent = 'No saved profile for this origin.'
        return
      }
      summary.textContent = 'Unrecognized profile format. Export the raw data for recovery.'
      const data = JSON.parse(raw)
      inspect.textContent = JSON.stringify(data, null, 2)
      if ([1, 2].includes(data?.version) && Array.isArray(data.history)) {
        const profile = read()
        summary.textContent = [
          profile.name,
          'Schema ' + data.version,
          profile.history.length + ' matches',
          profile.xp + ' XP',
          new Blob([raw]).size + ' bytes',
        ].join(' • ')
      }
    } catch (error) {
      if (!(error instanceof SyntaxError)) {
        summary.textContent = 'Profile unavailable. Browser storage is disabled.'
        reset.disabled = exportButton.disabled = true
      }
    }
  }
  document.querySelector<HTMLButtonElement>('#refresh')!.onclick = refresh
  exportButton.onclick = () => {
    const data = localStorage.getItem('festival')
    if (data !== null)
      download(new Blob([data], { type: 'application/json' }), 'chibi-fest-profile.json')
  }
  reset.onclick = () => {
    dialog.returnValue = ''
    dialog.showModal()
  }
  dialog.onclose = () => {
    if (dialog.returnValue === 'confirm') localStorage.removeItem('festival')
    refresh()
  }
  window.addEventListener('storage', refresh)
  return refresh
}
