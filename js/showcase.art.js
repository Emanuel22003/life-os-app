// LIFE/OS — "What's inside": the twelve pictures of the feature cards (js/showcase.js), as plain
// SVG on a 240 × 140 board. Each is drawn as it looks at rest (the end of its little story): with
// motion reduced that is what a card shows. What moves, and when, is in js/showcase.logic.js; the
// classes it points at are the short ones here (h-… Home, k-… Tasks, g-… Training, m-… Finance …).
// Colors and type come from the template in use (css/showcase.css: f-… fills, s-… lines, t-… text).
// Parts that only show on the way (a flying coin, a number that is replaced) have opacity 0.
// No DOM, only strings: the test reads them (tools/tests/showcase.test.js).

const board = (inner) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 240 140" aria-hidden="true" focusable="false"><g class="sc-loop">${inner}</g></svg>`;
const range = (n) => Array.from({ length: n }, (_, i) => i);
/** A tick in a box or circle whose middle is (cx, cy). */
const tick = (cls, cx, cy, hidden = false) => `<path class="s-inv dr ${cls}" pathLength="100" d="M${cx - 4.5} ${cy}l3.2 3.6 6.4-7.4"${hidden ? ' opacity="0"' : ''}/>`;
const hide = (yes) => (yes ? ' opacity="0"' : '');

/* ---- Home: the time, to-dos, the week's bars and a ring ---- */
const HOME_BARS = [14, 22, 12, 28, 20, 32, 26];
const home = board(`
  <g class="h-t1"><rect class="f-card" x="16" y="12" width="100" height="54" rx="8"/><text class="t t-dim" x="28" y="32">Tue 3 Dec</text><text class="t t-big" x="28" y="56">09:41</text></g>
  <g class="h-t2"><rect class="f-card" x="124" y="12" width="100" height="54" rx="8"/>
    ${[58, 44, 52].map((w, i) => `<rect class="s-dim" style="--w:1.5" x="136" y="${22 + i * 13}" width="9" height="9" rx="2.5"/><rect class="f-dim" x="152" y="${24 + i * 13}" width="${w}" height="5" rx="2.5"/>`).join('')}
    <rect class="f-acc h-done" x="136" y="22" width="9" height="9" rx="2.5"/></g>
  <g class="h-t3"><rect class="f-card" x="16" y="74" width="100" height="54" rx="8"/>
    ${HOME_BARS.map((hgt, i) => `<rect class="f-acc pb h-b${i}" x="${28 + i * 12}" y="${118 - hgt}" width="7" height="${hgt}" rx="2"/>`).join('')}</g>
  <g class="h-t4"><rect class="f-card" x="124" y="74" width="100" height="54" rx="8"/>
    <circle class="s-dim" style="--w:4" cx="150" cy="101" r="15"/>
    <circle class="s-acc dr h-ring" style="--w:4" pathLength="100" stroke-dashoffset="20" cx="150" cy="101" r="15" transform="rotate(-90 150 101)"/>
    <text class="t t-b" x="174" y="99">4 of 5</text><text class="t t-dim" x="174" y="112">habits</text></g>
`);

/* ---- Tasks: three to-dos, two ticked at rest ---- */
const tasks = board(`
  ${[120, 86, 104]
    .map((w, i) => {
      const y = 16 + i * 32;
      const open = i === 2;
      return `<rect class="s-dim" style="--w:1.5" x="34" y="${y}" width="20" height="20" rx="6"/><rect class="f-acc pv k-f${i}" x="34" y="${y}" width="20" height="20" rx="6"${hide(open)}/>${tick(`k-c${i}`, 44, y + 10, open)}<rect class="f-ink k-l${i}" x="66" y="${y + 6}" width="${w}" height="8" rx="4"${open ? '' : ' opacity="0.35"'}/>`;
    })
    .join('')}
  ${['3 to do', '2 to do', '1 to do', 'All done'].map((s, i) => `<text class="t t-b k-n${i}" x="120" y="128" text-anchor="middle"${hide(i !== 2)}>${s}</text>`).join('')}
`);

