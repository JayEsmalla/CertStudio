// Each mark can be replaced by the issuer's logo in Quick setup.
const motifs: Record<string, string> = {
  academic:
    '<path d="M14 47 60 27 106 47 60 67Z" fill="white"/><path d="M33 63v15q27 17 54 0V63L60 74Z" fill="white"/><path d="M100 48v27" stroke="white" stroke-width="4"/>',
  corp: '<path d="M24 84 53 28h15L39 84Zm24 0 28-54 9 16-20 38Zm25 0 16-29 15 29Z" fill="white"/>',
  modern: '<path d="M60 19Q65 54 101 60Q65 66 60 101Q55 66 19 60Q55 54 60 19" fill="white"/>',
  community: '<path d="M60 93C-14 49 45 11 60 45C79 11 132 50 60 93Z" fill="white"/>',
  plum: '<path d="M60 25 96 50 60 92 24 50ZM24 50H96M60 25 46 50 60 92 74 50Z" fill="none" stroke="white" stroke-width="5"/>',
  event:
    '<g fill="white"><rect x="28" y="40" width="13" height="40" rx="6"/><rect x="53" y="23" width="13" height="74" rx="6"/><rect x="78" y="33" width="13" height="54" rx="6"/></g>',
  institutional:
    '<path d="M23 46 60 25 97 46ZM24 82h72v9H24ZM32 52h11v25H32Zm22 0h12v25H54Zm23 0h11v25H77Z" fill="white"/>',
  health: '<path d="M48 25h24v23h23v24H72v23H48V72H25V48h23Z" fill="white"/>',
  training: '<path d="M24 34Q46 30 56 40V88Q46 79 24 82ZM96 34Q74 30 64 40V88Q74 79 96 82Z" fill="white"/>',
  speaker:
    '<rect x="45" y="24" width="30" height="46" rx="15" fill="white"/><path d="M32 54a28 28 0 0 0 56 0M60 82v13M44 95H76" fill="none" stroke="white" stroke-linecap="round" stroke-width="6"/>',
  volunteer:
    '<path d="M23 72H97M38 85H82M60 28V18M36 36l-8-8M84 36l8-8M28 56H18M92 56h10" stroke="white" stroke-width="6" stroke-linecap="round"/><path d="M38 64a22 22 0 1 1 44 0Z" fill="white"/>',
  award:
    '<path d="M37 28H83Q83 69 65 73V85H81V94H39V85H55V73Q37 69 37 28Z" fill="white"/><path d="M37 35H23Q23 64 52 64M83 35H97Q97 64 68 64" stroke="white" stroke-width="6" fill="none"/>',
}

export function emblem(id: string, ink: string, accent: string) {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120" width="120" height="120">
    <circle cx="60" cy="60" r="59" fill="white"/>
    <circle cx="60" cy="60" r="55" fill="${ink}"/>
    <circle cx="60" cy="60" r="49" fill="none" stroke="${accent}" stroke-width="3"/>
    ${motifs[id]}
  </svg>`
}

const leaf = '<path d="M0 0Q-16 -1 -19 -24Q-6 -22 0 0M0 0Q16 -1 19 -24Q6 -22 0 0"/>'
const branches = Array.from(
  { length: 8 },
  (_, i) => `<g transform="rotate(${i * 10 - 40} 0 0) translate(-83 0) rotate(-22)">${leaf}</g>`,
).join('')

export const ornaments = {
  wreath: `<g fill="#c29746">${branches}<g transform="scale(-1 1)">${branches}</g></g>`,
  jewel: `<g stroke="#ba8f49" fill="none" stroke-width="2">
     <path d="M-100 0H-42L0 -14 42 0 0 14 -42 0M42 0H100M-55 0 0 -24 55 0 0 24Z"/>
     <path d="M-11 0 0 -11 11 0 0 11Z" fill="#71365f"/></g>`,
  sound: `<g stroke="#f3cabb" stroke-width="5" stroke-linecap="round">${[7, 14, 25, 17, 38, 55, 30, 14, 36, 45, 28, 18, 7].map((h, i) => `<path d="M${i * 13 - 78} ${-h}v${2 * h}"/>`).join('')}</g>`,
  sunrise: `<g fill="none" stroke="#ef9b43" stroke-linecap="round" stroke-width="6">
   ${Array.from({ length: 11 }, (_, i) => `<path transform="rotate(${i * 18})" d="M-73 0h14"/>`).join('')}
   <path d="M-74 15H74M-55 32H55M-32 49H32"/><path d="M-44 0a44 44 0 0 1 88 0Z" fill="#ffc565"/></g>`,
  medal: `<path fill="#c73b4b" d="M-54 -2 -81 94 -49 80 -30 100 0 10 30 100 49 80 81 94 54 -2Z"/>
    <circle r="74" fill="#16223d" stroke="#dfb047" stroke-width="7"/>
    <circle r="62" stroke="#efcc6e" stroke-width="3" stroke-dasharray="2 5" fill="none"/>
    <g transform="translate(-60 -60)">${motifs.award}</g>`,
}
