// LIFE/OS — Google Calendar: the connection (read-only). Off until someone presses Connect in
// Settings → Google Calendar; nothing here talks to Google before that. The pure parts are in
// google.logic.js.
//
// - Several Google accounts can be connected at once (a personal and a work one): each has its
//   own access and its own calendars, and their events show together. Add account in Settings
//   connects the next one; Disconnect there removes one.
// - Sign-in in the iPhone app (js/native.js isNative): Google refuses its pop-up window inside an
//   app, so Google's page opens in the phone's browser sheet and returns to the app with a code
//   (google.logic.js "The iPhone app's sign-in"). Google gives an app a renewal key with it: one
//   per account, kept on the phone ('lifeos:google:token': not a store, so never synced or in a
//   backup), renews the access without asking again. Disconnect hands it back to Google and
//   removes it.
// - Sign-in on the web: Google's own script (accounts.google.com/gsi/client) opens Google's window and
//   hands back an access token for "See your calendars". It loads on Connect, and on later starts
//   once connected (so a tap can open Google's window at once).
// - The token lasts about an hour and lives in memory only, never in storage. When it has run
//   out, a tap gets a new one (Refresh on the calendar, or opening the Calendar page): Google's
//   window opens and closes by itself once access was given. Without a tap a browser blocks the
//   window, so the calendar then offers Refresh and shows the events it has. A browser opens one
//   window per tap, so with two accounts run out, each Refresh renews one of them.
// - Events are read with Google's Calendar API straight from this browser (www.googleapis.com),
//   for the months around today and any period the calendar shows, and saved in the store
//   'google' on this device only: not synced, not in backups (Delete all my data clears it).
// - Disconnect revokes the token (when there is one) and forgets everything here.
//
// API
//   googleReady()                  a client ID is set (js/google.config.js)
//   googleState()                  the normalized store value
//   googleEvents()                 the events to show (connected, shown, calendars ticked)
//   googleEvent(id)                one of them, or null
//   googleStatus()                 { state: 'idle' | 'busy' | 'signin' | 'error', problem }
//   subscribeGoogle(fn)            fn() after any change (store or status) -> unsubscribe
//   googleWaiting()                the accounts whose access ran out and need a tap (addresses)
//   connectGoogle()                from a tap: sign in to one more account, then fetch -> true when it connected
//   refreshGoogle({ tap, range })  fetch again (tap: may open Google's window) -> boolean
//   wantGoogle(range)              a page shows `range`: fetch when stale or not covered
//   setGoogleShown(on) / setCalendarOn(account, id, on)
//   disconnectGoogle(account)      one account, or every one without an address
//   startGoogle()                  at start-up (js/app.js): keeps the events fresh while open

import { createStore } from './store.js';
import { todayKey, shiftKey } from './ui.js';
import { GOOGLE_CLIENT_ID, GOOGLE_IOS_CLIENT_ID } from './google.config.js';
import * as G from './google.logic.js';
import { isNative } from './native.js';

// The iPhone app: the phone's browser sheet (Google's page) and the link that returns to the app
const BR = isNative ? globalThis.Capacitor?.Plugins?.Browser ?? null : null;
const APP = isNative ? globalThis.Capacitor?.Plugins?.App ?? null : null;
const CLIENT_ID = isNative ? GOOGLE_IOS_CLIENT_ID : GOOGLE_CLIENT_ID;
// The app's renewal keys from Google, { account: key } (this phone only; "Delete all my data" removes them too)
const REFRESH_KEY = 'lifeos:google:token';

export const googleStore = createStore('google', G.DEFAULT_GOOGLE);

const tokens = new Map(); // account -> { value, until }
let client = null;
let pending = null;
let gis = null;
let busy = null;
let waiting = []; // accounts whose access ran out and couldn't be renewed without a tap
let status = { state: 'idle', problem: null };
const statusSubs = new Set();
let memo = { raw: null, state: null, shown: null };

export const googleReady = () => G.isClientId(CLIENT_ID) && (!isNative || (!!BR && !!APP));