/* ---- Notes: three notes under three sections ---- */
const NOTE_LINES = [
  [44, 36, 44, 28],
  [44, 40, 24],
  [40, 44, 36, 44],
];
const notes = board(
  ['Ideas', 'School', 'Trips']
    .map((name, c) => {
      const x = 18 + c * 71;
      return `<g class="n-c${c}"><text class="t t-dim" x="${x + 2}" y="18">${name}</text><rect class="f-card" x="${x}" y="26" width="62" height="96" rx="7"/><rect class="f-ink" x="${x + 9}" y="38" width="30" height="6" rx="3"/>${NOTE_LINES[c].map((w, j) => `<rect class="f-dim pl n-l${c}${j}" x="${x + 9}" y="${54 + j * 12}" width="${w}" height="5" rx="2.5"/>`).join('')}</g>`;
    })
    .join(''),
);

/* ---- Habits: a week of days, five ticked at rest, and the streak ---- */
const habits = board(`
  ${['M', 'T', 'W', 'T', 'F', 'S', 'S']
    .map((d, i) => {
      const cx = 30 + i * 30;
      const open = i > 4;
      return `<text class="t t-dim" x="${cx}" y="30" text-anchor="middle">${d}</text><circle class="s-dim" style="--w:1.5" cx="${cx}" cy="54" r="11"/><circle class="f-acc pv b-f${i}" cx="${cx}" cy="54" r="11"${hide(open)}/>${tick(`b-c${i}`, cx, 54, open)}`;
    })
    .join('')}
  ${range(8).map((n) => `<text class="t t-big b-n${n}" x="120" y="106" text-anchor="middle"${hide(n !== 5)}>${n}</text>`).join('')}
  <text class="t t-dim" x="120" y="124" text-anchor="middle">day streak</text>
`);

/* ---- Calendar: Monday to Friday with four events ---- */
const block = (cls, x, y, hgt, fill) => `<g class="${cls}"><rect class="${fill}" x="${x}" y="${y}" width="32" height="${hgt}" rx="5"/><rect class="${fill === 'f-acc' ? 'f-inv' : 'f-ink'}" x="${x + 6}" y="${y + 6}" width="16" height="3" rx="1.5" opacity="0.7"/></g>`;
const calendar = board(`
  <rect class="f-card" x="14" y="10" width="212" height="122" rx="8"/>
  ${['M', 'T', 'W', 'T', 'F'].map((d, i) => `<text class="t t-dim" x="${40 + i * 40}" y="27" text-anchor="middle">${d}</text>`).join('')}
  <path class="s-dim" style="--w:1" d="M20 34H220M20 58H220M20 82H220M20 106H220M60 34V126M100 34V126M140 34V126M180 34V126" opacity="0.6"/>
  ${block('c-a', 24, 40, 30, 'f-acc')}${block('c-b', 64, 62, 38, 'f-dim')}${block('c-c', 144, 42, 22, 'f-dim')}${block('c-d', 184, 88, 30, 'f-acc')}
`);

/* ---- Pomodoro: the ring, the minutes left, Focus or Break, the rounds ---- */
const pomodoro = board(`
  <circle class="s-dim" style="--w:6" cx="120" cy="56" r="38"/>
  <circle class="s-acc dr p-ring" style="--w:6" pathLength="100" stroke-dashoffset="60" cx="120" cy="56" r="38" transform="rotate(-90 120 56)"/>
  ${['25:00', '15:00', '05:00', '00:00'].map((s, i) => `<text class="t t-big p-n${i}" x="120" y="63" text-anchor="middle"${hide(i !== 1)}>${s}</text>`).join('')}
  ${['Focus', 'Break'].map((s, i) => `<text class="t t-b p-l${i}" x="120" y="116" text-anchor="middle"${hide(i !== 0)}>${s}</text>`).join('')}
  ${range(4).map((i) => `<circle class="${i === 0 ? 'f-acc' : 's-dim'}" style="--w:1.2" cx="${105 + i * 10}" cy="129" r="3"/>`).join('')}
  <circle class="f-acc pv p-d1" cx="115" cy="129" r="3" opacity="0"/>
`);

