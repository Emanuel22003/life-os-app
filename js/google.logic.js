// LIFE/OS — Google Calendar: the pure parts. No DOM, network or storage, so
// tools/tests/google.test.js runs them in JavaScriptCore. js/google.js signs in and fetches;
// Settings (js/features/settings.js) connects it; the calendar and Home show what it brings.
//
// Store value (key 'google', this device only: not synced, not in backups)
//   { accounts: ['me@gmail.com', 'me@work.com'], calendars: [{ id, name, primary, on, account }],
//     events: Event[], from, to, updatedAt, show }
//   accounts: the Google accounts connected here (their addresses), in the order they were added;
//   several can be connected at once (a personal and a work one), each with its own calendars.
//   events are LIFE/OS calendar events (calendar.logic.js), one per Google event, read-only:
//   { id: 'g:…', title, allDay, start, end, startTime, endTime, location, notes, style: 'outline',
//     repeat: null, exdates: [], reminders: [], source: 'google', calendarId, account, link }
//   from / to: the days fetched (inclusive keys); updatedAt: when (ms), 0 = never.
//   normalizeGoogle adds two things worked out from it: connected (any account) and account (the
//   first one's address). A value saved before several accounts could connect
//   ({ connected, account, … }) reads as that one account.
//
// Google sends each date of a repeating event on its own (singleEvents), with times in any time
// zone: they become this computer's local days and times. A timed event that runs past midnight
// becomes its first evening, the whole days between (one all-day span) and its last morning, as
// a LIFE/OS timed event is one day long.

import { dateKey, shiftKey } from './ui.js';
import { isValidKey } from './features/habits.logic.js';
import { formatTime, LAST_MINUTE, TITLE_MAX, LOCATION_MAX } from './features/calendar.logic.js';

export const SCOPE = 'https://www.googleapis.com/auth/calendar.readonly';
export const API = 'https://www.googleapis.com/calendar/v3';
export const GIS_SRC = 'https://accounts.google.com/gsi/client';
// The iPhone app signs in on Google's page (no pop-up window in an app) and trades the code it
// comes back with for the access; see "The iPhone app's sign-in" below
export const AUTH_URL = 'https://accounts.google.com/o/oauth2/v2/auth';
export const TOKEN_URL = 'https://oauth2.googleapis.com/token';
export const REVOKE_URL = 'https://oauth2.googleapis.com/revoke';
// The days fetched around today: last month and the next six
export const BEHIND = 31;
export const AHEAD = 186;
// The most a fetch covers, when a far-off month is shown too
export const MAX_SPAN = 400;
// Older than this, the events are fetched again (when Google's access is still there)
export const STALE_MS = 10 * 60 * 1000;
export const NOTES_MAX = 4000;

export const DEFAULT_GOOGLE = Object.freeze({ connected: false, account: '', accounts: Object.freeze([]), calendars: Object.freeze([]), events: Object.freeze([]), from: null, to: null, updatedAt: 0, show: true });
// An account whose address Google didn't say (it has no main calendar)
export const UNNAMED_ACCOUNT = 'Google account';

const isObject = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);
const line = (v, max) => (typeof v === 'string' ? v.replace(/\s+/g, ' ').trim().slice(0, max) : '');

/** The stored value in its documented shape (anything else: not connected). */
export function normalizeGoogle(raw) {
  if (!isObject(raw)) return { ...DEFAULT_GOOGLE };
  const listed = Array.isArray(raw.accounts) ? raw.accounts.filter((a) => typeof a === 'string' && a) : raw.connected === true ? [typeof raw.account === 'string' && raw.account ? raw.account : UNNAMED_ACCOUNT] : [];
  const accounts = [...new Set(listed)];
  const first = accounts[0] ?? '';
  const of = (x) => (accounts.includes(x.account) ? x.account : first);
  const calendars = Array.isArray(raw.calendars)
    ? raw.calendars
        .filter((c) => isObject(c) && typeof c.id === 'string' && c.id)
        .map((c) => ({ id: c.id, name: line(c.name, TITLE_MAX) || c.id, primary: c.primary === true, on: c.on !== false, account: of(c) }))
    : [];
  const events = Array.isArray(raw.events)
    ? raw.events.filter((e) => isObject(e) && typeof e.id === 'string' && e.source === 'google' && isValidKey(e.start)).map((e) => (e.account === of(e) ? e : { ...e, account: of(e) }))
    : [];
  return {
    connected: accounts.length > 0,
    account: first,
    accounts,
    calendars: accounts.length ? calendars : [],
    events: accounts.length ? events : [],
    from: isValidKey(raw.from) ? raw.from : null,
    to: isValidKey(raw.to) ? raw.to : null,
    updatedAt: Number.isFinite(raw.updatedAt) ? raw.updatedAt : 0,
    show: raw.show !== false,
  };
}

