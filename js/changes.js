// LIFE/OS — What changed in each version: the one list behind every "latest update" banner.
//
// It feeds three places, so they never say different things:
//   - the app: What's new (js/whatsnew.js) opens by itself after an update, also in Settings → About
//   - the project's README on GitHub: the Latest update banner at the top (tools/changes.sh)
//   - the website repo's README (the public one): the same banner (tools/deploy.sh)
//
// Every release adds ONE entry at the top: tools/deploy.sh refuses to release a version that
// isn't the first one here. Write for the person using the app, in plain words: what they can
// do now, not how it was built.
//   { version: 'v0.50', date: 'YYYY-MM-DD', title: a few words, notes: [1 to 4, a sentence or two each],
//     example: one everyday case, art: { alt, lines } }
// The language is high-school level: short everyday words, no tech terms, and an example a
// student would know (homework, a school trip, sneakers bought with Klarna). `art` is the small
// picture drawn beside the notes (js/whatsnew.js draws it from the app's own boxes and tags, so
// it fits every look): lines of parts, each part one of
//   { box: true|false }  a checklist box, ticked or not      { text, dim?, done? }  words
//   { tag, solid? }      a label                              { key }   a keyboard key
//   { btn }              a button                             { bar }   a bar filled to that percent
//   { arrow: true }  { caret: true } (the text cursor)  { gap: true } (pushes the rest right)
//   { sub: true }        first in a line: the line is one level in
// and `alt` says what the picture shows, for people who can't see it. The newest entry must
// have an example and a picture (changesProblem); older ones may go without a picture.
// Pure data and pure helpers (unit-tested in jsc, tools/tests/changes.test.js): no DOM here.