/* ---- Training: a barbell, the reps, the weight ---- */
const training = board(`
  <path class="s-dim" d="M18 116H122"/>
  <g class="g-bar"><rect class="f-ink" x="20" y="84" width="100" height="4" rx="2"/>
    <rect class="f-acc" x="29" y="66" width="8" height="40" rx="3"/><rect class="f-acc" x="40" y="72" width="6" height="28" rx="2.5"/>
    <rect class="f-acc" x="103" y="66" width="8" height="40" rx="3"/><rect class="f-acc" x="94" y="72" width="6" height="28" rx="2.5"/></g>
  ${['Set 1', 'Set 2'].map((s, i) => `<text class="t t-dim g-s${i}" x="140" y="30"${hide(i !== 1)}>${s}</text>`).join('')}
  ${range(8).map((i) => `<text class="t t-big g-r${i + 1}" x="140" y="62"${hide(i !== 7)}>${i + 1}</text>`).join('')}
  <text class="t t-dim" x="160" y="62">reps</text>
  ${['40 kg', '42.5 kg'].map((s, i) => `<text class="t t-mid g-w${i}" x="140" y="94"${hide(i !== 1)}>${s}</text>`).join('')}
  <g class="pv g-up"><rect class="f-acc" x="140" y="104" width="36" height="17" rx="8.5"/><text class="t t-sm t-inv" x="158" y="116" text-anchor="middle">+2.5</text></g>
`);

/* ---- Finance: a wallet, two subscriptions, the month's total ---- */
const sub = (i, name, price) => {
  const y = 20 + i * 42;
  return `<rect class="f-card" x="100" y="${y}" width="126" height="34" rx="8"/><text class="t t-b" x="112" y="${y + 21}">${name}</text><text class="t t-dim" x="196" y="${y + 21}" text-anchor="end">${price}</text><circle class="s-dim" style="--w:1.5" cx="211" cy="${y + 17}" r="8"/><circle class="f-acc pv m-f${i}" cx="211" cy="${y + 17}" r="8"/>${tick(`m-c${i}`, 211, y + 17)}`;
};
const finance = board(`
  <rect class="f-card" x="20" y="48" width="54" height="42" rx="8"/><path class="s-dim" style="--w:1.5" d="M20 60H74"/><rect class="f-card" x="56" y="66" width="22" height="14" rx="6"/><circle class="f-ink" cx="64" cy="73" r="2.5"/>
  <text class="t t-dim" x="47" y="108" text-anchor="middle">You</text>
  ${sub(0, 'Music', 'kr 129')}${sub(1, 'Films', 'kr 149')}
  <path class="s-dim" style="--w:1" d="M100 106H226"/>
  <text class="t t-dim" x="100" y="126">This month</text>
  ${['kr 0', 'kr 129', 'kr 278'].map((s, i) => `<text class="t t-mid m-n${i}" x="226" y="126" text-anchor="end"${hide(i !== 2)}>${s}</text>`).join('')}
  ${range(2).map((i) => `<g class="m-coin${i}" opacity="0"><circle class="f-acc" cx="47" cy="58" r="8"/><circle class="s-inv" style="--w:1.2" cx="47" cy="58" r="4.5"/></g>`).join('')}
`);

/* ---- Recovery: a plant, the days, the week ---- */
const recovery = board(`
  <path class="s-dim" d="M26 116H104"/>
  <path class="s-acc dr r-stem" style="--w:3" pathLength="100" d="M65 116C65 98 62 84 65 60"/>
  <path class="f-acc po-br r-l0" d="M64 96C52 96 44 88 42 78 54 78 62 84 64 96Z"/>
  <path class="f-acc po-bl r-l1" d="M65 82C77 82 85 74 87 64 75 64 67 70 65 82Z"/>
  <path class="f-acc pb r-l2" d="M65 60C59 54 59 46 65 40 71 46 71 54 65 60Z"/>
  <text class="t t-b" x="128" y="40">Smoke-free</text>
  ${['12', '13', '14'].map((s, i) => `<text class="t t-big r-n${i}" x="128" y="74"${hide(i !== 2)}>${s}</text>`).join('')}
  <text class="t t-dim" x="160" y="74">days</text>
  ${range(7).map((i) => `<rect class="s-dim" style="--w:1.2" x="${128 + i * 13}" y="90" width="9" height="9" rx="2.5"/><rect class="f-acc pv r-d${i}" x="${128 + i * 13}" y="90" width="9" height="9" rx="2.5"/>`).join('')}
`);

