// LIFE/OS — "What's inside": the pure parts of the feature cards (js/showcase.js). One card a
// page: a short line in everyday words, what its picture shows (for a screen reader) and the
// picture's moves: what moves when, in seconds, in a loop. The pictures themselves are
// js/showcase.art.js (plain SVG, drawn as they look at rest: with motion reduced nothing moves and
// the card shows that picture). No DOM: tested in tools/tests/showcase.test.js.
//
// A move is { sel, prop, keys }: `sel` picks parts of the card's SVG, `prop` is 'opacity',
// 'transform' or 'strokeDashoffset', and `keys` is [[second, value, easing?], …] in time order
// (two keys at the same second are a jump). showcase.js turns each into one animation that runs
// for the scene's `loop` seconds and starts over (keyframes() below gives its frames).

const EASE = 'cubic-bezier(0.3, 0, 0.2, 1)';
const BOUNCE = 'cubic-bezier(0.3, 1.6, 0.5, 1)';
const r2 = (n) => Math.round(n * 100) / 100;

/** The helpers a scene is written with, for a loop of `loop` seconds. */
function tools(loop) {
  /** Showing only inside the windows [[from, to], …] (seconds), as a jump: a number that changes. */
  const slot = (sel, windows) => {
    const keys = [[0, windows.some(([a]) => a <= 0) ? 1 : 0]];
    for (const [a, b] of windows) {
      if (a > 0) keys.push([a, 0], [a, 1]);
      if (b < loop) keys.push([b, 1], [b, 0]);
    }
    return { sel, prop: 'opacity', keys };
  };
  /** From `at` on (to the end of the loop). */
  const on = (sel, at) => slot(sel, [[at, loop]]);
  /** Fades in at `at`. */
  const fade = (sel, at, dur = 0.3) => ({ sel, prop: 'opacity', keys: [[0, 0], [at, 0], [r2(at + dur), 1]] });
  /** Pops in at `at`: from small, a little past its size, then its size. */
  const pop = (sel, at, dur = 0.4) => [
    { sel, prop: 'opacity', keys: [[0, 0], [at, 0], [r2(at + 0.12), 1]] },
    { sel, prop: 'transform', keys: [[0, 'scale(0.3)'], [at, 'scale(0.3)', BOUNCE], [r2(at + dur), 'scale(1)']] },
  ];
  /** Comes up into place at `at`. */
  const rise = (sel, at, dy = 8, dur = 0.45) => [
    { sel, prop: 'opacity', keys: [[0, 0], [at, 0], [r2(at + dur * 0.6), 1]] },
    { sel, prop: 'transform', keys: [[0, `translate(0px, ${dy}px)`], [at, `translate(0px, ${dy}px)`], [r2(at + dur), 'translate(0px, 0px)']] },
  ];
  /** Grows from nothing along `axis` ('X' from its left, 'Y' from its foot; the part's class says which end). */
  const grow = (sel, at, dur = 0.5, axis = 'X', easing = EASE) => ({ sel, prop: 'transform', keys: [[0, `scale${axis}(0)`], [at, `scale${axis}(0)`, easing], [r2(at + dur), `scale${axis}(1)`]] });
  /**
   * A line that draws itself (the part has pathLength 100): its dash offset goes `from` → `to`.
   * One that starts undrawn is hidden until then (a round line end would show as a dot).
   */
  const dash = (sel, at, dur, from = 100, to = 0, easing = 'linear') => {
    const moves = [{ sel, prop: 'strokeDashoffset', keys: [[0, from], [at, from, easing], [r2(at + dur), to]] }];
    if (from >= 100) moves.push(on(sel, at));
    return moves;
  };
  return { slot, on, fade, pop, rise, grow, dash };
}

/** A scene: its loop (seconds) and its moves (the helpers' answers, flattened). */
function scene(loop, build) {
  return Object.freeze({ loop, moves: Object.freeze(build(tools(loop)).flat(Infinity)) });
}

/* ---- The twelve scenes ---- */

// Training: two sets of eight reps, the second one heavier. Each rep the bar goes up and down.
const TR = { set1: 0.5, set2: 6.9, rep: 0.7, reps: 8, heavier: 6.4, loop: 13 };

