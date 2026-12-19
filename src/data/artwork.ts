type ArtworkLayer = {
  key: string
  name: string
  x: number
  y: number
  width: number
  height: number
  svg: string
}

// Keep the original composition available to identify previously saved, single-layer designs.
function layers(...parts: (string | ArtworkLayer)[]) {
  return {
    background: parts.filter((part) => typeof part === 'string').join(''),
    pieces: parts
      .filter((part) => typeof part !== 'string')
      .map((part) => (part.svg.includes('url(#gold)') ? { ...part, svg: gold + part.svg } : part)),
    original: parts.map((part) => (typeof part === 'string' ? part : part.svg)).join(''),
  }
}
function repeat(count: number, draw: (index: number) => string) {
  return Array.from({ length: count }, (_, i) => draw(i)).join('')
}

function corners(art: string) {
  return ['', 'translate(1200 0) scale(-1 1)', 'translate(0 848) scale(1 -1)', 'translate(1200 848) scale(-1 -1)']
    .map((t) => `<g transform="${t}">${art}</g>`)
    .join('')
}

const gold = `<defs><linearGradient id="gold" x2=".8" y2=".45">
  <stop stop-color="#996021"/><stop offset=".24" stop-color="#fbd986"/>
  <stop offset=".56" stop-color="#bb842d"/><stop offset=".8" stop-color="#f6d07b"/><stop offset="1" stop-color="#ae7322"/>
</linearGradient></defs>`
const star = '<path d="M0 -24 7 -8 25 -7 12 5 15 23 0 14 -15 23 -12 5 -25 -7 -7 -8Z"/>'
function seal(x: number, y: number, scale = 1) {
  return `<g transform="translate(${x} ${y}) scale(${scale})">
    <path fill="#172c47" d="M-60 121 -33 16 0 33 33 16 60 121 33 105 15 130 0 61 -15 130 -33 105Z"/>
    <path fill="none" stroke="#d4a553" stroke-width="3" d="M-51 107 -32 42M51 107 32 42"/>
    <g fill="url(#gold)">
      ${repeat(36, (i) => `<path transform="rotate(${i * 10})" d="M-9 -62 0 -76 9 -62Z"/>`)}
      <circle r="66" stroke="#bc892d" stroke-width="3"/>
      <circle r="55" fill="none" stroke="#ffedaf" stroke-width="5" stroke-dasharray="2 4"/>
      <circle r="48" stroke="#97601e" stroke-width="2"/>
      <circle r="43" fill="none" stroke="#fff6bf" stroke-width="2"/>
    </g><g fill="#fff0ae" transform="scale(1.26)">${star}</g>
  </g>`
}

const laurel = `<g fill="#bf8a32">
  ${['', 'scale(-1 1)']
    .map(
      (t) => `<g transform="${t}">
    <path d="M10 44Q-76 36 -45 -34Q-68 34 10 41"/>
    ${repeat(8, (i) => `<g transform="rotate(${(i - 3) * 15}) translate(-51 0)"><path d="M0 4Q-16 -5 -13 -18Q-3 -14 0 4M0 5Q-1 -7 13 -15Q14 -3 0 5"/></g>`)}
  </g>`,
    )
    .join('')}
  ${star}
</g>`

function frame(inset: number, stroke: string, width: number) {
  return `<rect x="${inset}" y="${inset}" width="${1200 - inset * 2}" height="${848 - inset * 2}" fill="none" stroke="${stroke}" stroke-width="${width}"/>`
}
const filigree = `<g fill="none" stroke="url(#gold)" stroke-width="3">
  <path d="M43 217Q110 164 53 107Q107 130 114 53Q164 110 217 43"/>
  <path d="M51 54Q141 31 123 88C100 146 43 74 91 72C110 71 101 100 88 86"/>
  <path d="M62 121C175 134 191 31 228 62Q248 84 221 92Q200 92 217 74Q174 69 153 128Q122 171 72 141"/>
  <path d="M102 130C165 138 167 81 202 96Q220 115 194 118Q173 111 161 133Q131 156 102 130"/>
  <path d="M85 163Q145 202 189 132Q131 180 85 163"/>
  <path d="M51 62L64 48L76 62L64 76Z"/>
  ${repeat(8, (i) => `<ellipse cx="150" cy="52" rx="${55 + i * 9}" ry="${8 + i * 1.6}" stroke-width="1.15"/>`)}
</g>`
export const heritage = layers(
  gold +
    frame(19, '#132d49', 38) +
    frame(11, 'url(#gold)', 3) +
    frame(31, 'url(#gold)', 4) +
    frame(48, '#c19957', 2) +
    frame(61, '#d2b37b', 1.8) +
    corners(`<path fill="#132d49" d="M31 30H243Q102 57 31 242Z"/>
    ${filigree}<g transform="matrix(0 1 1 0 0 0)">${filigree}</g>
    <path fill="url(#gold)" d="M51 51Q127 47 145 145Q47 127 51 51"/>
    <path fill="#152b41" d="M61 61Q116 63 133 133Q63 116 61 61"/>
    <path fill="#f6d38b" d="M76 76Q122 86 116 116Q86 122 76 76"/>
    <path d="M212 62h250M62 212v160" stroke="#c29a52" stroke-width="3"/>
  `) +
    `
  `,
  {
    key: 'logo',
    name: 'Organization logo',
    x: 515,
    y: 69,
    width: 170,
    height: 128,
    svg: `<g transform="translate(600 133) scale(.95)">${laurel}</g>`,
  },
  `
  <path stroke="#c49848" stroke-width="2" d="M239 320H368M832 320H961M286 505H914M204 694H436M764 694H996"/>
  <path fill="#bb872f" d="m230 320 11 -6 11 6 -11 6Zm718 0 11 -6 11 6 -11 6Z"/>
  `,
  { key: 'seal', name: 'Award seal', x: 532, y: 609, width: 136, height: 176, svg: `${seal(600, 675, 0.83)}` },
)