export function googleState() {
  const raw = googleStore.get();
  if (raw !== memo.raw) memo = { raw, state: G.normalizeGoogle(raw), shown: null };
  return memo.state;
}

export function googleEvents() {
  const s = googleState();
  if (!s.connected || !s.show) return [];
  if (!memo.shown) memo.shown = G.shownEvents(s);
  return memo.shown;
}

export function googleEvent(id) {
  return googleState().events.find((e) => e.id === id) ?? null;
}

export const googleStatus = () => status;

export const googleWaiting = () => waiting;

export function subscribeGoogle(fn) {
  const off = googleStore.subscribe(() => fn());
  statusSubs.add(fn);
  return () => {
    off();
    statusSubs.delete(fn);
  };
}

function setStatus(state, problem = null, wait = waiting) {
  if (status.state === state && status.problem === problem && wait.join('\n') === waiting.join('\n')) return;
  status = { state, problem };
  waiting = wait;
  statusSubs.forEach((fn) => {
    try {
      fn();
    } catch (err) {
      console.error('[google] subscriber failed', err);
    }
  });
}

const fail = (code) => Object.assign(new Error(code), { code });

const tokenValid = (account) => {
  const t = tokens.get(account);
  return !!t && Date.now() < t.until;
};

/* ---- Sign-in on the web ---- */

function loadGis() {
  if (window.google?.accounts?.oauth2) return Promise.resolve();
  if (!gis) {
    gis = new Promise((resolve, reject) => {
      const s = document.createElement('script');
      s.src = G.GIS_SRC;
      s.async = true;
      s.onload = () => (window.google?.accounts?.oauth2 ? resolve() : reject(fail('offline')));
      s.onerror = () => {
        gis = null;
        s.remove();
        reject(fail('offline'));
      };
      document.head.append(s);
    });
  }
  return gis;
}

/** Google's window for an access. ask: choose an account and give access; hint: the account wanted. -> { value, until, refresh: '' } */
function requestToken({ ask = false, hint = '' } = {}) {
  return new Promise((resolve, reject) => {
    pending?.reject(fail('popup_closed'));
    pending = { resolve, reject };
    const oauth = window.google.accounts.oauth2;
    if (!client) {
      client = oauth.initTokenClient({
        client_id: CLIENT_ID,
        scope: G.SCOPE,
        callback: (resp) => {
          const p = pending;
          pending = null;
          if (!resp || resp.error) return p?.reject(fail(resp?.error === 'access_denied' ? 'access_denied' : 'auth'));
          if (!oauth.hasGrantedAllScopes(resp, G.SCOPE)) return p?.reject(fail('scope'));
          const got = G.tokenFrom(resp);
          return got ? p?.resolve(got) : p?.reject(fail('auth'));
        },
        error_callback: (err) => {
          const p = pending;
          pending = null;
          p?.reject(fail(err?.type === 'popup_failed_to_open' ? 'popup_failed_to_open' : 'popup_closed'));
        },
      });
    }
    client.requestAccessToken({ prompt: ask ? 'select_account' : '', ...(hint && !ask ? { login_hint: hint } : {}) });
  });
}

/* ---- Sign-in in the iPhone app ---- */

function readRefresh() {
  try {
    const keys = JSON.parse(localStorage.getItem(REFRESH_KEY) || '{}');
    return keys && typeof keys === 'object' && !Array.isArray(keys) ? keys : {};
  } catch {
    return {};
  }
}

/** Keep (or with '' forget) one account's renewal key. */
function writeRefresh(account, value) {
  try {
    const keys = readRefresh();
    if (value) keys[account] = value;
    else delete keys[account];
    if (Object.keys(keys).length) localStorage.setItem(REFRESH_KEY, JSON.stringify(keys));
    else localStorage.removeItem(REFRESH_KEY);
  } catch {
    // (asked again next time)
  }
}

const hasRefresh = (account) => typeof readRefresh()[account] === 'string';