const SCENES = Object.freeze({
  // Home: four tiles come in, the week's bars grow, the ring fills, a to-do is ticked
  home: scene(7, ({ rise, grow, dash, on }) => [
    rise('.h-t1', 0.3),
    rise('.h-t2', 0.7),
    rise('.h-t3', 1.1),
    rise('.h-t4', 1.5),
    ...[0, 1, 2, 3, 4, 5, 6].map((i) => grow(`.h-b${i}`, r2(1.6 + i * 0.12), 0.5, 'Y')),
    dash('.h-ring', 2.2, 1, 100, 20, EASE),
    on('.h-done', 3.6),
  ]),

  // Tasks: three to-dos ticked off one after the other, the count going down
  tasks: scene(7, ({ pop, dash, slot }) => {
    const at = [0.9, 2.2, 3.5];
    return [
      ...at.map((t, i) => [
        pop(`.k-f${i}`, t),
        dash(`.k-c${i}`, r2(t + 0.1), 0.3),
        { sel: `.k-l${i}`, prop: 'opacity', keys: [[0, 1], [t, 1], [r2(t + 0.3), 0.35]] },
      ]),
      slot('.k-n0', [[0, at[0]]]),
      slot('.k-n1', [[at[0], at[1]]]),
      slot('.k-n2', [[at[1], at[2]]]),
      slot('.k-n3', [[at[2], 7]]),
    ];
  }),

  // Notes: three notes in three sections, their lines written one by one
  notes: scene(7, ({ rise, grow }) => {
    const lines = [4, 3, 4];
    return lines.map((n, c) => {
      const t = r2(0.3 + c * 0.6);
      return [rise(`.n-c${c}`, t), ...Array.from({ length: n }, (_, j) => grow(`.n-l${c}${j}`, r2(t + 0.5 + j * 0.25), 0.35))];
    });
  }),

  // Habits: the week's seven days ticked, the streak counting up
  habits: scene(7, ({ pop, dash, slot }) => {
    const at = [0, 1, 2, 3, 4, 5, 6].map((i) => r2(0.6 + i * 0.55));
    return [
      ...at.map((t, i) => [pop(`.b-f${i}`, t), dash(`.b-c${i}`, r2(t + 0.1), 0.25)]),
      slot('.b-n0', [[0, at[0]]]),
      ...at.map((t, i) => slot(`.b-n${i + 1}`, [[t, at[i + 1] ?? 7]])),
    ];
  }),

  // Calendar: a week fills with events, then one is moved a day earlier
  calendar: scene(7.5, ({ rise, fade }) => [
    rise('.c-a', 0.4),
    rise('.c-c', 0.9),
    rise('.c-d', 1.4),
    fade('.c-b', 1.9),
    { sel: '.c-b', prop: 'transform', keys: [[0, 'translate(40px, 0px)'], [3.4, 'translate(40px, 0px)'], [3.8, 'translate(20px, -5px)'], [4.2, 'translate(0px, 0px)']] },
  ]),

  // Pomodoro: the ring runs down a 25-minute round, then the break
  pomodoro: scene(8, ({ dash, slot, pop }) => [
    dash('.p-ring', 0.4, 4.8),
    slot('.p-n0', [[0, 2]]),
    slot('.p-n1', [[2, 3.6]]),
    slot('.p-n2', [[3.6, 5.2]]),
    slot('.p-n3', [[5.2, 8]]),
    slot('.p-l0', [[0, 5.2]]),
    slot('.p-l1', [[5.2, 8]]),
    pop('.p-d1', 5.2),
  ]),

  // Training: the bar goes up and down, the reps count up, the next set is heavier
  training: scene(TR.loop, ({ slot, pop }) => {
    const starts = [TR.set1, TR.set2];
    const rep = (n) => starts.map((s) => [r2(s + (n - 1) * TR.rep), r2(s + n * TR.rep)]);
    const bar = [[0, 'translate(0px, 0px)']];
    for (const s of starts) {
      for (let n = 0; n < TR.reps; n++) {
        const t = s + n * TR.rep;
        bar.push([r2(t), 'translate(0px, 0px)'], [r2(t + 0.3), 'translate(0px, -34px)'], [r2(t + TR.rep), 'translate(0px, 0px)']);
      }
    }
    return [
      { sel: '.g-bar', prop: 'transform', keys: bar },
      // The first rep shows from the start, the last one until the next set (or the end)
      ...Array.from({ length: TR.reps }, (_, i) => {
        const n = i + 1;
        const w = rep(n);
        if (n === 1) w[0][0] = 0;
        if (n === TR.reps) {
          w[0][1] = TR.set2;
          w[1][1] = TR.loop;
        }
        return slot(`.g-r${n}`, w);
      }),
      slot('.g-s0', [[0, TR.heavier]]),
      slot('.g-s1', [[TR.heavier, TR.loop]]),
      slot('.g-w0', [[0, TR.heavier]]),
      slot('.g-w1', [[TR.heavier, TR.loop]]),
      pop('.g-up', TR.heavier),
    ];
  }),

  // Finance: a coin pays each subscription, the month's total adds up
  finance: scene(7.5, ({ pop, dash, slot }) => {
    const coin = (sel, t, dy, lift) => [
      { sel, prop: 'opacity', keys: [[0, 0], [t, 0], [r2(t + 0.1), 1], [r2(t + 0.8), 1], [r2(t + 0.95), 0]] },
      { sel, prop: 'transform', keys: [[0, 'translate(0px, 0px)'], [t, 'translate(0px, 0px)'], [r2(t + 0.45), `translate(80px, ${lift}px)`], [r2(t + 0.9), `translate(164px, ${dy}px)`]] },
    ];
    return [
      coin('.m-coin0', 0.8, -21, -40),
      pop('.m-f0', 1.7),
      dash('.m-c0', 1.8, 0.3),
      coin('.m-coin1', 2.8, 21, -22),
      pop('.m-f1', 3.7),
      dash('.m-c1', 3.8, 0.3),
      slot('.m-n0', [[0, 1.7]]),
      slot('.m-n1', [[1.7, 3.7]]),
      slot('.m-n2', [[3.7, 7.5]]),
    ];
  }),

  // Recovery: a plant grows while the days add up
  recovery: scene(7.5, ({ dash, slot, pop }) => [
    dash('.r-stem', 0.4, 1.4, 100, 0, EASE),
    ...[1.3, 1.9, 2.5].map((t, i) => ({ sel: `.r-l${i}`, prop: 'transform', keys: [[0, 'scale(0)'], [t, 'scale(0)', BOUNCE], [r2(t + 0.5), 'scale(1)']] })),
    slot('.r-n0', [[0, 2.6]]),
    slot('.r-n1', [[2.6, 4.4]]),
    slot('.r-n2', [[4.4, 7.5]]),
    pop('.r-d5', 2.6),
    pop('.r-d6', 4.4),
  ]),

  // Health: the weight's line draws itself, point by point, the number following
  health: scene(7.5, ({ dash, pop, slot }) => [
    dash('.e-line', 0.5, 3),
    ...[0, 1, 2, 3, 4, 5, 6].map((i) => pop(`.e-p${i}`, r2(0.5 + i * 0.5), 0.3)),
    slot('.e-n0', [[0, 1.7]]),
    slot('.e-n1', [[1.7, 3.3]]),
    slot('.e-n2', [[3.3, 7.5]]),
    pop('.e-pill', 3.6),
  ]),

  // Diary: a pencil writes today's page, line by line, then it is saved
  diary: scene(7.5, ({ grow, fade }) => {
    const lines = [
      [54, 96],
      [68, 84],
      [82, 92],
      [96, 52],
    ];
    const pen = [];
    lines.forEach(([y, w], i) => {
      const t = r2(0.6 + i * 0.9);
      pen.push([t, `translate(78px, ${y + 2}px)`, 'linear'], [r2(t + 0.8), `translate(${78 + w}px, ${y + 2}px)`]);
    });
    return [...lines.map((_, i) => grow(`.d-l${i}`, r2(0.6 + i * 0.9), 0.8, 'X', 'linear')), { sel: '.d-pen', prop: 'transform', keys: pen }, fade('.d-ok', 4.4)];
  }),

  // Calories: three foods logged, the day's ring filling toward the goal
  calories: scene(7.5, ({ rise, slot, on }) => [
    rise('.c-r0', 0.7),
    rise('.c-r1', 2.2),
    rise('.c-r2', 3.7),
    { sel: '.c-ring', prop: 'strokeDashoffset', keys: [[0, 100], [0.7, 100, EASE], [1.3, 79], [2.2, 79, EASE], [2.8, 51], [3.7, 51, EASE], [4.3, 38]] },
    on('.c-ring', 0.7),
    slot('.c-n0', [[0, 0.7]]),
    slot('.c-n1', [[0.7, 2.2]]),
    slot('.c-n2', [[2.2, 3.7]]),
    slot('.c-n3', [[3.7, 7.5]]),
  ]),
});