export const tide = layers(
  gold +
    `
  <path fill="#c3f3e9" d="M764 0H1200V848H533C1050 684 690 353 991 187Z"/>
  <path fill="#052e38" d="M789 0H1200V848H671C1137 725 739 292 1043 187Z"/>
  <path fill="#087474" d="M922 0H1200V848H753C1157 703 796 319 1111 210Z"/>
  <path fill="#16b7a3" d="M1027 0H1200V848H855C1193 691 891 365 1168 236Z"/>
  <path fill="#74e4cb" d="M1200 287V848H980C1228 717 962 495 1200 287Z"/>
  <path fill="#fafff9" d="M0 0H591C1034 58 1113 220 1200 331V451C1089 196 669 178 0 184Z"/>
  <path fill="#0b9285" d="M529 0H1200V311Q992 36 529 0"/>
  <path fill="#053c42" d="M802 0H1200V253Q998 27 802 0"/>
  ${repeat(18, (i) => `<path d="M${644 + i * 23} -14 C1318 ${127 + i * 13} 728 ${655 + i * 10} 1251 ${669 + i * 13}" stroke="#d4ffeb" stroke-width="1.55" fill="none" opacity=".53"/>`)}
  `,
  {
    key: 'logo',
    name: 'Organization logo',
    x: 83,
    y: 68,
    width: 94,
    height: 94,
    svg: `<g transform="translate(130 115)">
    ${repeat(6, (i) => `<path d="M0 0 0 -44 21 -31Z" fill="${i % 2 ? '#064049' : '#15b59e'}" transform="rotate(${i * 60})"/>`)}
  </g>`,
  },
  `
  <path d="M93 369h100" stroke="#12ae9e" stroke-width="9"/>
  <path stroke="#3d7274" stroke-width="2" d="M94 711h220M416 711h220"/>
  `,
  {
    key: 'seal',
    name: 'Award seal',
    x: 833,
    y: 501,
    width: 232,
    height: 232,
    svg: `<g transform="translate(949 617)" fill="#08383d" stroke="#f0cf8b" stroke-width="4">
    <circle r="111"/><circle r="99" stroke-dasharray="2 5"/><circle r="91" stroke-width="1"/>
    <g stroke="none" transform="scale(1.25)">${laurel}</g>
  </g>`,
  },
)