/** Google's token address: its answer, or null when Google says the code or key is no longer good. */
async function tokenCall(params) {
  let res;
  try {
    res = await fetch(G.TOKEN_URL, { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: G.formBody({ ...params, client_id: CLIENT_ID }), cache: 'no-store' });
  } catch {
    throw fail('offline');
  }
  let body = null;
  try {
    body = await res.json();
  } catch {
    // (no readable answer)
  }
  if (res.ok && body) return body;
  if (res.status === 400 || res.status === 401) return null;
  throw fail('http');
}

/** A new access for `account` from its renewal key, without asking anyone. -> true when there is one now */
async function renewNative(account) {
  const refresh = readRefresh()[account];
  if (typeof refresh !== 'string' || !refresh) return false;
  const got = G.tokenFrom(await tokenCall({ grant_type: 'refresh_token', refresh_token: refresh }));
  if (!got) {
    // Taken back in the Google Account, or run out (a test app's keys last a week)
    writeRefresh(account, '');
    return false;
  }
  tokens.set(account, { value: got.value, until: got.until });
  if (got.refresh) writeRefresh(account, got.refresh);
  return true;
}

const randomText = (bytes) => G.base64Url(crypto.getRandomValues(new Uint8Array(bytes)));

/** Google's page in the phone's browser sheet, then the code it returns with becomes the access. -> { value, until, refresh } */
async function signInNative({ ask = false, hint = '' } = {}) {
  const verifier = randomText(48);
  const state = randomText(18);
  const challenge = G.base64Url(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(verifier))));
  const url = G.signInUrl({ clientId: CLIENT_ID, challenge, state, ask, hint: ask ? '' : hint });
  const back = await new Promise((resolve, reject) => {
    pending?.reject(fail('popup_closed'));
    let done = false;
    const handles = [];
    const finish = (settle, value) => {
      if (done) return;
      done = true;
      pending = null;
      handles.forEach((h) => Promise.resolve(h).then((x) => x?.remove?.()).catch(() => {}));
      settle(value);
    };
    pending = { reject: (err) => finish(reject, err) };
    handles.push(
      APP.addListener('appUrlOpen', (e) => {
        const answer = G.readRedirect(e?.url, { clientId: CLIENT_ID, state });
        if (!answer) return;
        BR.close().catch(() => {});
        finish(resolve, answer);
      }),
      // Done pressed on Google's page (a moment's wait: the link back may arrive just after)
      BR.addListener('browserFinished', () => setTimeout(() => finish(reject, fail('popup_closed')), 400)),
    );
    BR.open({ url }).catch(() => finish(reject, fail('popup_failed_to_open')));
  });
  if (back.error) throw fail(back.error);
  const resp = await tokenCall({ grant_type: 'authorization_code', code: back.code, code_verifier: verifier, redirect_uri: G.appRedirect(CLIENT_ID) });
  const got = G.tokenFrom(resp);
  if (!got) throw fail('auth');
  if (!G.hasScope(resp.scope)) throw fail('scope');
  return got;
}

/** Google asks the person (its window on the web, its page in the app). -> { value, until, refresh } */
async function signIn(opts) {
  if (isNative) return signInNative(opts);
  await loadGis();
  return requestToken(opts);
}

/** Keep what a sign-in or renewal gave for `account`. */
function keep(account, got) {
  tokens.set(account, { value: got.value, until: got.until });
  if (isNative && got.refresh) writeRefresh(account, got.refresh);
}

/** Give an access (and in the app its renewal key) back to Google. */
function revoke(account) {
  const value = tokens.get(account)?.value;
  tokens.delete(account);
  if (isNative) {
    // Handing back the renewal key takes the access with it
    const key = readRefresh()[account] || value;
    writeRefresh(account, '');
    if (key) fetch(G.REVOKE_URL, { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: G.formBody({ token: key }) }).catch(() => {});
  } else if (value && window.google?.accounts?.oauth2) {
    try {
      window.google.accounts.oauth2.revoke(value, () => {});
    } catch {}
  }
}

/* ---- Google's Calendar API ---- */

