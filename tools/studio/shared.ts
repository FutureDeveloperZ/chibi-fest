export function download(blob: Blob, name: string) {
  const link = document.createElement('a')
  link.href = URL.createObjectURL(blob)
  link.download = name
  link.click()
  setTimeout(() => URL.revokeObjectURL(link.href), 30000)
}
export function button(id: string) {
  return document.querySelector<HTMLButtonElement>('#' + id)!
}
export function select(id: string) {
  return document.querySelector<HTMLSelectElement>('#' + id)!
}
export function input(id: string) {
  return document.querySelector<HTMLInputElement>('#' + id)!
}