function bloom(x: number, y: number, r: number, color: string) {
  return `<g transform="translate(${x} ${y}) scale(${r})">
    ${repeat(5, (i) => `<ellipse cy="-13" rx="11" ry="13" transform="rotate(${i * 72})" fill="${color}"/>`)}
    <circle r="8" fill="#ffb437"/>
  </g>`
}
function buddy(x: number, bunny: boolean) {
  const fur = bunny ? '#fffaf1' : '#efb673'
  return `<g transform="translate(${x} 704) rotate(${bunny ? 9 : -9})" stroke="#77442f" stroke-width="7" fill="${fur}" stroke-linejoin="round">
   ${[-1, 1]
     .map(
       (d) => `<g transform="scale(${d} 1)">
      ${bunny ? '<ellipse cx="50" cy="-125" rx="28" ry="79" transform="rotate(9 50 -125)"/><ellipse cx="50" cy="-132" rx="12" ry="53" transform="rotate(9 50 -125)" fill="#ffb7b7" stroke="none"/>' : '<circle cx="69" cy="-88" r="36"/><circle cx="69" cy="-88" r="20" fill="#ffccaa" stroke="none"/>'}
    </g>`,
     )
     .join('')}
    <ellipse cy="83" rx="80" ry="85"/>
    <rect x="-104" y="-99" width="208" height="164" rx="81"/>
    <g stroke="none" fill="#553627"><ellipse cx="-42" cy="-24" rx="7" ry="10"/><ellipse cx="42" cy="-24" rx="7" ry="10"/>
      <ellipse cy="0" rx="31" ry="22" fill="#fff4e9"/><ellipse cy="-11" rx="9" ry="6"/>
      <ellipse cx="-63" cy="-1" rx="17" ry="10" fill="#ff9e96"/><ellipse cx="63" cy="-1" rx="17" ry="10" fill="#ff9e96"/>
    </g>
    <path d="M-16 0q6 14 16 -8q10 22 16 8" fill="none" stroke-width="5" stroke-linecap="round"/>
    <path d="M0 124C-128 52 -42 5 0 53C42 5 128 52 0 124Z" fill="#ff8a9a"/>
    <circle cx="-66" cy="82" r="24"/><circle cx="66" cy="82" r="24"/>
  </g>`
}
export const sunshine = layers(
  `
 <rect x="22" y="22" width="1156" height="804" rx="54" fill="#fffbee" stroke="#ff9c96" stroke-width="5" stroke-dasharray="16 12"/>
 `,
  {
    key: 'logo',
    name: 'Rainbow logo',
    x: 365,
    y: 36,
    width: 470,
    height: 181,
    svg: `${['#ff8c91', '#ffbb6a', '#ffe389', '#80d5be', '#91bcec', '#c9a8e8'].map((c, i) => `<path d="M${459 + i * 19} 189a${141 - i * 19} ${141 - i * 19} 0 0 1 ${282 - i * 38} 0" fill="none" stroke="${c}" stroke-width="20"/>`).join('')}
 ${[462, 738]
   .map(
     (
       x,
     ) => `<g transform="translate(${x} 181)"><path d="M-47 27Q-106 22 -77 -17Q-65 -30 -47 -24C-38 -77 37 -79 47 -21Q92 -27 86 6Q84 26 52 27Z" fill="white" stroke="#acdae5" stroke-width="5"/>
 <path d="M-21 -9v5m42 -5v5M-7 -4q7 10 14 0" fill="none" stroke="#654532" stroke-linecap="round" stroke-width="6"/>
 <path d="M-36 3h8m56 0h8" stroke="#ffaba4" stroke-width="9" stroke-linecap="round"/></g>`,
   )
   .join('')}`,
  },
  `
 ${bloom(139, 125, 1.6, '#ffa3b2')}${bloom(1028, 357, 1.22, '#94dece')}${bloom(164, 442, 0.86, '#bea6fa')}${bloom(883, 149, 0.8, '#ffb093')}
 ${[
   [273, 176, 1.4],
   [1070, 115, 1.54],
   [323, 88, 0.72],
   [992, 449, 0.9],
   [86, 311, 1],
   [257, 560, 0.7],
   [820, 93, 0.6],
   [1104, 476, 0.65],
   [171, 232, 0.62],
   [968, 202, 0.72],
 ]
   .map(
     ([x, y, r], i) =>
       `<g transform="translate(${x} ${y}) scale(${r}) rotate(${i % 2 ? 15 : -15})" fill="${i % 3 === 2 ? '#97cef4' : '#ffcf45'}" stroke="${i % 3 === 2 ? '#97cef4' : '#ffcf45'}" stroke-linejoin="round" stroke-width="7">${star}</g>`,
   )
   .join('')}
 ${repeat(19, (i) => `<circle cx="${67 + i * 59}" cy="${i > 3 && i < 15 ? 803 : 68 + ((i * 87) % 424)}" r="8" fill="${['#f99dac', '#ffca66', '#8dddc6'][i % 3]}"/>`)}
 <path fill="#b6e6cf" d="M0 700Q188 666 334 827Q852 865 1200 693V848H0"/>
 `,
  { key: 'bear', name: 'Bear', x: 20, y: 526, width: 270, height: 322, svg: `${buddy(157, false)}` },
  ``,
  { key: 'bunny', name: 'Bunny', x: 910, y: 477, width: 270, height: 371, svg: `${buddy(1042, true)}` },
  `
 ${bloom(41, 807, 1.25, '#fff')}${bloom(1158, 791, 1.42, '#ffe28f')}
 <path d="M294 514H906" stroke="#f5b484" stroke-width="4" stroke-dasharray="10 9"/>
 <path d="M322 721h205M673 721h205" stroke="#885342" stroke-width="2"/>`,
)