async function api(value, path, params) {
  const url = new URL(G.API + path);
  for (const [k, v] of Object.entries(params)) if (v !== undefined && v !== null) url.searchParams.set(k, String(v));
  let res;
  try {
    res = await fetch(url, { headers: { Authorization: `Bearer ${value}` }, cache: 'no-store' });
  } catch {
    throw fail('offline');
  }
  if (res.status === 401) throw fail('auth');
  if (!res.ok) throw fail('http');
  return res.json();
}

/** Every page of a list (at most 20 pages). */
async function listAll(value, path, params) {
  const items = [];
  let pageToken;
  for (let i = 0; i < 20; i++) {
    const page = await api(value, path, { ...params, pageToken });
    if (Array.isArray(page.items)) items.push(...page.items);
    pageToken = page.nextPageToken;
    if (!pageToken) break;
  }
  return items;
}

const calendarList = (value) => listAll(value, '/users/me/calendarList', { minAccessRole: 'freeBusyReader', maxResults: 250 });

/* ---- Fetching ---- */

/** One account's calendars and its events for the window. -> { account, calendars, events } */
async function fetchAccount(account, win) {
  const { value } = tokens.get(account);
  const items = await calendarList(value);
  // Google's window may hand back another account than the one asked for: nothing of it is taken
  const whose = G.accountOf(items);
  if (whose && whose !== account && account !== G.UNNAMED_ACCOUNT) {
    tokens.delete(account);
    throw fail('auth');
  }
  const calendars = G.calendarsFrom(items, googleState().calendars, account);
  const lists = await Promise.all(
    calendars
      .filter((c) => c.on)
      .map((c) =>
        listAll(value, `/calendars/${encodeURIComponent(c.id)}/events`, {
          timeMin: G.dayStartIso(win.from),
          timeMax: G.dayStartIso(shiftKey(win.to, 1)),
          singleEvents: true,
          orderBy: 'startTime',
          maxResults: 2500,
        }).then((evs) => evs.flatMap((item) => G.eventsFrom(item, c))),
      ),
  );
  return { account, calendars, events: lists.flat() };
}

/** Connect / Add account (a tap): Google asks which account, and it joins the connected ones. -> its address */
async function addAccount() {
  const got = await signIn({ ask: true });
  const items = await calendarList(got.value);
  const account = G.accountOf(items) || G.UNNAMED_ACCOUNT;
  keep(account, got);
  const st = googleState();
  googleStore.set(G.withAccount(st, account, G.calendarsFrom(items, st.calendars, account)));
  return account;
}

/**
 * Fetch again. tap: this runs from a tap (or just after one), so Google's window may open for a
 * new access; without one, an account whose access ran out waits (googleWaiting, the 'signin'
 * status, the calendar's Refresh) and keeps showing the events it has. add: connect one more
 * account first. -> true when something was fetched (with add: when that account connected).
 */
export function refreshGoogle({ tap = false, range = null, add = false } = {}) {
  if (!googleReady() || (!googleState().connected && !add)) return Promise.resolve(false);
  if (busy) return busy;
  busy = (async () => {
    setStatus('busy');
    let added = null;
    try {
      const canAsk = tap || navigator.userActivation?.isActive === true;
      // One of Google's windows per tap: a browser blocks a second one
      let asked = false;
      if (add) {
        asked = true;
        added = await addAccount();
      }
      const wait = [];
      let problem = null;
      for (const account of googleState().accounts) {
        if (tokenValid(account)) continue;
        // The iPhone app renews its access by itself; only a lost key needs Google's page
        if (isNative && (await renewNative(account))) continue;
        if (!canAsk || asked) {
          wait.push(account);
          continue;
        }
        asked = true;
        try {
          keep(account, await signIn({ hint: account }));
        } catch (err) {
          if (err?.code === 'offline' || err?.code === 'http') throw err;
          problem = err?.code ?? 'auth';
          wait.push(account);
        }
      }
      const win = G.windowFor(todayKey(), range);
      const fetched = (
        await Promise.all(
          googleState()
            .accounts.filter(tokenValid)
            .map((account) =>
              fetchAccount(account, win).catch((err) => {
                if (err?.code !== 'auth') throw err;
                tokens.delete(account);
                if (!wait.includes(account)) wait.push(account);
                return null;
              }),
            ),
        )
      ).filter(Boolean);
      // (an account disconnected meanwhile, in another window or with Disconnect, is left out)
      const next = G.withFetched(googleState(), fetched, win);
      if (next) googleStore.set(next);
      const left = wait.filter((a) => googleState().accounts.includes(a));
      setStatus(left.length ? 'signin' : 'idle', left.length ? problem : null, left);
      return add ? fetched.some((f) => f.account === added) : fetched.length > 0;
    } catch (err) {
      const code = err?.code ?? 'http';
      if (code !== 'http' && code !== 'offline') console.info('[google]', code);
      else console.warn('[google] fetch failed', err);
      // One more account wasn't added (Google's window closed, access not given): the connected ones are as they were
      if (add && added === null && googleState().connected && ['popup_closed', 'popup_failed_to_open', 'access_denied', 'scope'].includes(code)) {
        setStatus(waiting.length ? 'signin' : 'idle', code);
        return false;
      }
      setStatus(code === 'auth' || code === 'popup_closed' || code === 'popup_failed_to_open' ? 'signin' : 'error', code);
      return false;
    } finally {
      busy = null;
    }
  })();
  return busy;
}