/* ---- Accounts ---- */

// What is saved of a state (connected and account are worked out again when it is read)
const saved = (s) => ({ accounts: s.accounts, calendars: s.calendars, events: s.events, from: s.from, to: s.to, updatedAt: s.updatedAt, show: s.show });
// Calendars in the order of their accounts (each account's own order kept)
const byAccount = (accounts, calendars) => accounts.flatMap((a) => calendars.filter((c) => c.account === a));

/** `state` with an account connected (added last, or its calendars replaced when it was there). */
export function withAccount(state, account, calendars) {
  const accounts = state.accounts.includes(account) ? state.accounts : [...state.accounts, account];
  return { ...saved(state), accounts, calendars: byAccount(accounts, [...state.calendars.filter((c) => c.account !== account), ...calendars]) };
}

/** `state` without an account: its calendars and events go too. The last one leaves nothing. */
export function withoutAccount(state, account) {
  const accounts = state.accounts.filter((a) => a !== account);
  if (!accounts.length) return { ...saved(DEFAULT_GOOGLE), accounts: [], calendars: [], events: [], show: state.show };
  return { ...saved(state), accounts, calendars: state.calendars.filter((c) => c.account !== account), events: state.events.filter((e) => e.account !== account) };
}

/**
 * `state` after a fetch: each fetched account ({ account, calendars, events }) replaces what was
 * there of it, the others keep what they had (an account waiting for its sign-in still shows its
 * events). An account disconnected meanwhile is left out. null when nothing of it applies.
 */
export function withFetched(state, fetched, win, now = Date.now()) {
  const got = (fetched ?? []).filter((f) => state.accounts.includes(f.account));
  if (!got.length) return null;
  const names = new Set(got.map((f) => f.account));
  return {
    ...saved(state),
    calendars: byAccount(state.accounts, [...state.calendars.filter((c) => !names.has(c.account)), ...got.flatMap((f) => f.calendars)]),
    events: [...state.events.filter((e) => !names.has(e.account)), ...got.flatMap((f) => f.events)],
    from: win.from,
    to: win.to,
    updatedAt: now,
  };
}

/** `state` with one calendar of one account shown or hidden. */
export function withCalendarOn(state, account, id, on) {
  return { ...saved(state), calendars: state.calendars.map((c) => (c.account === account && c.id === id ? { ...c, on: !!on } : c)) };
}

/* ---- Calendars ---- */

/**
 * One account's calendars from Google's calendarList, primary first, then by name. Each keeps the
 * choice made here before (`prev`: the calendars saved, of any account); a new one shows when it
 * is the primary one or ticked in Google Calendar itself.
 */
export function calendarsFrom(items, prev = [], account = '') {
  const was = new Map((prev ?? []).filter((c) => (c.account ?? '') === account).map((c) => [c.id, c.on]));
  return (Array.isArray(items) ? items : [])
    .filter((c) => isObject(c) && typeof c.id === 'string' && c.id && c.deleted !== true)
    .map((c) => ({
      id: c.id,
      name: line(c.summaryOverride, TITLE_MAX) || line(c.summary, TITLE_MAX) || c.id,
      primary: c.primary === true,
      on: was.has(c.id) ? was.get(c.id) !== false : c.primary === true || c.selected === true,
      account,
    }))
    .sort((a, b) => Number(b.primary) - Number(a.primary) || a.name.localeCompare(b.name));
}

/** The account's address: its primary calendar's id (Google names it after the address). Google's own list items work too. */
export function accountOf(calendars) {
  return calendars.find((c) => c.primary)?.id ?? '';
}

/* ---- Events ---- */