/* ---- Health: the weight over seven weigh-ins ---- */
const POINTS = [
  [24, 68],
  [56, 76],
  [88, 72],
  [120, 88],
  [152, 92],
  [184, 104],
  [216, 110],
];
const health = board(`
  <text class="t t-dim" x="24" y="24">Weight</text>
  ${['72.4 kg', '71.8 kg', '71.1 kg'].map((s, i) => `<text class="t t-big e-n${i}" x="24" y="48"${hide(i !== 2)}>${s}</text>`).join('')}
  <g class="pv e-pill"><rect class="f-acc" x="170" y="12" width="48" height="18" rx="9"/><text class="t t-sm t-inv" x="194" y="24.5" text-anchor="middle">−1.3 kg</text></g>
  <path class="s-dim" style="--w:1.2" stroke-dasharray="3 4" d="M24 124H216"/>
  <text class="t t-sm t-dim" x="216" y="136" text-anchor="end">Goal 70 kg</text>
  <path class="s-acc dr e-line" style="--w:2.5" pathLength="100" d="M${POINTS.map((p) => p.join(' ')).join('L')}"/>
  ${POINTS.map(([x, y], i) => `<circle class="f-acc pv e-p${i}" cx="${x}" cy="${y}" r="${i === POINTS.length - 1 ? 5 : 3.5}"/>`).join('')}
`);

/* ---- Diary: today's page and a pencil ---- */
const diary = board(`
  <rect class="f-card" x="52" y="10" width="136" height="120" rx="8"/><path class="s-dim" style="--w:1" d="M66 10V130"/>
  <path class="f-acc" d="M166 10v22l-7-6-7 6V10Z"/>
  <text class="t t-b" x="78" y="34">Tue 3 Dec</text><path class="s-dim" style="--w:1" d="M78 42H176"/>
  ${[96, 84, 92, 52].map((w, i) => `<rect class="f-dim pl d-l${i}" x="78" y="${54 + i * 14}" width="${w}" height="5" rx="2.5"/>`).join('')}
  <text class="t t-sm t-dim d-ok" x="176" y="121" text-anchor="end">Saved</text>
  <g class="d-pen" transform="translate(130 98)"><path class="f-ink" d="M0 0l2.5-8.5 6 6Z"/><path class="f-acc" d="M3.5-9.5L18-24l6 6L9.5-3.5Z"/></g>
`);

/* ---- Calories: the day's ring and three foods ---- */
const food = (i, name, kcal) => {
  const y = 30 + i * 30;
  return `<g class="c-r${i}"><circle class="f-acc" cx="124" cy="${y}" r="4"/><text class="t t-b" x="134" y="${y + 4}">${name}</text><text class="t t-dim" x="226" y="${y + 4}" text-anchor="end">${kcal}</text>${i < 2 ? `<path class="s-dim" style="--w:1" d="M120 ${y + 15}H226"/>` : ''}</g>`;
};
const calories = board(`
  <circle class="s-dim" style="--w:8" cx="62" cy="62" r="36"/>
  <circle class="s-acc dr c-ring" style="--w:8" pathLength="100" stroke-dashoffset="38" cx="62" cy="62" r="36" transform="rotate(-90 62 62)"/>
  ${['0', '420', '980', '1240'].map((s, i) => `<text class="t t-mid c-n${i}" x="62" y="62" text-anchor="middle"${hide(i !== 3)}>${s}</text>`).join('')}
  <text class="t t-sm t-dim" x="62" y="76" text-anchor="middle">of 2000</text>
  <text class="t t-dim" x="62" y="126" text-anchor="middle">kcal today</text>
  ${food(0, 'Oats', '420')}${food(1, 'Rice bowl', '560')}${food(2, 'Apple', '260')}
`);

/** The picture of each page's card (SVG markup, written here, never a person's words). */
export const ART = Object.freeze({ home, tasks, notes, habits, calendar, pomodoro, training, finance, recovery, health, diary, calories });
