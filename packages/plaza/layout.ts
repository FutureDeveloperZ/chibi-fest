/** Share screen fractions between the 3D pedestals and the interactive squad labels. */
export function lineup(width: number, height: number, party: boolean, members: number) {
  const aspect = width / Math.max(1, height)
  const tall = aspect <= 1
  const compact = aspect < 1.5 || height <= 540 || width < 1000
  const full = members >= 3
  // In landscape the party panel shares the stage. Leave room for its inner edge
  // even when the minimum panel width is in effect.
  const panel = width <= 740 ? .48 : height <= 580 ? Math.max(300 / width, .38) : Math.max(338 / width, .30)
  const space = party && !tall ? .96 - Math.min(.48, panel) : 1
  const focus = party && !tall ? space * (full ? .38 : .5) : tall && full ? .39 : .5
  let distance = compact ? 5.85 : 5.21
  if(tall) distance = party ? 12.9 : Math.max(height < 670 ? 9.55 : 7.9, (full ? 4.7 : 4.1) / aspect)
  else if(full) distance = Math.max(distance, (party ? 4.55 / space : 8.2) / aspect)
  const feet = party && tall ? (height < 730 ? .352 : .405) : tall ? (height < 670 ? .561 : .642) : .866
  const center = distance * (feet - .5) * .608
  const cameraX = (.5 - focus) * distance * aspect * .596
  const spread = tall ? (full ? [.12,.647,.88] : [.15,.85])
    : party ? (full ? [.13,.645,.875] : [.18,.82]).map(x=>x*space)
    : compact ? (full ? [.365,.656,.818] : [.363,.698]) : [.325,.675,.829]
  const positions=spread.map((fraction,i)=>{
    const z=i===2 ? -2.15 : -1.24
    const scale=tall ? (full ? .46 : .62) : compact ? (full ? .59 : .66) : i===2 ? .77 : .8
    return {fraction,z,scale,x:cameraX+(fraction-.5)*(distance-z)*aspect*.596}
  })
  return {positions,distance,center,focus,x:cameraX}
}
export type Lineup = ReturnType<typeof lineup>