function sprig(x: number, y: number, angle: number, color: string) {
  return `<g transform="translate(${x} ${y}) rotate(${angle})" fill="${color}">
     <path d="M0 0Q-49 -109 0 -279Q-41 -110 0 0"/>
     ${repeat(7, (i) => `<path transform="translate(${-22 + Math.abs(3 - i) * 4} ${-i * 33}) scale(${i % 2 ? -1 : 1} 1)" d="M0 0Q-48 -14 -60 -87Q-3 -69 0 0" opacity="${0.66 + (i % 4) * 0.1}"/>`)}
  </g>`
}
function rose(x: number, y: number, r: number, color: string) {
  return `<g transform="translate(${x} ${y}) scale(${r})">
    ${repeat(15, (i) => `<ellipse transform="rotate(${i * 137})" cy="${-50 + i * 2}" rx="${41 - i}" ry="${52 - i * 2}" fill="${color}" opacity=".8" stroke="#fff4ed" stroke-width="3"/>`)}
    ${repeat(16, (i) => `<circle cy="${-10 - (i % 3) * 4}" r="4" transform="rotate(${i * 22.5})" fill="#934b29"/>`)}
    <circle r="10" fill="#ffbf60"/>
  </g>`
}
const bouquet = `
  ${sprig(87, 96, 105, '#628b6e')}${sprig(194, 41, 83, '#98ae8b')}${sprig(57, 122, 187, '#628b6e')}${sprig(101, 57, 149, '#96b598')}
  ${sprig(62, 274, 185, '#afbc95')}
  ${rose(55, 193, 0.83, '#ed9885')}${rose(234, 65, 0.77, '#f8b29b')}${rose(90, 65, 1.16, '#e97679')}${rose(154, 160, 0.5, '#ffd196')}`
export const garden = layers(
  frame(50, '#b77948', 3) + frame(62, '#e3b88c', 2),
  { key: 'bouquet', name: 'Upper bouquet', x: 0, y: 0, width: 530, height: 580, svg: bouquet },
  `
  `,
  {
    key: 'flowers',
    name: 'Lower bouquet',
    x: 750,
    y: 364,
    width: 450,
    height: 484,
    svg: `<g transform="translate(1200 848) rotate(180) scale(.83)">${bouquet}</g>`,
  },
  `
  ${sprig(61, 785, 44, '#84a58c')}${sprig(1139, 62, 224, '#84a58c')}
  ${rose(85, 760, 0.62, '#f7b5ac')}${rose(1115, 88, 0.62, '#f7b5ac')}
  <path d="M350 512H850M317 695H531M669 695H883" stroke="#b57751" stroke-width="2"/>`,
)