/** Settings → Connect / Add account (a tap): Google asks which account and for access, then a fetch. */
export function connectGoogle() {
  if (!googleReady()) return Promise.resolve(false);
  return refreshGoogle({ tap: true, add: true });
}

/** A page shows `range` ({ from, to }): fetch when the events are stale or don't cover it. */
export function wantGoogle(range = null) {
  const s = googleState();
  if (!s.connected || !googleReady() || busy) return;
  const outside = range && !G.covers(s, range.from, range.to);
  if (!outside && !G.isStale(s)) return;
  // No access left and no tap: say so (Refresh) rather than asking again on every redraw
  const can = s.accounts.some((a) => tokenValid(a) || (isNative && hasRefresh(a)));
  if (!can && status.state === 'signin' && !navigator.userActivation?.isActive) return;
  refreshGoogle({ range }).catch(() => {});
}

export function setGoogleShown(on) {
  const s = googleState();
  if (s.show === !!on) return false;
  googleStore.set({ ...googleStore.get(), show: !!on });
  return true;
}

/** Show or hide one calendar of an account; one shown for the first time is fetched (this is a tap). */
export function setCalendarOn(account, id, on) {
  const s = googleState();
  googleStore.set(G.withCalendarOn(s, account, id, on));
  if (on && !s.events.some((e) => e.account === account && e.calendarId === id)) refreshGoogle({ tap: true }).catch(() => {});
}

/**
 * Forget an account here (every account without an address), and give its access back to Google
 * when this window has it.
 */
export function disconnectGoogle(account = null) {
  const s = googleState();
  const going = account ? s.accounts.filter((a) => a === account) : s.accounts;
  pending?.reject(fail('popup_closed'));
  pending = null;
  going.forEach(revoke);
  googleStore.set(going.reduce((st, a) => G.normalizeGoogle(G.withoutAccount(st, a)), s));
  const left = waiting.filter((a) => !going.includes(a));
  setStatus(left.length ? 'signin' : 'idle', null, left);
}

/** At start-up: once connected, Google's script loads (for taps later) and the events stay fresh. */
export function startGoogle() {
  const tick = () => {
    const s = googleState();
    if (!s.connected || !googleReady() || document.hidden) return;
    if (isNative) {
      if (G.isStale(s) && s.accounts.some((a) => tokenValid(a) || hasRefresh(a))) refreshGoogle().catch(() => {});
      return;
    }
    loadGis().catch(() => {});
    if (G.isStale(s) && s.accounts.some(tokenValid)) refreshGoogle().catch(() => {});
  };
  tick();
  setInterval(tick, 60 * 1000);
  document.addEventListener('visibilitychange', tick);
  googleStore.subscribe(() => {
    if (!isNative && googleState().connected) loadGis().catch(() => {});
  });
}
