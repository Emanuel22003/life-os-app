// LIFE/OS — Checklists while you write: a note's body and a task's page are plain text boxes, and
// a checklist item in them is a line starting with "- [ ] ". This draws a real box in place of
// those characters while you type, so the box shows as it is made (not only once the note is
// read), and makes it behave like one: a click ticks it, Enter makes the next one, Enter on an
// empty one goes back to plain text, Shift + Enter makes a sub-box, Backspace at the start of an
// item removes its box, and "[] " at the start of a line makes one. The rules are in
// livebox.logic.js; the text itself stays the same plain text (it syncs and reads as before).
//
// How: a layer over the text box holds the same text in the same type, wrapped the same way.
// The text box's own letters are made see-through (its caret, selection and spelling marks stay)
// and the layer's show instead, with each "- [ ] " drawn as a box. Should the layer fail, the
// text box shows its letters again: writing never depends on it.
//
//   liveBoxes(area) -> { update(), destroy() }
//   area: a <textarea> already in the page. update(): after its size, type or text changed in a
//   way no event tells (setting .value is noticed by itself).

import { h } from './ui.js';
import { mirrorHtml, toggleBox, enterAction, backspaceAction, deleteAction, autoBox, snapCaret, leftFromBox } from './livebox.logic.js';

// What makes text take the room it takes: copied from the text box to the layer
const COPIED = [
  'fontFamily',
  'fontSize',
  'fontWeight',
  'fontStyle',
  'fontStretch',
  'fontVariant',
  'fontFeatureSettings',
  'fontVariationSettings',
  'fontKerning',
  'letterSpacing',
  'wordSpacing',
  'lineHeight',
  'textTransform',
  'textIndent',
  'textAlign',
  'tabSize',
  'direction',
  'textRendering',
  'color',
];
// An iPhone's text boxes keep 3px more room on each side of their text than their padding says
const IS_IOS = /iPhone|iPad|iPod/.test(globalThis.navigator?.userAgent ?? '') || (globalThis.navigator?.platform === 'MacIntel' && (globalThis.navigator?.maxTouchPoints ?? 0) > 1);
const IOS_INSET = IS_IOS ? 3 : 0;
// A click counts as on the box this close around it (px)
const SLOP = 4;

