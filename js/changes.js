// LIFE/OS — What changed in each version: the one list behind every "latest update" banner.
//
// It feeds three places, so they never say different things:
//   - the app: the "updated to …" message opens What's new (js/whatsnew.js), also in Settings → About
//   - the project's README on GitHub: the Latest update banner at the top (tools/changes.sh)
//   - the website repo's README (the public one): the same banner (tools/deploy.sh)
//
// Every release adds ONE entry at the top: tools/deploy.sh refuses to release a version that
// isn't the first one here. Write for the person using the app, in plain words: what they can
// do now, not how it was built.
//   { version: 'v0.50', date: 'YYYY-MM-DD', title: a few words, notes: [one sentence each] }
// Pure data and pure helpers (unit-tested in jsc, tools/tests/changes.test.js): no DOM here.

export const CHANGES = Object.freeze([
  {
    version: 'v0.50',
    date: '2026-12-02',
    title: 'What’s new',
    notes: [
      'After an update, the message now has a What’s new button that shows what changed.',
      'Settings → About → Version has the same list, with the earlier updates under it.',
      'The project’s page on GitHub opens with a banner for the latest update.',
    ],
  },
  {
    version: 'v0.49',
    date: '2026-12-02',
    title: 'Pay-back countdown and reminders',
    notes: [
      'Each item in Finance → To pay back counts the days left to its day, and says so once it is late.',
      'Reminders come 3 days before, the day before and on the day, then again while it stays unpaid.',
      'A reminder can tick the item for you: press Paid.',
    ],
  },
  {
    version: 'v0.48',
    date: '2026-12-02',
    title: 'To pay back in the Results view',
    notes: ['The To pay back checklist also shows when Finance is on its Results tab.'],
  },
  {
    version: 'v0.47',
    date: '2026-12-02',
    title: 'To pay back checklist',
    notes: [
      'Finance has a checklist for things you paid with Klarna or another pay-later service, so you remember to pay them back.',
      'It adds up what is left to pay, and Home shows the total and the one to pay first.',
    ],
  },
  {
    version: 'v0.46',
    date: '2026-12-02',
    title: 'Checklists: sub-lists and moving an item',
    notes: [
      'Enter in a sub-checklist gives the next sub-box. Backspace takes it back out.',
      'Click in front of a box to put the cursor there: Enter moves the item down a line, Backspace moves it up.',
    ],
  },
  {
    version: 'v0.45',
    date: '2026-12-02',
    title: 'Checklist boxes while you write',
    notes: [
      'In notes and task pages a checklist box shows as you type it, and a click ticks it.',
      'Enter makes the next box, Enter on an empty box goes back to text, Shift + Enter makes a sub-box.',
      'Empty lines between checklist items stay where you put them.',
    ],
  },
  {
    version: 'v0.44',
    date: '2026-11-25',
    title: 'iPhone app fix',
    notes: ['A hidden link no longer shows under the clock in the iPhone app.'],
  },
  {
    version: 'v0.43',
    date: '2026-11-24',
    title: 'Phone polish',
    notes: [
      'The Calendar month is never cut off, and small cards show whole names.',
      'Training routines and Calories quick-adds swipe sideways.',
      'A tap on the tab you are on goes back to the top.',
    ],
  },
  {
    version: 'v0.42',
    date: '2026-11-24',
    title: 'Groundwork for the iPhone app',
    notes: ['In the iPhone app the rest timer, Pomodoro and reminders ring with the app closed.'],
  },
  {
    version: 'v0.41',
    date: '2026-11-17',
    title: 'Calories',
    notes: [
      'Log what you eat, with calories and protein, against a daily goal.',
      'Foods you log are remembered, so adding one again takes one tap.',
    ],
  },
  {
    version: 'v0.40',
    date: '2026-11-09',
    title: 'Diary and an always-ready rest timer',
    notes: [
      'Diary: a page a day to write anything, saved as you type, with search.',
      'Training’s rest timer shows on every page and rings when rest is over.',
    ],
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
  const earlier = rest.slice(0, recent);
  if (earlier.length) {
    lines.push('', '**Recent updates**', '');
    earlier.forEach((c) => lines.push(`- **${md(c.version)}** · ${longDate(c.date)} · ${md(c.title)}: ${c.notes.map(md).join(' ')}`));
  }
  return lines.join('\n');
}