export const deco = layers(
  gold +
    frame(29, 'url(#gold)', 4) +
    frame(47, 'url(#gold)', 2) +
    corners(`
  <g stroke="url(#gold)" fill="none" stroke-width="2.4">
    ${repeat(16, (i) => `<path d="M${i * 17 + 20} 0L${i * 9 + 61} ${i * 9 + 61}L0 ${i * 17 + 20}"/>`)}
    ${repeat(7, (i) => `<path d="M${254 + i * 22} 0L${100 + i * 10} ${100 + i * 10}L0 ${254 + i * 22}"/>`)}
  </g>`) +
    `
  `,
  {
    key: 'logo',
    name: 'Organization logo',
    x: 520,
    y: 90,
    width: 160,
    height: 108,
    svg: `<g transform="translate(600 144)">${laurel}</g>`,
  },
  `
  <path d="M327 512H873M267 695H491M709 695H933" stroke="#ecc38a" stroke-width="2"/>
  `,
  { key: 'seal', name: 'Award seal', x: 534, y: 615, width: 132, height: 170, svg: `${seal(600, 678, 0.8)}` },
)
export const pop = layers(
  `
 <path fill="#ff6246" d="M0 0H406Q406 205 195 205Q0 205 0 400Z"/>
 <circle cx="25" cy="27" r="152" fill="#ffbcdc"/>
 <path fill="#324dff" d="M1200 0H760Q760 127 965 127Q1200 127 1200 460Z"/>
 <path fill="#ffbf2b" d="M930 0a270 270 0 0 0 270 270V0"/>
 <path fill="#ffbcdc" d="M1200 848V447Q1003 447 1003 628Q1003 848 839 848"/>
 <path fill="#ff6246" d="M1200 848V632Q984 632 984 848"/>
 <circle cx="0" cy="848" r="248" fill="#324dff"/><circle cx="0" cy="848" r="137" fill="#ffbf2b"/>
 `,
  {
    key: 'logo',
    name: 'Flower logo',
    x: 514,
    y: 46,
    width: 172,
    height: 172,
    svg: `${repeat(12, (i) => `<ellipse cx="600" cy="97" rx="14" ry="48" fill="#ff6246" transform="rotate(${i * 30} 600 132)"/>`)}
 <circle cx="600" cy="132" r="29" fill="#ffbf2b"/>`,
  },
  `
 <path d="M328 510H872M267 695H491M709 695H933" stroke="#2a3b94" stroke-width="3"/>`,
)
export const orbit = layers(
  `
  <circle cx="1128" cy="105" r="375" fill="#ceafff"/>
  <circle cx="1090" cy="155" r="279" fill="#6748ee"/>
  <circle cx="1050" cy="232" r="181" fill="#f6bfff"/>
  ${repeat(18, (i) => `<ellipse cx="1117" cy="304" rx="${256 + i * 12}" ry="${90 + i * 9}" transform="rotate(-48 1117 304)" fill="none" stroke="#241355" stroke-width="2"/>`)}
  `,
  {
    key: 'logo',
    name: 'Organization logo',
    x: 91,
    y: 68,
    width: 84,
    height: 84,
    svg: `<g transform="translate(133 110)">${repeat(8, (i) => `<rect transform="rotate(${i * 45})" width="11" height="38" fill="#6545df"/>`)}</g>`,
  },
  `
  <path d="M95 370h126M94 711h220M416 711h220" stroke="#5341c9" stroke-width="4"/>`,
)
export const minimal = layers(
  `
 <path d="M94 59h1012M94 785h1012" stroke="#122638" stroke-width="4"/>
 <path d="M94 369h126M94 711h220M416 711h220" stroke="#c0462a" stroke-width="4"/>
 `,
  {
    key: 'logo',
    name: 'Organization logo',
    x: 90,
    y: 77,
    width: 72,
    height: 72,
    svg: `<path d="M94 142v-57l31 32 32-32v57Z" fill="#c0462a"/>`,
  },
  `
 `,
  {
    key: 'motif',
    name: 'Line motif',
    x: 690,
    y: 199,
    width: 510,
    height: 536,
    svg: `${repeat(24, (i) => `<ellipse cx="958" cy="467" ry="260" rx="89" fill="none" stroke="#c0462a" stroke-width="2" transform="rotate(${i * 6} 958 467)"/>`)}`,
  },
)
export const space = layers(
  `
  <rect x="32" y="32" width="1136" height="784" rx="55" fill="none" stroke="#8381eb" stroke-width="4" stroke-dasharray="10 12"/>
  ${repeat(46, (i) => `<g transform="translate(${((i * 173) % 1170) + 15} ${i % 2 ? 52 + ((i * 74) % 138) : 753 + ((i * 74) % 60)}) scale(${0.18 + (i % 5) * 0.11})" fill="${['#fee78b', '#ffcbeb', '#8bbfff'][i % 3]}">${star}</g>`)}
  `,
  {
    key: 'planet',
    name: 'Ringed planet',
    x: 0,
    y: 581,
    width: 315,
    height: 231,
    svg: `<circle cx="156" cy="696" r="102" fill="#a3b6ff"/>
  <ellipse cx="156" cy="696" rx="152" ry="34" transform="rotate(-27 156 696)" stroke="#ffd38b" stroke-width="18" fill="none"/>`,
  },
  `
  `,
  {
    key: 'moon',
    name: 'Pink planet',
    x: 930,
    y: 42,
    width: 222,
    height: 222,
    svg: `<circle cx="1041" cy="153" r="106" fill="#ffaacb"/>
  <path d="M968 95q70 92 157 66M951 133q70 92 156 66" fill="none" stroke="#ff7da4" stroke-width="14" stroke-linecap="round"/>`,
  },
  `
  `,
  {
    key: 'logo',
    name: 'Star logo',
    x: 510,
    y: 45,
    width: 180,
    height: 178,
    svg: `<g transform="translate(600 134) scale(3)" stroke="#ffd84a" stroke-linejoin="round" stroke-width="7" fill="#ffd84a">${star}</g>
  <path d="M574 132v10m52 -10v10m-38 1q12 16 24 0" stroke="#442760" stroke-width="9" stroke-linecap="round" fill="none"/>`,
  },
  `
  <path d="M350 512H850M317 695H531M669 695H883" stroke="#9585dd" stroke-width="3"/>`,
)
