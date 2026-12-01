// Phone notifications (Android app only).
// Each game keeps a "plan": what will happen while the app is closed and when
// (a build finishing, a party coming home). When the app goes to the background,
// the plans are turned into notifications the phone delivers on its own; when the
// app comes back, they are cancelled, since the player can see for themselves.
import { store, isNativeApp } from './core.js';

const LN = () => {
  const C = window.Capacitor;
  return isNativeApp() && C.isPluginAvailable && C.isPluginAvailable('LocalNotifications') ? C.Plugins.LocalNotifications : null;
};
export const notifySupported = () => !!LN();
// the Android app is older than notifications
export const notifyNeedsUpdate = () => isNativeApp() && !LN();
export const APK_URL = 'https://github.com/hrkahrig-afk/puzzle-app/releases/download/android-latest/PuzzleBox.apk';

const DEF = { on: false, quiet: true, from: 22, to: 8, cats: {} };
export const notifySettings = () => ({ ...DEF, ...store.get('notify', {}) });
export function setNotify(patch) { store.set('notify', { ...notifySettings(), ...patch }); }
// a game's category switch (games give the default)
export const catOn = (game, cat, def = true) => { const v = notifySettings().cats[`${game}:${cat}`]; return v == null ? def : v; };
export function setCat(game, cat, on) { const s = notifySettings(); setNotify({ cats: { ...s.cats, [`${game}:${cat}`]: on } }); }

// ----- plans -----
// items: [{ at: ms, title, body }]; route: where a tap on the notification goes
export function setPlan(game, plan) { const all = store.get('notifyPlans', {}); all[game] = plan; store.set('notifyPlans', all); }
// games that are open right now refresh their plan before it is used
const flushers = new Set();
export function onFlush(fn) { flushers.add(fn); return () => flushers.delete(fn); }

// move a time out of quiet hours, to when they end
function outOfQuiet(at, s) {
  if (!s.quiet || s.from === s.to) return at;
  const d = new Date(at), hr = d.getHours() + d.getMinutes() / 60;
  const inQuiet = s.from > s.to ? hr >= s.from || hr < s.to : hr >= s.from && hr < s.to;
  if (!inQuiet) return at;
  const e = new Date(at); e.setHours(s.to, 0, 0, 0);
  if (e.getTime() <= at) e.setDate(e.getDate() + 1);
  return e.getTime();
}
const BASE = 4100, MAX = 40, MERGE = 20 * 60e3;
// what would be sent, in order (also shown in Settings)
export function upcoming(now = Date.now()) {
  for (const fn of flushers) { try { fn(); } catch (e) { console.warn('notify flush', e); } }
  const s = notifySettings(), plans = store.get('notifyPlans', {});
  const items = [];
  for (const [game, P] of Object.entries(plans)) {
    for (const it of (P && P.items) || []) {
      if (!(it.at > now + 60e3) || it.at > now + 21 * 86400e3) continue;
      items.push({ ...it, game, name: P.name, route: P.route, at: outOfQuiet(it.at, s) });
    }
  }
  items.sort((a, b) => a.at - b.at);
  // things that land close together become one notification
  const out = [];
  for (const it of items) {
    const g = out[out.length - 1];
    if (g && g.game === it.game && it.at - g.first <= MERGE) { g.lines.push(it); g.at = it.at; } else out.push({ game: it.game, name: it.name, route: it.route, first: it.at, at: it.at, lines: [it] });
  }
  return out.slice(0, MAX).map((g) => (g.lines.length === 1
    ? { at: g.at, title: g.lines[0].title, body: g.lines[0].body, route: g.route }
    : { at: g.at, title: `${g.name}: ${g.lines.length} things need you`, body: g.lines.map((l) => l.title).join(' · '), big: g.lines.map((l) => `${l.title}: ${l.body}`).join('\n'), route: g.route }));
}

function cancelOurs(L) {
  // no awaiting: the app may be paused right after this
  L.cancel({ notifications: Array.from({ length: MAX }, (_, k) => ({ id: BASE + k })) }).catch(() => {});
}
let channelMade = false;
function channel(L) {
  if (channelMade || !L.createChannel) return;
  channelMade = true;
  L.createChannel({ id: 'game', name: 'Game alerts', description: 'Timers and news from your games', importance: 3, visibility: 1 }).catch(() => {});
}
export function scheduleAll() {
  const L = LN(); if (!L) return;
  cancelOurs(L);
  if (!notifySettings().on) return;
  channel(L);
  const list = upcoming();
  if (!list.length) return;
  L.schedule({ notifications: list.map((n, k) => ({
    id: BASE + k, title: n.title, body: n.body, largeBody: n.big || n.body,
    schedule: { at: new Date(n.at), allowWhileIdle: true }, isExactNotification: false,
    channelId: 'game', smallIcon: 'ic_stat_pick', iconColor: '#d08a2e', autoCancel: true, extra: { route: n.route || '' },
  })) }).catch((e) => console.warn('notify schedule', e));
}
// ask the phone for permission and turn notifications on
export async function enableNotify() {
  const L = LN(); if (!L) return 'unsupported';
  try {
    let p = await L.checkPermissions();
    if (p.display !== 'granted') p = await L.requestPermissions();
    if (p.display !== 'granted') return 'denied';
    setNotify({ on: true });
    channel(L);
    return 'on';
  } catch (e) { console.warn('notify permission', e); return 'denied'; }
}
export function disableNotify() { setNotify({ on: false }); const L = LN(); if (L) cancelOurs(L); }

// ----- lifecycle -----
let started = false;
export function startNotify() {
  if (started) return; started = true;
  const L = LN(); if (!L) return;
  const away = () => scheduleAll();
  const back = () => { cancelOurs(L); if (L.removeAllDeliveredNotifications) L.removeAllDeliveredNotifications().catch(() => {}); };
  // Capacitor sends pause/resume as document events; visibility is the fallback
  document.addEventListener('pause', away);
  document.addEventListener('resume', back);
  document.addEventListener('visibilitychange', () => (document.hidden ? away() : back()));
  try { L.addListener('localNotificationActionPerformed', (e) => { const r = e && e.notification && e.notification.extra && e.notification.extra.route; if (r) location.hash = r; }); } catch {}
  back();
}