/** A short, stable tag for a calendar id (ids are addresses: no '@' in event ids). */
export function calendarTag(id) {
  let h = 5381;
  for (let i = 0; i < id.length; i++) h = ((h * 33) ^ id.charCodeAt(i)) >>> 0;
  return h.toString(36);
}

/** Google's description as plain text: its HTML (line breaks, links, entities) taken out. */
export function plainText(html) {
  if (typeof html !== 'string' || !html) return '';
  const text = html
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/(p|div|li|h\d)>/gi, '\n')
    .replace(/<li[^>]*>/gi, '• ')
    .replace(/<[^>]+>/g, '')
    .replace(/&nbsp;/g, ' ')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&amp;/g, '&')
    .replace(/[ \t]+\n/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
  return text.slice(0, NOTES_MAX);
}

/** The event's page in Google Calendar, when it is one (nothing else is linked). */
export function safeLink(url) {
  return typeof url === 'string' && /^https:\/\/(www|calendar)\.google\.com\/[^\s"<>]*$/.test(url) ? url : '';
}

/** A moment as this computer's local day and minute of the day. */
function localParts(date) {
  return { key: dateKey(date), min: date.getHours() * 60 + date.getMinutes() };
}

/**
 * One Google event (an events.list item) as LIFE/OS calendar events: none (cancelled, declined,
 * a working-location note, unreadable), one, or the pieces of a timed event that runs past
 * midnight. `cal` = { id } of the calendar it came from.
 */
export function eventsFrom(item, cal) {
  if (!isObject(item) || typeof item.id !== 'string' || !isObject(item.start) || !isObject(item.end)) return [];
  if (item.status === 'cancelled' || item.eventType === 'workingLocation') return [];
  if (Array.isArray(item.attendees) && item.attendees.some((a) => isObject(a) && a.self === true && a.responseStatus === 'declined')) return [];
  const base = {
    title: line(item.summary, TITLE_MAX) || '(No title)',
    location: line(item.location, LOCATION_MAX),
    notes: plainText(item.description),
    style: 'outline',
    repeat: null,
    exdates: [],
    reminders: [],
    createdAt: 0,
    updatedAt: 0,
    source: 'google',
    calendarId: cal.id,
    account: cal.account ?? '',
    link: safeLink(item.htmlLink),
    recurring: typeof item.recurringEventId === 'string',
  };
  const id = `g:${calendarTag(cal.id)}:${item.id}`;
  const allDay = (start, end, part = '') => ({ ...base, id: id + part, allDay: true, start, end: end > start ? end : start, startTime: null, endTime: null });
  const timed = (day, from, to, part = '') => ({ ...base, id: id + part, allDay: false, start: day, end: day, startTime: formatTime(from), endTime: formatTime(Math.max(from + 1, to)) });

  if (isValidKey(item.start.date)) {
    // All day: Google's end date is the day after
    const end = isValidKey(item.end.date) ? shiftKey(item.end.date, -1) : item.start.date;
    return [allDay(item.start.date, end)];
  }
  const s = new Date(item.start.dateTime);
  let e = new Date(item.end.dateTime);
  if (Number.isNaN(s.getTime())) return [];
  if (Number.isNaN(e.getTime()) || e <= s) e = new Date(s.getTime() + 60000);
  const a = localParts(s);
  const b = localParts(e);
  const startMin = Math.min(a.min, LAST_MINUTE - 1);
  if (a.key === b.key) return [timed(a.key, startMin, b.min)];
  // Ends at midnight: it belongs to the day it started
  if (b.min === 0 && shiftKey(a.key, 1) === b.key) return [timed(a.key, startMin, LAST_MINUTE)];
  const out = [];
  // The whole days between: from the day after it starts (the start day itself at 00:00) to the day before it ends
  const lastFull = shiftKey(b.key, -1);
  const firstFull = a.min === 0 ? a.key : shiftKey(a.key, 1);
  if (a.min > 0) out.push(timed(a.key, startMin, LAST_MINUTE, '#1'));
  if (firstFull <= lastFull) out.push(allDay(firstFull, lastFull, '#2'));
  if (b.min > 0) out.push(timed(b.key, 0, b.min, '#3'));
  return out;
}

/**
 * Every event of the calendars ticked here, in the store's order. A calendar two connected
 * accounts both hold (one shared with the other, or the same holidays) shows its events once.
 */
export function shownEvents(state) {
  const key = (account, id) => `${account}\n${id}`;
  const on = new Set(state.calendars.filter((c) => c.on).map((c) => key(c.account, c.id)));
  const seen = new Set();
  return state.events.filter((e) => {
    if (!on.has(key(e.account, e.calendarId)) || seen.has(e.id)) return false;
    seen.add(e.id);
    return true;
  });
}

/* ---- What to fetch, and when ---- */

/** The days fetched around `today`. */
export function windowAround(today) {
  return { from: shiftKey(today, -BEHIND), to: shiftKey(today, AHEAD) };
}

/** True when the fetched days hold [from, to]. */
export function covers(state, from, to) {
  return !!state.from && !!state.to && state.from <= from && state.to >= to;
}

/**
 * The days the next fetch covers: the usual months around today, stretched to a period being
 * looked at (`range` { from, to }, e.g. a month the calendar shows). A period far from today is
 * fetched with a month on each side instead, so one fetch never covers more than MAX_SPAN days.
 */
export function windowFor(today, range = null) {
  const usual = windowAround(today);
  if (!range || !isValidKey(range.from) || !isValidKey(range.to)) return usual;
  const from = range.from < usual.from ? range.from : usual.from;
  const to = range.to > usual.to ? range.to : usual.to;
  if (daysApart(from, to) <= MAX_SPAN) return { from, to };
  return { from: shiftKey(range.from, -BEHIND), to: shiftKey(range.to, BEHIND) };
}

function daysApart(a, b) {
  const [y1, m1, d1] = a.split('-').map(Number);
  const [y2, m2, d2] = b.split('-').map(Number);
  return Math.round((Date.UTC(y2, m2 - 1, d2) - Date.UTC(y1, m1 - 1, d1)) / 86400000);
}

/** The start of a local day as Google wants it (RFC 3339, in UTC). */
export function dayStartIso(key) {
  const [y, m, d] = key.split('-').map(Number);
  return new Date(y, m - 1, d).toISOString();
}

/** True when the events are older than STALE_MS (or were never fetched). */
export function isStale(state, now = Date.now()) {
  return !state.updatedAt || now - state.updatedAt > STALE_MS;
}

/* ---- Words ---- */

/* ---- The iPhone app's sign-in ---- */
// A web page gets Google's pop-up window (js/google.js, Google's own script). An app can't: Google
// refuses to sign in inside an app's own web view. So the app opens Google's page in the phone's
// browser sheet with its own client ID (an "iOS" client: no secret exists for it), and Google
// sends the person back to the app through an address only this app answers
// ('com.googleusercontent.apps.<id>:/oauth2redirect') with a one-time code. The code is traded for
// the access together with a secret made for this one sign-in (PKCE), so a code read on the way
// is worth nothing.

const ID_TAIL = '.apps.googleusercontent.com';

/** A Google client ID ('1234-abc.apps.googleusercontent.com'). */
export const isClientId = (id) => typeof id === 'string' && /^[A-Za-z0-9_-]+\.apps\.googleusercontent\.com$/.test(id);

/** The address scheme Google returns to for an iOS client ('com.googleusercontent.apps.1234-abc'); '' without one. */
export const appScheme = (id) => (isClientId(id) ? `com.googleusercontent.apps.${id.slice(0, -ID_TAIL.length)}` : '');

/** Where Google sends the person back to: '<scheme>:/oauth2redirect'. */
export const appRedirect = (id) => (appScheme(id) ? `${appScheme(id)}:/oauth2redirect` : '');

const B64 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';

/** Bytes as base64url text without padding (what PKCE asks for). */
export function base64Url(bytes) {
  let out = '';
  for (let i = 0; i < bytes.length; i += 3) {
    const n = (bytes[i] << 16) | ((bytes[i + 1] ?? 0) << 8) | (bytes[i + 2] ?? 0);
    out += B64[(n >> 18) & 63] + B64[(n >> 12) & 63];
    if (i + 1 < bytes.length) out += B64[(n >> 6) & 63];
    if (i + 2 < bytes.length) out += B64[n & 63];
  }
  return out;
}

const query = (params) =>
  Object.entries(params)
    .filter(([, v]) => v !== undefined && v !== null && v !== '')
    .map(([k, v]) => `${encodeURIComponent(k)}=${encodeURIComponent(String(v))}`)
    .join('&');

/** A form body ('a=1&b=two%20words') from an object; empty values are left out. */
export const formBody = query;

/**
 * Google's sign-in page for the app. challenge: base64Url(SHA-256(verifier)); state: a random
 * text that must come back unchanged; ask: show the account chooser; hint: the account to offer.
 */
export function signInUrl({ clientId, challenge, state, ask = false, hint = '' }) {
  return `${AUTH_URL}?${query({
    client_id: clientId,
    redirect_uri: appRedirect(clientId),
    response_type: 'code',
    scope: SCOPE,
    code_challenge: challenge,
    code_challenge_method: 'S256',
    state,
    prompt: ask ? 'select_account' : '',
    login_hint: hint,
  })}`;
}

/**
 * What Google sent the app back with: { code } | { error: 'access_denied' | 'auth' }, or null
 * when `url` isn't this sign-in's (another link opened the app, or the state doesn't match).
 */
export function readRedirect(url, { clientId, state }) {
  const redirect = appRedirect(clientId);
  if (!redirect || typeof url !== 'string' || !state) return null;
  const at = url.search(/[?#]/);
  const head = at < 0 ? url : url.slice(0, at);
  // (iOS may hand the address back as '<scheme>:/oauth2redirect' or '<scheme>://oauth2redirect')
  if (head.toLowerCase().replace(':///', ':/').replace('://', ':/') !== redirect.toLowerCase()) return null;
  const params = {};
  for (const part of (at < 0 ? '' : url.slice(at + 1)).split(/[&#?]/)) {
    const eq = part.indexOf('=');
    if (eq <= 0) continue;
    try {
      params[decodeURIComponent(part.slice(0, eq))] = decodeURIComponent(part.slice(eq + 1).replace(/\+/g, ' '));
    } catch {
      // (a broken escape: that part is skipped)
    }
  }
  if (params.state !== state) return null;
  if (params.error) return { error: params.error === 'access_denied' ? 'access_denied' : 'auth' };
  return params.code ? { code: params.code } : { error: 'auth' };
}

/** Google's "scope" answer includes the calendars (it lists what was given, space-separated). */
export const hasScope = (scope) => typeof scope === 'string' && scope.split(/\s+/).includes(SCOPE);

/**
 * Google's answer to a code or a renewal as { value, until (ms), refresh ('' when none came) },
 * or null when it holds no access. The access is used until two minutes before it runs out.
 */
export function tokenFrom(resp, now = Date.now()) {
  if (!isObject(resp) || typeof resp.access_token !== 'string' || !resp.access_token) return null;
  const secs = Number(resp.expires_in);
  return {
    value: resp.access_token,
    until: now + Math.max(60, (Number.isFinite(secs) && secs > 0 ? secs : 3600) - 120) * 1000,
    refresh: typeof resp.refresh_token === 'string' ? resp.refresh_token : '',
  };
}

/** "Updated 5 min ago" / "Updated at 14:05" / "Not updated yet". */
export function updatedText(updatedAt, now = Date.now()) {
  if (!updatedAt) return 'Not updated yet';
  const mins = Math.floor((now - updatedAt) / 60000);
  if (mins < 1) return 'Updated just now';
  if (mins < 60) return `Updated ${mins} min ago`;
  const d = new Date(updatedAt);
  const time = `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
  return dateKey(d) === dateKey(new Date(now)) ? `Updated at ${time}` : `Updated ${dateKey(d)} ${time}`;
}

/** What went wrong, in words, from an error's code (js/google.js sets them). */
export const PROBLEMS = Object.freeze({
  popup_failed_to_open: 'The browser blocked Google’s window. Press the button again.',
  popup_closed: 'Google’s window was closed before it finished.',
  access_denied: 'Google wasn’t given access to the calendar.',
  scope: 'Tick “See your calendars” in Google’s window, so LIFE/OS can read them.',
  offline: 'Couldn’t reach Google. Are you online?',
  auth: 'Google asks you to sign in again.',
  http: 'Google didn’t answer as expected. Try again in a moment.',
});

export const problemText = (code) => PROBLEMS[code] ?? PROBLEMS.http;