export const CHANGES = Object.freeze([
  {
    version: 'v0.54',
    date: '2026-12-03',
    title: 'Keep only the pages you use',
    notes: [
      'Every card in What’s inside now has a tick. Tick the pages you want to keep and untick the rest.',
      'An unticked page leaves the menu, the bar at the bottom of your phone and Home. Nothing in it is deleted.',
      'Change your mind any time in Settings → Start-up → Pages. Home always stays.',
    ],
    example: 'You don’t train, so you untick Training and your menu gets shorter. Later you join a gym, tick it again, and everything is still there.',
    art: {
      alt: 'Three pages in a list: Tasks and Finance are ticked, Training is not.',
      lines: [
        [{ box: true }, { text: 'Tasks' }],
        [{ box: true }, { text: 'Finance' }],
        [{ box: false }, { text: 'Training', dim: true }],
      ],
    },
  },
  {
    version: 'v0.53',
    date: '2026-12-03',
    title: 'See what’s inside, with moving pictures',
    notes: [
      'The first time you open LIFE/OS, you now see a card for every page, each with a small moving picture.',
      'The picture shows what the page is for. In Finance a coin pays a subscription. In Training a barbell goes up while the reps count up.',
      'Already using LIFE/OS? Find the cards in Settings → About → Tutorial → What’s inside.',
    ],
    example: 'You send LIFE/OS to a friend. They swipe through twelve cards and see right away that it does workouts, money, habits and more.',
    art: {
      alt: 'A card called Training that shows 8 reps and 42.5 kilos, with a bar that fills up and a short line under it.',
      lines: [
        [{ tag: 'Training', solid: true }, { text: '8 reps' }, { arrow: true }, { text: '42.5 kg' }],
        [{ bar: 80 }],
        [{ text: 'Log your sets and watch the numbers go up.', dim: true }],
      ],
    },
  },
  {
    version: 'v0.52',
    date: '2026-12-02',
    title: 'Routines no longer sit on top of each other',
    notes: [
      'On a phone, in the Minimal look, the names of the first two routines were written on top of each other. That is fixed.',
      'In that look your routines are now a tidy list, one under the other, each with its own Start button.',
    ],
    example: 'You have a Monday, a Tuesday and a Wednesday routine. Before, Monday and Tuesday were mashed into one unreadable line. Now you see three clear lines.',
    art: {
      alt: 'Three routines in a list, one under the other, each with a Start button.',
      lines: [
        [{ text: 'Monday Chest' }, { gap: true }, { btn: 'Start' }],
        [{ text: 'Tuesday Legs' }, { gap: true }, { btn: 'Start' }],
        [{ text: 'Wednesday Back' }, { gap: true }, { btn: 'Start' }],
      ],
    },
  },
  {
    version: 'v0.51',
    date: '2026-12-02',
    title: 'Update notes that open by themselves',
    notes: [
      'After an update, a box opens by itself and tells you what is new. You don’t have to press anything.',
      'Every update now comes with an example and a small picture, so it is easy to get.',
      'You can read them all again in Settings → About → Version → What’s new.',
    ],
    example: 'LIFE/OS got an update over the weekend. On Monday you open it, the box pops up, you read it in ten seconds, press Got it and carry on.',
    art: {
      alt: 'A small What’s new box with one note, an example and a Got it button.',
      lines: [
        [{ tag: 'v0.51', solid: true }, { text: 'What’s new' }],
        [{ text: 'A short note, an example and a picture', dim: true }],
        [{ gap: true }, { btn: 'Got it' }],
      ],
    },
  },
  {
    version: 'v0.50',
    date: '2026-12-02',
    title: 'See what changed in an update',
    notes: [
      'LIFE/OS can now tell you what an update changed, like the patch notes in a game.',
      'The project’s page on GitHub starts with a box that shows the latest update.',
    ],
    example: 'A game tells you “new map, faster loading” after it updates. LIFE/OS now does the same for its own updates.',
    art: {
      alt: 'A box that says Latest update, version 0.50, with one short note under it.',
      lines: [
        [{ tag: 'Latest update' }, { text: 'v0.50 · 2 December' }],
        [{ text: 'What changed, in plain words', dim: true }],
      ],
    },
  },
  {
    version: 'v0.49',
    date: '2026-12-02',
    title: 'Days left on things you owe',
    notes: [
      'Every item in Finance → To pay back shows how many days you have left to pay.',
      'LIFE/OS reminds you 3 days before, 1 day before and on the day. If you still haven’t paid, it reminds you again.',
      'Press Paid on the reminder and the item is ticked off for you.',
    ],
    example: 'You bought sneakers with Klarna and must pay kr 499 by Friday. On Tuesday the item says “3 days left” and you get a reminder.',
    art: {
      alt: 'Two things to pay back. Sneakers has 3 days left, a concert ticket has 18 days left.',
      lines: [
        [{ box: false }, { text: 'Sneakers (Klarna)' }, { gap: true }, { tag: '3 days left', solid: true }, { text: 'kr 499', dim: true }],
        [{ box: false }, { text: 'Concert ticket' }, { gap: true }, { tag: '18 days left' }, { text: 'kr 350', dim: true }],
      ],
    },
  },
  {
    version: 'v0.48',
    date: '2026-12-02',
    title: 'To pay back shows in Results too',
    notes: ['If your Finance page opens on the Results tab, the To pay back list is there as well.'],
    example: 'You open Finance to check your results and see what you owe on the same page. No need to switch tabs.',
    art: {
      alt: 'The Results tab is picked, and the To pay back list shows under it.',
      lines: [
        [{ tag: 'Subscriptions' }, { tag: 'Results', solid: true }],
        [{ box: false }, { text: 'Sneakers (Klarna)' }, { gap: true }, { text: 'kr 499', dim: true }],
      ],
    },
  },
  {
    version: 'v0.47',
    date: '2026-12-02',
    title: 'A list of things to pay back',
    notes: [
      'Finance has a new checklist for things you buy now and pay for later, like Klarna.',
      'It adds up how much you still owe.',
      'Home shows the total and which one to pay first.',
    ],
    example: 'Sneakers kr 499 and a concert ticket kr 350 make kr 849 left to pay. Tick the sneakers off and it drops to kr 350.',
    art: {
      alt: 'A checklist with sneakers ticked off and a concert ticket still open. Left to pay: 350 kroner.',
      lines: [
        [{ box: true }, { text: 'Sneakers (Klarna)', done: true }, { gap: true }, { text: 'kr 499', dim: true }],
        [{ box: false }, { text: 'Concert ticket' }, { gap: true }, { text: 'kr 350', dim: true }],
        [{ text: 'Left to pay', dim: true }, { gap: true }, { text: 'kr 350' }],
      ],
    },
  },
  {
    version: 'v0.46',
    date: '2026-12-02',
    title: 'Sub-lists that keep going',
    notes: [
      'In a sub-list, Enter gives you one more sub-box. Backspace takes you back out.',
      'Click just in front of a box. Then Enter pushes the item down a line and Backspace pulls it up.',
    ],
    example: 'Under “Pack for the school trip” you write Charger, Enter, Headphones, Enter, Snacks. You stay in the sub-list the whole time.',
    art: {
      alt: 'A checklist called Pack for the school trip with a sub-list: Charger, Headphones and a new empty box made with Enter.',
      lines: [
        [{ box: false }, { text: 'Pack for the school trip' }],
        [{ sub: true }, { box: false }, { text: 'Charger' }],
        [{ sub: true }, { box: false }, { text: 'Headphones' }],
        [{ sub: true }, { box: false }, { caret: true }, { gap: true }, { key: 'Enter' }],
      ],
    },
  },
  {
    version: 'v0.45',
    date: '2026-12-02',
    title: 'Checkboxes show up as you type',
    notes: [
      'When you write a checklist in a note or on a task page, the box shows right away. Click it to tick it.',
      'Enter makes the next box. Enter on an empty box goes back to normal text. Shift + Enter makes a sub-box.',
      'Empty lines between items stay where you put them.',
    ],
    example: 'Type [ ] and a space, and a box appears. Write “Math homework”, press Enter, and the next box is ready.',
    art: {
      alt: 'Typing two square brackets and a space turns into a checkbox. Under it, Math homework is ticked and Read chapter 4 is being written.',
      lines: [
        [{ key: '[' }, { key: ']' }, { key: 'Space' }, { arrow: true }, { box: false }],
        [{ box: true }, { text: 'Math homework', done: true }],
        [{ box: false }, { text: 'Read chapter 4' }, { caret: true }],
      ],
    },
  },
  {
    version: 'v0.44',
    date: '2026-11-25',
    title: 'iPhone app fix',
    notes: ['A stray link no longer shows under the clock in the iPhone app.'],
    example: 'The top of the screen is clean again.',
  },
  {
    version: 'v0.43',
    date: '2026-11-24',
    title: 'Better on small phones',
    notes: [
      'The month name in Calendar is never cut off, and small cards show whole names.',
      'Training routines and the quick-add buttons in Calories swipe sideways.',
      'Tap the tab you are already on to jump back to the top.',
    ],
    example: 'On a small phone “September” used to be cut to “Septem…”. Now the whole word fits.',
  },
  {
    version: 'v0.42',
    date: '2026-11-24',
    title: 'The iPhone app rings when it is closed',
    notes: ['In the iPhone app, the rest timer, Pomodoro and reminders ring even when the app is closed.'],
    example: 'You start a 25-minute Pomodoro and lock your phone. It still rings when the time is up.',
  },
  {
    version: 'v0.41',
    date: '2026-11-17',
    title: 'Calories',
    notes: [
      'Write down what you eat, with calories and protein, and see how close you are to your goal for the day.',
      'LIFE/OS remembers foods you have added, so adding one again takes one tap.',
    ],
    example: 'You add a chicken wrap: 450 calories, 30 g protein. Tomorrow you tap it once to add it again.',
    art: {
      alt: 'A bar that is two thirds full: 1,450 of 2,200 calories eaten today.',
      lines: [[{ text: 'Today' }, { gap: true }, { text: '1,450 / 2,200', dim: true }], [{ bar: 66 }]],
    },
  },
  {
    version: 'v0.40',
    date: '2026-11-09',
    title: 'A diary, and a rest timer that follows you',
    notes: [
      'Diary: one page for each day where you can write anything. It saves as you type and you can search it.',
      'The rest timer in Training shows on every page and rings when your rest is over.',
    ],
    example: 'After a set of squats you start a 90-second rest. You check your tasks while it counts down, and it rings when it is time to lift again.',
  },
]);

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

