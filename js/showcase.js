// LIFE/OS — "What's inside": one card a page, each with a small moving picture of what the page
// is for (a coin paying a subscription, a barbell and its reps counting up), its name and a short
// line, and a tick: the pages you keep. Unticking one takes it out of the menu, the tab bar, Home
// and the tours (settings.hiddenPages, rules in js/shell.js); nothing in it is deleted and a tick
// brings it back. Home is always kept. The welcome sheet's first step (js/welcome.js), and
// Settings → Pages (or Tutorial → What's inside) at any time. On a computer the cards are a grid,
// on a phone a row you swipe, one card at a time.
// The words and the timing are js/showcase.logic.js, the pictures js/showcase.art.js, the styles
// css/showcase.css. A picture only moves while its card is in view; with motion reduced (Settings,
// or the device) it stays still, drawn as its story ends.

import { h, iconBadge, openModal, reducedMotion, checkButton, setChecked } from './ui.js';
import { settings } from './store.js';
import { shell, normalizeHidden, toggleKept, ALWAYS_KEPT } from './shell.js';
import { ART } from './showcase.art.js';
import { showcaseCards, showcaseScene, sceneMoves, keyframes, countWord, keepSummary } from './showcase.logic.js';
import { nearestCard, positionText } from './welcome.logic.js';

/**
 * The cards. pages: every page there is [{ id, title, icon }] (the shell's, by default).
 * -> { el, count, reveal() (once it is in the page), destroy() }
 */
