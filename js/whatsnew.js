// LIFE/OS — What's new: the latest update and the ones before it, in a dialog.
//
// It opens by itself the first time LIFE/OS starts after an update (js/app.js), and from
// Settings → About → Version at any time. The words come from js/changes.js, the same list the
// banner on GitHub is written from: a few simple notes, an everyday example, and a small picture
// drawn here from the app's own boxes, labels and keys, so it fits every look.

import { h, icon, openModal } from './ui.js';
import { CHANGES, artKind, isNewer, longDate } from './changes.js';

/** One part of a picture's line (see js/changes.js for the kinds). */
function artPart(part) {
  switch (artKind(part)) {
    case 'box':
      return h('span', { class: ['wn-box', part.box && 'is-on'] }, part.box ? icon('check', { size: 11, stroke: 2.5 }) : null);
    case 'text':
      return h('span', { class: ['wn-art-text', part.dim && 'is-dim', part.done && 'is-done'] }, part.text);
    case 'tag':
      return h('span', { class: ['tag', part.solid && 'tag--solid'] }, part.tag);
    case 'key':
      return h('span', { class: 'kbd wn-key' }, part.key);
    case 'btn':
      return h('span', { class: 'wn-art-btn' }, part.btn);
    case 'bar':
      return h('span', { class: 'wn-bar' }, h('span', { class: 'wn-bar-fill', style: { width: `${Math.max(0, Math.min(100, Number(part.bar) || 0))}%` } }));
    case 'arrow':
      return h('span', { class: 'wn-arrow' }, '→');
    case 'caret':
      return h('span', { class: 'wn-caret' });
    case 'gap':
      return h('span', { class: 'wn-art-gap' });
    default:
      return null;
  }
}

/** The picture: one image to a screen reader (its `alt`), drawn line by line. */
function artNode(art) {
  if (!art?.lines?.length) return null;
  return h(
    'div',
    { class: 'wn-art', role: 'img', 'aria-label': art.alt },
    art.lines.map((line) => {
      const sub = artKind(line[0]) === 'sub';
      return h('div', { class: ['wn-art-line', sub && 'is-sub'], 'aria-hidden': 'true' }, (sub ? line.slice(1) : line).map(artPart));
    }),
  );
}

/** One update: its version, what it is in a few words, the day, what changed, an example and its picture. */
function entry(change, { fresh = false, heading = 'h3' } = {}) {
  return h(
    'li',
    { class: ['wn-item', fresh && 'is-new'] },
    h(
      'div',
      { class: 'wn-head' },
      h('span', { class: ['tag', fresh && 'tag--solid', 'wn-version'] }, change.version),
      h(heading, { class: 'wn-title' }, change.title),
      h('span', { class: 'wn-date' }, longDate(change.date)),
    ),
    h('ul', { class: 'wn-notes' }, change.notes.map((note) => h('li', null, note))),
    change.example ? h('p', { class: 'wn-example' }, h('strong', null, 'For example: '), change.example) : null,
    artNode(change.art),
  );
}

/**
 * Open the dialog. `current`: the version this copy runs (newer entries, from a list ahead of
 * the code, are left out). `seen`: the version this device saw before; everything after it is
 * marked New. Without `seen` only the latest is.
 */
export function openWhatsNew({ current, seen = null } = {}) {
  const list = CHANGES.filter((c) => !current || !isNewer(c.version, current));
  if (!list.length) return null;
  const isFresh = (c, i) => (seen ? isNewer(c.version, seen) : i === 0);
  const latest = list.filter(isFresh);
  const earlier = list.filter((c, i) => !isFresh(c, i));
  const body = h(
    'div',
    { class: 'wn' },
    h('ul', { class: 'wn-list' }, latest.map((c) => entry(c, { fresh: true }))),
    earlier.length ? h('h3', { class: 'wn-earlier' }, 'Earlier updates') : null,
    earlier.length ? h('ul', { class: 'wn-list wn-list--earlier' }, earlier.map((c) => entry(c, { heading: 'h4' }))) : null,
  );
  let modal;
  const done = h('button', { type: 'button', class: 'btn btn--primary', onClick: () => modal.close() }, 'Got it');
  modal = openModal({ title: 'What’s new', body, footer: done, className: 'wn-modal', initialFocus: done });
  return modal;
}
