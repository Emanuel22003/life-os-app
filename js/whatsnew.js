// LIFE/OS — What's new: the latest update and the ones before it, in a dialog.
//
// Opened from the "updated to …" message after an update (js/app.js) and from Settings → About →
// Version. The words come from js/changes.js, the same list the banner on GitHub is written from.

import { h, openModal } from './ui.js';
import { CHANGES, isNewer, longDate } from './changes.js';

/** One update: its version, what it is in a few words, the day, and what changed. */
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
