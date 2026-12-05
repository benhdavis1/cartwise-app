// Clip-all, run inside the shopper's own signed-in store page on their phone.
// Cartwise never sees or stores a password: the shopper signs in on the store's own page
// in the in-app browser, and clipping presses the page's own Clip buttons, at a human pace,
// only when the shopper taps Clip all.
import { chainByKey, type ClipFamily } from '../data/chains';

export type ClipTarget = { family: ClipFamily; site: string; couponsUrl: string; label: string };

const COUPON_PATH: Record<ClipFamily, string> = {
  kroger: '/savings/cl/coupons/', // shared by Kroger, Mariano's, Ralphs, Fred Meyer, King Soopers...
  albertsons: '/foru/coupons-deals.html', // shared by Jewel-Osco, Safeway, Albertsons, Vons, Acme...
};

export function clipTargetFor(chainKey: string): ClipTarget | null {
  const ch = chainByKey(chainKey);
  if (!ch.clip) return null;
  return { ...ch.clip, couponsUrl: `https://${ch.clip.site}${COUPON_PATH[ch.clip.family]}`, label: ch.name };
}

// Messages the page script posts back to the app.
export type ClipMsg =
  | { type: 'loading'; clipped: number }
  | { type: 'waiting'; seconds: number }
  | { type: 'progress'; clipped: number; seen: number }
  | { type: 'done'; clipped: number; seen: number; failed: number; reason: 'finished' | 'stopped' | 'limit' | 'stalled'; hint?: string }
  | { type: 'needs_signin' }
  | { type: 'check' }
  | { type: 'error'; message: string };

export const CLIP_LIMIT = 1000;
export const CLIP_VERSION = 5; // bump when the page script changes

