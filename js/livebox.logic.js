// LIFE/OS — Checklists while you write: the pure parts (unit-tested in jsc, tools/tests/livebox.test.js).
//
// A note and a task's page are written as plain text in which a checklist item is a line that
// starts with "- [ ] " (or "- [x] " once ticked). While writing, js/livebox.js draws a real box
// over those six characters, so the box shows as it is made; this file decides what the keys do
// around one:
//   Enter            the next box under this one; on an empty box, back to plain text. An empty
//                    sub-box stays a sub-box (it moves down a line): only Backspace takes it out
//   Shift + Enter    a sub-box under this item, one level in
//   Backspace        at the start of an item: the box goes (a sub-box first moves one level up)
//   "[] " or "[ ] "  typed at the start of a line: becomes a box
// The caret can also stand in front of a box (never inside it). There, Enter moves the whole item
// down a line, Backspace moves it up into an empty line above (against text it stays), and what
// is typed goes into the item's words.
// Every answer is one replacement { from, to, text, caret } of the text (so the editor types it
// and Undo takes it back), or null when the key should do what it always does.

import { escapeHtml } from './ui.js';
import { continueList } from './features/notes.logic.js';

// A checklist line: its indent, "- [ ] " (any bullet, one or more blanks), then the words
const BOX = /^([ \t]*)([-*+])([ \t]+)\[([ xX])\]([ \t]+|$)/;
// Any list line (Shift + Enter makes a sub-item of the same kind under it)
const ITEM = /^([ \t]*)([-*+]|\d{1,9}[.)])([ \t]+)(\[[ xX]\](?:[ \t]+|$))?/;
const FENCE = /^ {0,3}(`{3,}|~{3,})/;
// One level in: as wide as "- [ ] " itself, so a sub-box sits under its parent's words
export const SUB_INDENT = '      ';

/** A checklist line's parts, or null: { indent (chars), end (where the words start), mark (the index of ' ' / 'x'), done }. */
export function boxOf(line) {
  const m = BOX.exec(String(line ?? ''));
  if (!m) return null;
  const indent = m[1].length;
  return { indent, end: m[0].length, mark: indent + m[2].length + m[3].length + 1, done: m[4] !== ' ' };
}

const lineStartOf = (value, at) => value.lastIndexOf('\n', at - 1) + 1;
const lineEndOf = (value, at) => {
  const end = value.indexOf('\n', at);
  return end === -1 ? value.length : end;
};

/** The lines that are inside a ``` code block (their boxes are not drawn): a Set of line numbers. */
function fencedLines(lines) {
  const inside = new Set();
  let open = null;
  lines.forEach((line, i) => {
    const m = FENCE.exec(line);
    if (open) {
      inside.add(i);
      if (m && m[1][0] === open[0] && m[1].length >= open.length && !line.trim().slice(m[1].length).trim()) open = null;
    } else if (m) {
      inside.add(i);
      open = m[1];
    }
  });
  return inside;
}

/** The checklist line the position `at` is on: { start (of the line), ...boxOf }, or null (also inside a code block). */
export function boxAt(value, at) {
  const s = String(value ?? '');
  const start = lineStartOf(s, at);
  const box = boxOf(s.slice(start, lineEndOf(s, at)));
  if (!box) return null;
  // (a code block above is rare and the text short: counted only for a line that looks like a box)
  const before = s.slice(0, start).split('\n');
  before.pop();
  let open = null;
  for (const line of before) {
    const m = FENCE.exec(line);
    if (open) {
      if (m && m[1][0] === open[0] && m[1].length >= open.length && !line.trim().slice(m[1].length).trim()) open = null;
    } else if (m) open = m[1];
  }
  return open ? null : { start, ...box };
}

/**
 * The text as the layer drawn over the text box: the same characters, with each checklist
 * line's "- [ ] " wrapped so a box can be drawn in its place (data-l: the line's number) and a
 * ticked line's words marked. Everything is escaped; the answer is safe as innerHTML.
 */
export function mirrorHtml(value) {
  const lines = String(value ?? '').split('\n');
  const fenced = fencedLines(lines);
  return lines
    .map((line, i) => {
      const box = fenced.has(i) ? null : boxOf(line);
      if (!box) return escapeHtml(line);
      const words = escapeHtml(line.slice(box.end));
      return (
        escapeHtml(line.slice(0, box.indent)) +
        `<span class="lb-box${box.done ? ' is-done' : ''}" data-l="${i}">${escapeHtml(line.slice(box.indent, box.end))}</span>` +
        (box.done && words ? `<span class="lb-done">${words}</span>` : words)
      );
    })
    .join('\n');
}

/** Where line number `n` starts in the text (-1 when there is no such line). */
export function lineOffset(value, n) {
  const s = String(value ?? '');
  let at = 0;
  for (let i = 0; i < n; i += 1) {
    at = s.indexOf('\n', at);
    if (at === -1) return -1;
    at += 1;
  }
  return at;
}

/** Tick or untick the box of line `n`: the replacement, or null when that line has no box. */
export function toggleBox(value, n) {
  const s = String(value ?? '');
  const start = lineOffset(s, n);
  if (start === -1) return null;
  const box = boxAt(s, start);
  if (!box) return null;
  const at = start + box.mark;
  return { from: at, to: at + 1, text: box.done ? ' ' : 'x', caret: null };
}

// One level out: a tab, or up to SUB_INDENT's blanks
function outdented(indent) {
  if (indent.startsWith('\t')) return indent.slice(1);
  let n = 0;
  while (n < SUB_INDENT.length && indent[n] === ' ') n += 1;
  return indent.slice(n);
}

/**
 * Enter with the caret at `at` (nothing selected). shift: Shift + Enter.
 * -> { from, to, text, caret } or null (a plain new line, as the text box does itself).
 */
export function enterAction(value, at, { shift = false } = {}) {
  const s = String(value ?? '');
  const start = lineStartOf(s, at);
  const end = lineEndOf(s, at);
  const before = s.slice(start, at);
  const after = s.slice(at, end);
  const item = ITEM.exec(s.slice(start, end));
  // In front of a box: the whole item moves down a line (the caret stays with it)
  const box = boxAt(s, at);
  if (box && at <= box.start + box.indent) return { from: start, to: start, text: '\n', caret: at + 1 };
  if (shift) {
    // A sub-item under this one (of the same kind), with whatever stood after the caret
    if (!item || at < start + item[0].length) return null;
    const marker = /\d/.test(item[2]) ? `1${item[2].slice(-1)}` : item[2];
    const text = `\n${item[1]}${SUB_INDENT}${marker}${item[3]}${item[4] ? '[ ] ' : ''}`;
    return { from: at, to: at, text, caret: at + text.length };
  }
  const action = continueList(before, after);
  if (!action) return null;
  if (action.insert) return { from: at, to: at, text: action.insert, caret: at + action.insert.length };
  // An empty sub-box stays a sub-box, one line down: Enter never leaves a sub-list (Backspace does)
  if (box && box.indent) return { from: start, to: start, text: '\n', caret: at + 1 };
  // An empty sub-bullet moves one level up and stays an item; at the left edge the list ends
  if (item && item[1] && !/[>]/.test(before)) {
    const indent = outdented(item[1]);
    return { from: start, to: start + item[1].length, text: indent, caret: at - (item[1].length - indent.length) };
  }
  return { from: at - action.clear, to: at, text: '', caret: at - action.clear };
}

/**
 * Backspace with the caret at `at` (nothing selected): at the start of a checklist item's
 * words the box goes (a sub-box first moves one level up). In front of the box the item moves
 * up into an empty line above; against text (or the top) it stays. null: an ordinary Backspace.
 */
export function backspaceAction(value, at) {
  const s = String(value ?? '');
  const box = boxAt(s, at);
  if (!box) return null;
  if (at <= box.start + box.indent) {
    const stay = { from: at, to: at, text: '', caret: at };
    if (box.start === 0) return stay;
    const above = lineStartOf(s, box.start - 1);
    if (s.slice(above, box.start - 1).trim()) return stay;
    return { from: above, to: box.start, text: '', caret: at - (box.start - above) };
  }
  if (at !== box.start + box.end) return null;
  if (box.indent) {
    const indent = s.slice(box.start, box.start + box.indent);
    const next = outdented(indent);
    return { from: box.start, to: box.start + box.indent, text: next, caret: at - (indent.length - next.length) };
  }
  return { from: box.start, to: at, text: '', caret: box.start };
}

/**
 * Delete (forward) at the end of a line whose next line is a checklist item: the two lines join
 * and that box goes with the line break (it would show as "- [ ]" in the middle of a line).
 */
export function deleteAction(value, at) {
  const s = String(value ?? '');
  // In front of a box: the box goes (a sub-box first moves one level up), the caret stays in front
  const here = boxAt(s, at);
  if (here && at <= here.start + here.indent) {
    if (!here.indent) return { from: here.start, to: here.start + here.end, text: '', caret: here.start };
    const next = outdented(s.slice(here.start, here.start + here.indent));
    return { from: here.start, to: here.start + here.indent, text: next, caret: here.start + next.length };
  }
  if (s[at] !== '\n') return null;
  const box = boxAt(s, at + 1);
  if (!box) return null;
  return { from: at, to: box.start + box.end, text: '', caret: at };
}

/**
 * Just typed: a blank after "[]" or "[ ]" at the start of a line (after its indent) makes it a
 * box. `at`: the caret, right after that blank. -> the replacement, or null.
 */
export function autoBox(value, at) {
  const s = String(value ?? '');
  const start = lineStartOf(s, at);
  const m = /^([ \t]*)\[ ?\] $/.exec(s.slice(start, at));
  if (!m) return null;
  const text = `${m[1]}- [ ] `;
  return { from: start, to: at, text, caret: start + text.length };
}

/**
 * Typed with the caret in front of a box: the words go into the item (in front of the box they
 * would turn it back into "- [ ]" text). -> the replacement, or null (typed where the caret is).
 */
export function typeAction(value, at, data) {
  const s = String(value ?? '');
  const text = String(data ?? '');
  const box = boxAt(s, at);
  if (!box || at > box.start + box.indent || !text || text.includes('\n')) return null;
  const words = box.start + box.end;
  return { from: words, to: words, text, caret: words + text.length };
}

/** The place in front of the box of line `n` (after its indent), or null when that line has no box. */
export function beforeBox(value, n) {
  const s = String(value ?? '');
  const start = lineOffset(s, n);
  if (start === -1) return null;
  const box = boxAt(s, start);
  return box ? box.start + box.indent : null;
}

/**
 * Where a caret at `at` may stand on a checklist line: in front of the box (after the indent) or
 * in the words, never inside the indent or the "- [ ] " itself. -> `at`, or the place to move to.
 */
export function snapCaret(value, at) {
  const box = boxAt(value, at);
  if (!box) return at;
  const front = box.start + box.indent;
  const words = box.start + box.end;
  if (at <= front) return front;
  return at < words ? words : at;
}

/**
 * ← (or a word / line jump left): from the start of an item's words to the front of its box;
 * from the front of a sub-box to the end of the line above. -> the place, or null (an ordinary ←).
 */
export function leftFromBox(value, at) {
  const box = boxAt(value, at);
  if (!box) return null;
  if (at === box.start + box.end) return box.start + box.indent;
  if (at === box.start + box.indent && box.indent && box.start > 0) return box.start - 1;
  return null;
}