const numbers = (v) => String(v ?? '').replace(/^v/, '').split('.').map((n) => Number.parseInt(n, 10) || 0);

/** 'v0.10' is newer than 'v0.9' (the same rule as settings.logic isNewerVersion; kept here so this file stands alone). */
export function isNewer(a, b) {
  const x = numbers(a);
  const y = numbers(b);
  for (let i = 0; i < Math.max(x.length, y.length); i++) {
    if ((x[i] ?? 0) !== (y[i] ?? 0)) return (x[i] ?? 0) > (y[i] ?? 0);
  }
  return false;
}

/** '2026-12-02' -> '2 December 2026' (no Date: the same on every device and in jsc). */
export function longDate(key) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(key ?? ''));
  if (!m || !MONTHS[Number(m[2]) - 1]) return '';
  return `${Number(m[3])} ${MONTHS[Number(m[2]) - 1]} ${m[1]}`;
}

/** The newest entry (the list is kept newest first). */
export function latestChange(list = CHANGES) {
  return list[0] ?? null;
}

/**
 * What a device that last saw version `seen` hasn't seen yet, newest first, never past `current`
 * (an older cached copy must not announce a version it isn't). Without `seen`: just the current one.
 */
export function changesSince(seen, current, list = CHANGES) {
  const upTo = list.filter((c) => !isNewer(c.version, current));
  if (!seen) return upTo.slice(0, 1);
  return upTo.filter((c) => isNewer(c.version, seen));
}