// Plain-string script (Hermes can't serialise functions), injected into the store page.
// It is written against what the pages show, not private store APIs, so it keeps working
// across every banner on the same platform.
// It clips as it goes: presses each Clip button it can see, about one every 0.6 to 0.9 seconds,
// then presses Load more (or scrolls) for the next batch, until nothing new shows up.
// At the end it looks again at every button it pressed and counts which really turned "Clipped".
// It stays light on a long page (500+ coupons): it scans the page once per batch, not per tap,
// and takes a short break every 40 taps. If taps stop taking, it waits and tries again, and
// stops (reason 'stalled') rather than hammering the store's site.
export const CLIP_SCRIPT = String.raw`
(function () {
  if (window.__cartwiseRunning) return;
  window.__cartwiseRunning = true;
  window.__cartwiseStop = false;
  var pace = window.__cartwisePace || 1; // tests shorten the waits; on a phone it is 1
  var post = function (m) {
    try { (window.ReactNativeWebView || window.__cartwiseTestBridge).postMessage(JSON.stringify(m)); } catch (e) {}
  };
  // A Clip button's own visible words (Jewel/Safeway: "Clip Coupon"; Kroger: "Clip"). Read the
  // button's text, not a long aria-label that may start with the product name.
  var CLIP = /\b(clip(\s+coupon)?|clip to card|add to card|load to card|activate)\b/i;
  var DONE = /\b(clipped|unclip|added|loaded|activated)\b/i;
  var MORE = /^\s*(load|show|see|view)\s+more\b/i;
  var KNOWN = '.grid-coupon-btn, [class*="coupon-btn"], [class*="clip-btn"], [class*="ClipButton"], [data-qa*="clip" i], [data-testid*="clip" i]';
  var textOf = function (el) { return ((el.innerText || el.textContent || '') + '').replace(/\s+/g, ' ').trim(); };
  var labelOf = function (el) { var t = textOf(el); return t || (el.getAttribute('aria-label') || '').trim(); };
  var visible = function (el) {
    if (el.disabled || el.getAttribute('aria-disabled') === 'true') return false;
    var st = window.getComputedStyle ? window.getComputedStyle(el) : null;
    if (st && (st.display === 'none' || st.visibility === 'hidden')) return false;
    return true;
  };
  // The page plus any open shadow roots (some store pages build coupons as web components).
  // Found once per batch, not on every tap, so a long page stays smooth.
  var rootList = null;
  var roots = function () {
    if (rootList) return rootList;
    rootList = [document];
    var all = document.querySelectorAll('*');
    for (var i = 0; i < all.length; i++) if (all[i].shadowRoot) rootList.push(all[i].shadowRoot);
    return rootList;
  };
  var query = function (sel) {
    var out = [], have = new Set(), rs = roots();
    for (var r = 0; r < rs.length; r++) {
      var found = rs[r].querySelectorAll(sel);
      for (var i = 0; i < found.length; i++) if (!have.has(found[i])) { have.add(found[i]); out.push(found[i]); }
    }
    return out;
  };
  var pressed = new WeakSet();
  var isClip = function (el) {
    if (pressed.has(el) || !el.isConnected) return false;
    var t = labelOf(el), aria = el.getAttribute('aria-label') || '';
    if (!t || t.length > 40) return false;          // a whole coupon card, not its button
    if (DONE.test(t) || DONE.test(aria)) return false;
    return CLIP.test(t) && visible(el);
  };
  var clipButtons = function () {
    var els = query('button, a[role="button"], [role="button"], ' + KNOWN), out = [], have = new Set();
    for (var i = 0; i < els.length; i++) {
      var el = els[i];
      // A known clip class on a wrapper: use the button inside it.
      if (!/^(BUTTON|A)$/.test(el.tagName) && el.getAttribute('role') !== 'button') {
        var inner = el.querySelector && el.querySelector('button');
        if (inner) el = inner;
      }
      if (!have.has(el) && !pressed.has(el)) { have.add(el); if (isClip(el)) out.push(el); }
    }
    return out;
  };
  var findMore = function () {
    var els = query('.load-more, button, a, [role="button"]');
    for (var i = 0; i < els.length; i++) {
      var el = els[i];
      var t = (el.textContent || '').replace(/\s+/g, ' ').trim();
      if (t.length > 40) continue;
      if ((MORE.test(t) || (el.classList && el.classList.contains('load-more'))) && visible(el)) return el;
    }
    return null;
  };
  var signInShown = function () {
    return !!document.querySelector('input[type="password"]') || /sign-?in|login/i.test(location.pathname);
  };
  var checkShown = function () {
    return !!document.querySelector('iframe[src*="captcha"], iframe[src*="challenge"], iframe[title*="challenge" i], #px-captcha');
  };
  var hint = function () {
    // For a run that found nothing: what the page shows that mentions clipping, so it can be fixed.
    var els = query('button, a, [role="button"]'), n = 0, first = '';
    for (var i = 0; i < els.length; i++) {
      var t = labelOf(els[i]) + ' ' + (els[i].className || '');
      if (/clip/i.test(t)) { n++; if (!first) first = (els[i].tagName + ': ' + labelOf(els[i])).slice(0, 60); }
    }
    return n ? n + ' buttons mention Clip, first: ' + first : 'no buttons mention Clip';
  };
  // Watch the page's own requests while clipping, so a failed run can say why
  // (for example the store answering 401 = not signed in, 403 = refused).
  var net = window.__cartwiseNet || (window.__cartwiseNet = { calls: 0, last: '' });
  if (!window.__cartwiseNetHooked) {
    window.__cartwiseNetHooked = true;
    var note = function (url, status) {
      if (!/clip|offer|coupon|gallery|j4u|foru|savings/i.test(String(url))) return;
      net.calls++; net.last = status + ' ' + String(url).replace(/^https?:\/\/[^/]+/, '').split('?')[0].slice(0, 50);
    };
    try {
      var of = window.fetch;
      if (of) window.fetch = function (input, init) {
        var u = typeof input === 'string' ? input : (input && input.url) || '';
        var m = ((init && init.method) || (input && input.method) || 'GET').toUpperCase();
        return of.apply(this, arguments).then(function (r) { if (m !== 'GET') note(u, r.status); return r; });
      };
      var XO = window.XMLHttpRequest && window.XMLHttpRequest.prototype.open;
      if (XO) window.XMLHttpRequest.prototype.open = function (m, u) {
        var x = this;
        if (String(m).toUpperCase() !== 'GET') x.addEventListener('loadend', function () { note(u, x.status); });
        return XO.apply(this, arguments);
      };
    } catch (e) {}
  }
  var netHint = function () {
    if (!net.calls) return 'the store page sent nothing when tapped';
    return 'store answered ' + net.last;
  };
  // Tap like a finger does: press, release, click, on the button's centre.
  var tap = function (el) {
    var r = el.getBoundingClientRect ? el.getBoundingClientRect() : { left: 0, top: 0, width: 0, height: 0 };
    var o = { bubbles: true, cancelable: true, composed: true, view: window, clientX: r.left + r.width / 2, clientY: r.top + r.height / 2, button: 0 };
    var fire = function (type, Ctor) { try { el.dispatchEvent(new Ctor(type, o)); } catch (e) {} };
    var P = window.PointerEvent || window.MouseEvent;
    var touch = function (type) {
      try {
        if (!window.TouchEvent || !window.Touch) return;
        var t = new window.Touch({ identifier: Date.now(), target: el, clientX: o.clientX, clientY: o.clientY });
        el.dispatchEvent(new window.TouchEvent(type, { bubbles: true, cancelable: true, composed: true, touches: type === 'touchend' ? [] : [t], targetTouches: type === 'touchend' ? [] : [t], changedTouches: [t] }));
      } catch (e) {}
    };
    fire('pointerdown', P); touch('touchstart'); fire('mousedown', window.MouseEvent);
    fire('pointerup', P); touch('touchend'); fire('mouseup', window.MouseEvent);
    el.click();
  };
  var wait = function (ms) { return new Promise(function (r) { setTimeout(r, ms * pace); }); };
  var limit = window.__cartwiseLimit || ${CLIP_LIMIT};
  var clipped = 0, seen = 0, pressedList = [];
  var took = function (el) { var t = labelOf(el); return !el.isConnected || DONE.test(t) || !CLIP.test(t); };
  // Final check: give the store a moment, then count the pressed buttons that really show Clipped.
  var finish = async function (reason) {
    await wait(1500);
    var ok = 0;
    for (var i = 0; i < pressedList.length; i++) if (took(pressedList[i])) ok++;
    post({ type: 'done', clipped: ok, seen: seen, failed: seen - ok, reason: reason, hint: !seen ? hint() : ok < seen ? netHint() : undefined });
  };
  var blocked = function () {
    if (checkShown()) { post({ type: 'check' }); return true; }
    if (signInShown()) { post({ type: 'needs_signin' }); return true; }
    return false;
  };
  // Every coupon button on the page, clipped or not, to tell whether a load added anything.
  var couponCount = function () {
    var els = query('button, a[role="button"], [role="button"]'), n = 0;
    for (var i = 0; i < els.length; i++) {
      var t = (els[i].textContent || '').replace(/\s+/g, ' ').trim();
      if (t && t.length <= 40 && (CLIP.test(t) || DONE.test(t))) n++;
    }
    return n;
  };
  // Press Load more, or scroll to the bottom, and report whether new coupons showed up.
  var loadMore = async function () {
    var before = couponCount();
    var m = findMore();
    if (m) {
      m.scrollIntoView && m.scrollIntoView({ block: 'center' });
      m.click();
      await wait(1500);
    } else {
      window.scrollTo(0, document.body.scrollHeight);
      await wait(1200);
    }
    rootList = null;
    return couponCount() > before;
  };
  (async function run() {
    try {
      if (blocked()) return;
      var misses = 0, queue = [], failRun = 0, backoffs = 0;
      while (true) {
        if (window.__cartwiseStop) { await finish('stopped'); return; }
        if (blocked()) return;
        if (seen >= limit) { await finish('limit'); return; }
        // Next button from this batch, still a Clip button (the page may have redrawn it).
        var b = null;
        while (queue.length && !b) { var q = queue.shift(); if (isClip(q)) b = q; }
        if (!b) { rootList = null; queue = clipButtons(); b = queue.shift() || null; }
        if (b) {
          misses = 0;
          pressed.add(b); pressedList.push(b); seen++;
          b.scrollIntoView && b.scrollIntoView({ block: 'center' });
          tap(b);
          // Give the store up to 2.5 s to answer and turn the button to Clipped.
          var ok = false;
          for (var w = 0; w < 6 && !ok; w++) { await wait(w ? 400 : 500 + Math.floor(Math.random() * 300)); ok = took(b); }
          if (ok) { clipped++; failRun = 0; backoffs = 0; }
          else failRun++;
          post({ type: 'progress', clipped: clipped, seen: seen });
          // The first 3 taps never took: stop now and say why, instead of tapping hundreds for nothing.
          if (clipped === 0 && seen >= 3) { await finish('stalled'); return; }
          // Taps stopped taking: the store may be busy or limiting. Wait, then try again.
          if (failRun >= 5) {
            if (backoffs >= 3) { await finish('stalled'); return; }
            backoffs++; failRun = 0;
            var secs = 15 * backoffs;
            post({ type: 'waiting', seconds: secs });
            await wait(secs * 1000);
            queue = [];
          } else if (seen % 40 === 0) {
            await wait(2500); // a short break every 40 taps
          }
          continue;
        }
        // Nothing left to clip on screen: load the next batch.
        if (misses >= 3) { await finish('finished'); return; }
        post({ type: 'loading', clipped: clipped });
        if (await loadMore()) misses = 0; else misses++;
      }
    } catch (e) {
      post({ type: 'error', message: String(e && e.message || e) });
    } finally {
      window.__cartwiseRunning = false;
    }
  })();
})();
true;`;

export const STOP_SCRIPT = 'window.__cartwiseStop = true; true;';