/* ---- The cards' words ---- */

/** A short line a card says under the page's name, and what its picture shows (read aloud). */
export const SHOWCASE = Object.freeze({
  home: { line: 'Your whole day on one screen.', alt: 'Four small boxes come together: the time, a to-do list, a week of bars and a ring that fills up.' },
  tasks: { line: 'Write it down, then tick it off.', alt: 'Three to-dos are ticked off one after the other, until it says All done.' },
  notes: { line: 'Keep your ideas, lists and plans.', alt: 'Three notes, sorted under Ideas, School and Trips, fill up with writing.' },
  habits: { line: 'Build a streak, one day at a time.', alt: 'The seven days of a week are ticked one by one while the streak counts up to seven.' },
  calendar: { line: 'See your week before it starts.', alt: 'A week fills with events, then one event is moved to the day before.' },
  pomodoro: { line: 'Focus for 25 minutes, then take a break.', alt: 'A round timer runs down from 25 minutes to zero, then a break starts.' },
  training: { line: 'Log your sets and watch the numbers go up.', alt: 'A barbell goes up and down while the reps count from one to eight. The next set is 2.5 kilos heavier.' },
  finance: { line: 'Know what your subscriptions cost.', alt: 'A coin flies from a wallet to each subscription and marks it paid, while the month’s total adds up.' },
  recovery: { line: 'Count the days you stay away.', alt: 'A small plant grows while a counter of smoke-free days goes from 12 to 14.' },
  health: { line: 'Follow your weight on a graph.', alt: 'A line graph of body weight draws itself, going down from 72.4 to 71.1 kilos.' },
  diary: { line: 'A page a day, just for you.', alt: 'A pencil writes four lines on today’s diary page, then it says Saved.' },
  calories: { line: 'Log what you eat against a daily goal.', alt: 'Three foods are added to a list while a ring fills toward 2000 calories.' },
});