export function featureShowcase({ pages = shell.allPages } = {}) {
  const cards = showcaseCards(pages);
  const ids = cards.map((c) => c.id);
  const checks = new Map();
  const status = h('p', { class: 'sc-status', role: 'status' });
  const hiddenNow = () => normalizeHidden(settings.get().hiddenPages, ids);
  // A tick saves at once (this device), as the tab picker does: the menu behind changes with it
  const pick = (id) => {
    const res = toggleKept(settings.get().hiddenPages, id, ids);
    if (res.changed) settings.update({ hiddenPages: res.hidden });
  };
  const moving = !reducedMotion() && typeof Element.prototype.animate === 'function';
  let alive = true;

  // A card's running animations (made the first time it comes into view)
  const running = new Map();
  const play = (li) => {
    // (a page that is not kept: its picture stands still)
    if (!moving || !alive || li.classList.contains('is-off')) return;
    let anims = running.get(li);
    if (!anims) {
      const svg = li.querySelector('svg');
      const id = li.dataset.id;
      const duration = (showcaseScene(id)?.loop ?? 0) * 1000;
      anims = [];
      if (svg && duration) {
        for (const move of sceneMoves(id)) {
          const frames = keyframes(move, duration / 1000);
          for (const part of svg.querySelectorAll(move.sel)) anims.push(part.animate(frames, { duration, iterations: Infinity, fill: 'both' }));
        }
      }
      running.set(li, anims);
      return;
    }
    anims.forEach((a) => a.play());
  };
  const pause = (li) => running.get(li)?.forEach((a) => a.pause());

  const items = cards.map((c) => {
    const art = h('div', { class: 'sc-art', role: 'img', 'aria-label': c.alt });
    // (markup written in js/showcase.art.js, no one's input)
    art.innerHTML = ART[c.id] ?? '';
    // Home is where LIFE/OS opens: always kept, so it has no tick
    const fixed = c.id === ALWAYS_KEPT;
    const check = fixed ? null : checkButton({ checked: true, label: `Keep ${c.title}`, onToggle: () => pick(c.id) });
    if (check) checks.set(c.id, check);
    return h(
      'li',
      { class: 'sc-card', dataset: { id: c.id } },
      art,
      h(
        'div',
        { class: 'sc-text' },
        // The whole row ticks (the check is the keyboard's way in)
        h(
          'div',
          { class: ['sc-head', !fixed && 'is-pick'], onClick: fixed ? null : (e) => check.contains(e.target) || pick(c.id) },
          h('h3', { class: 'sc-name' }, iconBadge(c.icon, { tone: c.id, size: 15, box: 28, className: 'sc-ib' }), h('span', null, c.title)),
          fixed ? h('span', { class: 'sc-fixed label' }, 'Always on') : check,
        ),
        h('p', { class: 'sc-line' }, c.line),
      ),
    );
  });

  // The cards as the pages are kept now: ticked, or dimmed
  const paint = () => {
    const off = hiddenNow();
    for (const li of items) {
      const kept = !off.includes(li.dataset.id);
      const was = li.classList.contains('is-off');
      li.classList.toggle('is-off', !kept);
      if (!kept) pause(li);
      else if (was) play(li);
      const check = checks.get(li.dataset.id);
      if (check) setChecked(check, kept);
    }
    status.textContent = keepSummary(ids.length - off.length, ids.length);
  };

  // The row a phone swipes: the keyboard scrolls it too (← →), so it takes the focus
  const track = h('ul', { class: 'sc-track', tabindex: '0', 'aria-label': 'What LIFE/OS can do' }, items);
  const dots = cards.map((c, i) => h('span', { class: 'wl-dot', title: c.title, onClick: () => center(i) }));
  const pos = h('span', { class: 'wl-pos tnum' });
  const where = h('div', { class: 'sc-where' }, h('span', { class: 'wl-dots', 'aria-hidden': 'true' }, dots), pos);
  const lead = h('p', { class: 'wl-lead sc-lead' }, `LIFE/OS is ${countWord(cards.length)} tools in one app. Tick the ones you want to keep and untick the rest. You can change this any time in Settings → Pages.`);
  const el = h('div', { class: 'sc' }, lead, status, track, where);
  paint();
  // Another window, or Settings behind this dialog, changed the pages
  const offSettings = settings.subscribe(paint);

  /* ---- A phone's row: which card is in the middle ---- */
  let index = -1;
  const setIndex = (i) => {
    if (i === index) return;
    index = i;
    dots.forEach((d, j) => d.classList.toggle('is-on', j === i));
    pos.textContent = positionText(i, cards.length);
  };
  const middle = () => nearestCard(items.map((li) => li.offsetLeft + li.offsetWidth / 2), track.scrollLeft + track.clientWidth / 2);
  function center(i) {
    const li = items[i];
    if (!li) return;
    track.scrollTo({ left: li.offsetLeft + li.offsetWidth / 2 - track.clientWidth / 2, behavior: reducedMotion() ? 'auto' : 'smooth' });
  }
  let queued = false;
  const onScroll = () => {
    if (queued) return;
    queued = true;
    requestAnimationFrame(() => {
      queued = false;
      if (alive && track.clientWidth) setIndex(middle());
    });
  };
  track.addEventListener('scroll', onScroll, { passive: true });
  setIndex(0);

  /* ---- Only the cards in view move ---- */
  const io =
    typeof IntersectionObserver === 'function'
      ? new IntersectionObserver((entries) => entries.forEach((e) => (e.isIntersecting ? play(e.target) : pause(e.target))), { threshold: 0.3 })
      : null;
  if (io) items.forEach((li) => io.observe(li));

  return {
    el,
    count: cards.length,
    track,
    reveal() {
      if (!io) items.forEach(play);
      track.scrollLeft = 0;
      setIndex(0);
    },
    destroy() {
      alive = false;
      offSettings();
      io?.disconnect();
      running.forEach((anims) => anims.forEach((a) => a.cancel()));
      running.clear();
    },
  };
}

/** The cards in a dialog of their own (Settings → Tutorial → What's inside). */
export function openShowcase() {
  const show = featureShowcase();
  let m;
  const done = h('button', { type: 'button', class: 'btn btn--primary', onClick: () => m.close() }, 'Got it');
  m = openModal({ title: 'What’s inside', body: show.el, footer: done, className: 'sc-modal', initialFocus: done, onClose: () => show.destroy() });
  show.reveal();
  return m;
}