const ART_PARTS = ['box', 'text', 'tag', 'key', 'btn', 'bar', 'arrow', 'caret', 'gap', 'sub'];

/** Which kind of part this is ('box', 'text', …), or null. */
export function artKind(part) {
  if (!part || typeof part !== 'object') return null;
  return ART_PARTS.find((kind) => kind in part) ?? null;
}

/** What is wrong with a picture, in words; '' when it can be drawn. */
export function artProblem(art) {
  if (!art || typeof art !== 'object') return 'it has no picture (art).';
  if (!String(art.alt ?? '').trim()) return 'its picture has no description (art.alt).';
  if (!Array.isArray(art.lines) || !art.lines.length || art.lines.length > 5) return 'its picture needs 1 to 5 lines.';
  for (const line of art.lines) {
    if (!Array.isArray(line) || !line.length) return 'its picture has an empty line.';
    for (let i = 0; i < line.length; i++) {
      const kind = artKind(line[i]);
      if (!kind) return 'its picture has a part that is not known.';
      if (kind === 'sub' && i !== 0) return 'in its picture, { sub } must come first in a line.';
      if (['text', 'tag', 'key', 'btn'].includes(kind) && !String(line[i][kind] ?? '').trim()) return `its picture has an empty ${kind}.`;
      if (kind === 'bar' && !(Number(line[i].bar) >= 0 && Number(line[i].bar) <= 100)) return 'its picture has a bar outside 0 to 100.';
    }
  }
  return '';
}

/** What is wrong with the list for a release of `version`, in words; '' when it is fine. */
export function changesProblem(version, list = CHANGES) {
  const top = list[0];
  if (!top) return 'js/changes.js has no entries.';
  if (top.version !== version) return `js/changes.js starts with ${top.version}, not ${version}: add what changed in ${version} at the top.`;
  for (let i = 0; i < list.length; i++) {
    const c = list[i];
    if (!/^v\d+(\.\d+)+$/.test(c.version ?? '')) return `Entry ${i + 1} has no proper version.`;
    if (!longDate(c.date)) return `${c.version} has no proper date (YYYY-MM-DD).`;
    if (!String(c.title ?? '').trim()) return `${c.version} has no title.`;
    if (!Array.isArray(c.notes) || !c.notes.length || c.notes.some((n) => !String(n ?? '').trim())) return `${c.version} has no notes.`;
    if (!String(c.example ?? '').trim()) return `${c.version} has no example.`;
    if (c.art || i === 0) {
      const wrong = artProblem(c.art);
      if (wrong) return `${c.version}: ${wrong}`;
    }
    const next = list[i + 1];
    if (next && !isNewer(c.version, next.version)) return `${c.version} must come before ${next.version}: newest first.`;
    if (next && c.date < next.date) return `${c.version} is dated before ${next.version}.`;
  }
  return '';
}

// Markdown would read these as formatting or as the end of the banner's quote
const md = (text) => String(text ?? '').replace(/\s+/g, ' ').trim().replace(/([\\`*_<>|[\]])/g, '\\$1');

/**
 * The banner for a README on GitHub: the latest update (a highlighted note there), then the
 * `recent` ones before it, one line each. Markdown, without the markers around it.
 */
export function bannerMarkdown({ list = CHANGES, recent = 5 } = {}) {
  const [top, ...rest] = list;
  if (!top) return '';
  // (the backslash ending the heading line is Markdown's line break: the title gets its own line)
  const lines = ['> [!NOTE]', `> **Latest update: ${md(top.version)} · ${longDate(top.date)}**\\`, `> ${md(top.title)}`, '>', ...top.notes.map((n) => `> - ${md(n)}`)];
  if (top.example) lines.push('>', `> *For example:* ${md(top.example)}`);
  const earlier = rest.slice(0, recent);
  if (earlier.length) {
    lines.push('', '**Recent updates**', '');
    earlier.forEach((c) => lines.push(`- **${md(c.version)}** · ${longDate(c.date)} · ${md(c.title)}: ${c.notes.map(md).join(' ')}`));
  }
  return lines.join('\n');
}