export function liveBoxes(area) {
  const text = h('div', { class: 'lb-text' });
  const layer = h('div', { class: 'lb-layer', 'aria-hidden': 'true', hidden: true }, text);
  const host = area.parentElement;
  host.classList.add('lb-host');
  area.before(layer);

  let broken = false;
  let applying = false;
  let pressed = false; // a mouse button is down (a selection may be dragged)
  let hit = null; // the line whose box the press began on

  /* ---- drawing ---- */

  function fail(err) {
    // Without the layer the text box must show its own letters again
    broken = true;
    if (area.classList.contains('lb-on')) area.classList.remove('lb-on');
    layer.hidden = true;
    console.error('[livebox] the checklist layer stopped', err);
  }

  /** The layer's place, size and type, from the text box as it is now. */
  function place() {
    if (broken) return;
    try {
      if (area.hidden || area.offsetParent === null) {
        layer.hidden = true;
        return;
      }
      const cs = getComputedStyle(area);
      for (const p of COPIED) text.style[p] = cs[p];
      const px = (v) => Number.parseFloat(v) || 0;
      layer.style.top = `${area.offsetTop + px(cs.borderTopWidth)}px`;
      layer.style.left = `${area.offsetLeft + px(cs.borderLeftWidth)}px`;
      // (clientWidth leaves out a scrollbar, so the layer wraps where the text box does)
      layer.style.width = `${area.clientWidth}px`;
      layer.style.height = `${area.clientHeight}px`;
      text.style.padding = `${px(cs.paddingTop)}px ${px(cs.paddingRight) + IOS_INSET}px ${px(cs.paddingBottom)}px ${px(cs.paddingLeft) + IOS_INSET}px`;
      layer.hidden = false;
      scroll();
    } catch (err) {
      fail(err);
    }
  }

  function scroll() {
    text.style.transform = area.scrollTop || area.scrollLeft ? `translate(${-area.scrollLeft}px, ${-area.scrollTop}px)` : '';
  }

  let drawn = null;
  /** The layer's text, from the text box's. */
  function paint() {
    if (broken) return;
    try {
      const value = area.value;
      if (value !== drawn) {
        drawn = value;
        // (a last empty line needs something on it to take its height)
        text.innerHTML = `${mirrorHtml(value)}​`;
      }
      // (only when it isn't: setting a class again would wake the observer below, for ever)
      if (!area.classList.contains('lb-on')) area.classList.add('lb-on');
      scroll();
    } catch (err) {
      fail(err);
    }
  }

  function update() {
    place();
    paint();
  }

  /* ---- changing the text (typed in, so Undo takes it back) ---- */

  function apply(a, { keepSelection = false } = {}) {
    const focused = document.activeElement === area;
    const was = [area.selectionStart, area.selectionEnd];
    applying = true;
    try {
      let ok = false;
      if (focused) {
        area.setSelectionRange(a.from, a.to);
        try {
          ok = a.text ? document.execCommand('insertText', false, a.text) : a.from === a.to || document.execCommand('delete');
        } catch {
          ok = false;
        }
      }
      if (!ok) {
        area.setRangeText(a.text, a.from, a.to, 'end');
        area.dispatchEvent(new Event('input', { bubbles: true }));
      }
      if (keepSelection && focused) area.setSelectionRange(was[0], was[1]);
      else if (a.caret !== null && a.caret !== undefined && focused) area.setSelectionRange(a.caret, a.caret);
    } finally {
      applying = false;
    }
    paint();
  }

  /* ---- keys ---- */

  const collapsed = () => area.selectionStart === area.selectionEnd;

  function onKeydown(e) {
    if (broken || e.defaultPrevented || e.isComposing || e.keyCode === 229) return;
    if (e.key === 'Enter' && !e.altKey && !e.metaKey && !e.ctrlKey) {
      if (!collapsed()) return;
      const a = enterAction(area.value, area.selectionStart, { shift: e.shiftKey });
      if (!a) return;
      e.preventDefault();
      apply(a);
      return;
    }
    if (e.key === 'ArrowLeft' && !e.shiftKey && collapsed()) {
      // ← from the start of an item's words: past its box, to the end of the line above
      const to = leftFromBox(area.value, area.selectionStart);
      if (to === null) return;
      e.preventDefault();
      area.setSelectionRange(to, to);
    }
  }

  function onBeforeInput(e) {
    if (broken || applying || e.isComposing || !collapsed()) return;
    const a = e.inputType === 'deleteContentBackward' ? backspaceAction(area.value, area.selectionStart) : e.inputType === 'deleteContentForward' ? deleteAction(area.value, area.selectionStart) : null;
    if (!a) return;
    e.preventDefault();
    apply(a);
  }

  function onInput(e) {
    paint();
    if (broken || applying || e.isComposing) return;
    // "[] " at the start of a line: a box
    if (e.inputType === 'insertText' && e.data === ' ' && collapsed()) {
      const a = autoBox(area.value, area.selectionStart);
      if (a) apply(a);
    }
    // (a text box that grows with its text has a new height now)
    place();
  }

  /* ---- the caret keeps out of a box ---- */

  function snap() {
    if (broken || pressed || document.activeElement !== area || !collapsed()) return;
    const at = area.selectionStart;
    const to = snapCaret(area.value, at);
    if (to !== at) area.setSelectionRange(to, to);
  }

  /* ---- a click on a box ticks it ---- */

  /** The line whose box is under the point, or null. */
  function boxUnder(x, y) {
    if (broken || layer.hidden) return null;
    for (const box of text.querySelectorAll('.lb-box')) {
      const r = box.getClientRects()[0];
      if (!r) continue;
      if (y < r.top - SLOP) break; // (the boxes come top to bottom)
      // (anywhere on its six characters: the box is drawn at their right end)
      if (y <= r.bottom + SLOP && x >= r.left - SLOP && x <= r.right) return Number(box.dataset.l);
    }
    return null;
  }

  function onMousedown(e) {
    pressed = true;
    hit = e.button === 0 && !e.shiftKey ? boxUnder(e.clientX, e.clientY) : null;
    // On a box: the caret stays where it was (and a phone's keyboard stays down)
    if (hit !== null) e.preventDefault();
  }

  function onClick(e) {
    const line = hit;
    hit = null;
    if (line === null || boxUnder(e.clientX, e.clientY) !== line) return;
    const a = toggleBox(area.value, line);
    if (a) apply(a, { keepSelection: true });
  }

  function onMousemove(e) {
    const over = e.buttons === 0 && boxUnder(e.clientX, e.clientY) !== null;
    if (area.classList.contains('lb-over') !== over) area.classList.toggle('lb-over', over);
  }

  const onMouseup = () => {
    pressed = false;
    // (after the browser has set the caret from this click)
    setTimeout(snap, 0);
  };
  const onSelection = () => snap();
  let looking = 0;
  const onLook = () => {
    // (many changes at once, as when a look is applied: one update)
    clearTimeout(looking);
    looking = setTimeout(update, 0);
  };

  /* ---- noticing changes ---- */

  // Setting .value tells no one: this text box says so itself
  const proto = Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value');
  Object.defineProperty(area, 'value', {
    configurable: true,
    enumerable: true,
    get() {
      return proto.get.call(this);
    },
    set(v) {
      proto.set.call(this, v);
      paint();
      place();
    },
  });

  area.addEventListener('keydown', onKeydown);
  area.addEventListener('beforeinput', onBeforeInput);
  area.addEventListener('input', onInput);
  area.addEventListener('scroll', scroll, { passive: true });
  area.addEventListener('mousedown', onMousedown);
  area.addEventListener('click', onClick);
  area.addEventListener('mousemove', onMousemove, { passive: true });
  area.addEventListener('mouseleave', onMousemove, { passive: true });
  area.addEventListener('keyup', snap);
  area.addEventListener('focus', onLook);
  window.addEventListener('mouseup', onMouseup);
  document.addEventListener('selectionchange', onSelection);
  // Another look, light or dark, a font arriving: the type or the color changed
  window.addEventListener('lifeos:skin', onLook);
  document.fonts?.addEventListener?.('loadingdone', onLook);
  const sized = typeof ResizeObserver === 'function' ? new ResizeObserver(() => update()) : null;
  sized?.observe(area);
  const themed = typeof MutationObserver === 'function' ? new MutationObserver(onLook) : null;
  themed?.observe(document.documentElement, { attributes: true });
  // Shown or hidden with the `hidden` attribute (Edit / Preview)
  const shown = typeof MutationObserver === 'function' ? new MutationObserver(() => update()) : null;
  // (never its class: this file changes that itself)
  shown?.observe(area, { attributes: true, attributeFilter: ['hidden'] });

  update();

  return {
    update,
    destroy() {
      area.removeEventListener('keydown', onKeydown);
      area.removeEventListener('beforeinput', onBeforeInput);
      area.removeEventListener('input', onInput);
      area.removeEventListener('scroll', scroll);
      area.removeEventListener('mousedown', onMousedown);
      area.removeEventListener('click', onClick);
      area.removeEventListener('mousemove', onMousemove);
      area.removeEventListener('mouseleave', onMousemove);
      area.removeEventListener('keyup', snap);
      area.removeEventListener('focus', onLook);
      window.removeEventListener('mouseup', onMouseup);
      document.removeEventListener('selectionchange', onSelection);
      window.removeEventListener('lifeos:skin', onLook);
      document.fonts?.removeEventListener?.('loadingdone', onLook);
      sized?.disconnect();
      themed?.disconnect();
      shown?.disconnect();
      clearTimeout(looking);
      delete area.value; // (the text box's own .value again)
      area.classList.remove('lb-on', 'lb-over');
      layer.remove();
    },
  };
}