/**
 * The cards, in the app's own page order: every page that has a line here.
 * pages: [{ id, title, icon }] -> [{ id, title, icon, line, alt }]
 */
export function showcaseCards(pages = []) {
  return pages.filter((p) => SHOWCASE[p?.id]).map((p) => ({ id: p.id, title: p.title, icon: p.icon, ...SHOWCASE[p.id] }));
}

/** A card's scene: { loop (seconds), moves }, or null. */
export function showcaseScene(id) {
  return SCENES[id] ?? null;
}

// The whole picture fades out and in where the loop starts over, so nothing is seen jumping back
const BLINK = 0.35;

/** Every move of a scene, the fade of the whole picture (.sc-loop) first. */
export function sceneMoves(id) {
  const s = SCENES[id];
  if (!s) return [];
  return [{ sel: '.sc-loop', prop: 'opacity', keys: [[0, 0], [BLINK, 1], [r2(s.loop - BLINK), 1], [s.loop, 0]] }, ...s.moves];
}

/**
 * A move's frames for an animation `loop` seconds long: [{ offset (0–1), [prop]: value, easing }].
 * It holds its first value from the start and its last to the end.
 */
export function keyframes(move, loop) {
  const keys = move.keys.map(([t, value, easing]) => ({ offset: Math.max(0, Math.min(1, t / loop)), [move.prop]: value, easing: easing ?? EASE }));
  if (!keys.length) return [];
  if (keys[0].offset > 0) keys.unshift({ ...keys[0], offset: 0 });
  if (keys[keys.length - 1].offset < 1) keys.push({ ...keys[keys.length - 1], offset: 1 });
  return keys;
}

/** What the line under the cards says: how many pages are on, and that unticked ones are only hidden. */
export function keepSummary(kept, total) {
  const off = total - kept;
  if (off <= 0) return `All ${total} pages are on.`;
  return `${kept} of ${total} pages are on. The ${off === 1 ? 'one you unticked is' : `${off} you unticked are`} hidden, not deleted.`;
}

/** "twelve" for 12 (the lead says how many tools there are); the digits for a number without a word. */
export function countWord(n) {
  return ['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve'][n] ?? String(n);
}
