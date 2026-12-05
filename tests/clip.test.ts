// Clip all against a mock coupon page (no real store site is contacted).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';
import { CLIP_SCRIPT, STOP_SCRIPT, clipTargetFor, type ClipMsg } from '../src/lib/clip';

function page(url: string, body: string) {
  const dom = new JSDOM(`<html><body>${body}</body></html>`, { runScripts: 'outside-only', url });
  const w: any = dom.window;
  w.scrollTo = () => {};
  w.HTMLElement.prototype.scrollIntoView = () => {};
  const msgs: ClipMsg[] = [];
  w.__cartwiseTestBridge = { postMessage: (s: string) => msgs.push(JSON.parse(s)) };
  w.__cartwisePace = 0.05; // shorter waits than on a phone, same order of steps
  return { w, msgs };
}
const until = async (msgs: ClipMsg[], types: ClipMsg['type'][], ms = 30000) => {
  const t0 = Date.now();
  while (Date.now() - t0 < ms) {
    const m = msgs.find((x) => types.includes(x.type));
    if (m) return m;
    await new Promise((r) => setTimeout(r, 50));
  }
  throw new Error('timed out');
};

test('coupon pages exist for both store families, nationwide banners included', () => {
  assert.equal(clipTargetFor('jewel')?.couponsUrl, 'https://www.jewelosco.com/foru/coupons-deals.html');
  assert.equal(clipTargetFor('marianos')?.couponsUrl, 'https://www.marianos.com/savings/cl/coupons/');
  assert.ok(clipTargetFor('safeway'));
  assert.ok(clipTargetFor('kroger'));
  assert.ok(clipTargetFor('ralphs'));
  assert.equal(clipTargetFor('aldi'), null);
  assert.equal(clipTargetFor('other'), null);
});

test('clips every unclipped coupon, follows Load more, skips clipped ones', async () => {
  const { w, msgs } = page('https://www.jewelosco.com/foru/coupons-deals.html', '<div id=list></div><button id=more>Load more</button>');
  const list = w.document.getElementById('list');
  const add = (n: number, clipped = false) => {
    for (let i = 0; i < n; i++) {
      const b = w.document.createElement('button');
      b.textContent = clipped ? 'Clipped' : 'Clip Coupon';
      b.onclick = () => { b.textContent = 'Clipped'; };
      list.appendChild(b);
    }
  };
  add(5); add(1, true);
  let used = false;
  w.document.getElementById('more').onclick = () => { if (!used) { add(3); used = true; } else w.document.getElementById('more').remove(); };
  w.eval(CLIP_SCRIPT);
  const done = await until(msgs, ['done', 'error']);
  assert.equal(done.type, 'done');
  assert.equal((done as any).clipped, 8);
  assert.equal((done as any).reason, 'finished');
});

test('stops when told to', async () => {
  const { w, msgs } = page('https://www.marianos.com/savings/cl/coupons/', '<div id=list></div>');
  const list = w.document.getElementById('list');
  for (let i = 0; i < 20; i++) {
    const b = w.document.createElement('button');
    b.textContent = 'Clip';
    b.onclick = () => { b.textContent = 'Unclip'; };
    list.appendChild(b);
  }
  w.eval(CLIP_SCRIPT);
  await until(msgs, ['progress']);
  w.eval(STOP_SCRIPT);
  const done = await until(msgs, ['done']);
  assert.equal((done as any).reason, 'stopped');
  assert.ok((done as any).clipped < 20);
});

test('asks the shopper to sign in instead of clipping on a sign-in page', async () => {
  const { w, msgs } = page('https://www.jewelosco.com/account/sign-in.html', '<input type=password><button>Clip Coupon</button>');
  w.eval(CLIP_SCRIPT);
  const m = await until(msgs, ['needs_signin', 'done']);
  assert.equal(m.type, 'needs_signin');
});

test('hands a bot check back to the shopper', async () => {
  const { w, msgs } = page('https://www.marianos.com/savings/cl/coupons/', '<iframe src="https://x.example/captcha"></iframe><button>Clip</button>');
  w.eval(CLIP_SCRIPT);
  const m = await until(msgs, ['check', 'done']);
  assert.equal(m.type, 'check');
});

test('Jewel-style page: clips as it goes through every Load more page, buttons labelled by product', async () => {
  const { w, msgs } = page('https://www.jewelosco.com/foru/coupons-deals.html', '<div id=list></div><button class="btn load-more">Load More</button>');
  const d = w.document, list = d.getElementById('list');
  let made = 0;
  const add = (n: number, clipped = false) => {
    for (let i = 0; i < n; i++) {
      const card = d.createElement('div');
      card.innerHTML = '<a href="#">Offer Details</a>';
      const b = d.createElement('button');
      b.className = 'btn grid-coupon-btn btn-default';
      b.setAttribute('aria-label', `Rao's Homemade Sauce ${made++}, Clip Coupon`);
      b.textContent = clipped ? 'Clipped' : 'Clip Coupon';
      b.onclick = () => { b.textContent = 'Clipped'; };
      card.appendChild(b);
      list.appendChild(card);
    }
  };
  add(12); add(3, true);
  let pagesLeft = 4; // 5 pages in all, 12 coupons each
  d.querySelector('.load-more').onclick = () => { add(12); if (--pagesLeft === 0) d.querySelector('.load-more').remove(); };
  w.eval(CLIP_SCRIPT);
  const done: any = await until(msgs, ['done', 'error'], 60000);
  assert.equal(done.type, 'done');
  assert.equal(done.clipped, 60);
  assert.equal(done.failed, 0);
  const firstProgress = msgs.findIndex((m) => m.type === 'progress');
  const firstLoading = msgs.findIndex((m) => m.type === 'loading');
  assert.ok(firstProgress < firstLoading, 'starts clipping before loading more');
});

test('the final check counts coupons that did not turn Clipped', async () => {
  const { w, msgs } = page('https://www.jewelosco.com/foru/coupons-deals.html', '<div id=list></div>');
  const list = w.document.getElementById('list');
  for (let i = 0; i < 6; i++) {
    const b = w.document.createElement('button');
    b.textContent = 'Clip Coupon';
    // Two of them: the store's server says no, the button stays as it was.
    b.onclick = i % 3 === 0 ? () => {} : () => { setTimeout(() => { b.textContent = 'Clipped'; }, 1); };
    list.appendChild(b);
  }
  w.eval(CLIP_SCRIPT);
  const done: any = await until(msgs, ['done', 'error']);
  assert.equal(done.seen, 6);
  assert.equal(done.clipped, 4);
  assert.equal(done.failed, 2);
});

test('finds Clip buttons inside web components', async () => {
  const { w, msgs } = page('https://www.safeway.com/foru/coupons-deals.html', '<coupon-list id=host></coupon-list>');
  const root = w.document.getElementById('host').attachShadow({ mode: 'open' });
  for (let i = 0; i < 4; i++) {
    const b = w.document.createElement('button');
    b.textContent = 'Clip Coupon';
    b.onclick = () => { b.textContent = 'Clipped'; };
    root.appendChild(b);
  }
  w.eval(CLIP_SCRIPT);
  const done = await until(msgs, ['done', 'error']);
  assert.equal((done as any).clipped, 4);
});

test('a page with nothing to clip says what it saw, so it can be fixed', async () => {
  const { w, msgs } = page('https://www.jewelosco.com/foru/coupons-deals.html', '<div class="clip-thing" role="button">Save now</div><button>Clipped</button>');
  w.eval(CLIP_SCRIPT);
  const done: any = await until(msgs, ['done', 'error']);
  assert.equal(done.clipped, 0);
  assert.match(done.hint, /mention Clip/);
});

test('stops after 3 taps that never take, and says what the store answered', async () => {
  const { w, msgs } = page('https://www.jewelosco.com/foru/coupons-deals.html', '<div id=list></div>');
  const list = w.document.getElementById('list');
  // The page's own clip request comes back 401 (not signed in); the button never changes.
  w.fetch = () => Promise.resolve({ status: 401 });
  for (let i = 0; i < 50; i++) {
    const b = w.document.createElement('button');
    b.textContent = 'Clip Coupon';
    b.onclick = () => { w.fetch('https://www.jewelosco.com/abs/pub/xapi/offers/clip?storeId=1', { method: 'POST' }); };
    list.appendChild(b);
  }
  w.eval(CLIP_SCRIPT);
  const done: any = await until(msgs, ['done', 'error']);
  assert.equal(done.reason, 'stalled');
  assert.equal(done.seen, 3);
  assert.equal(done.clipped, 0);
  assert.match(done.hint, /401/);
});

test('a button that turns Clipped a second later still counts', async () => {
  const { w, msgs } = page('https://www.jewelosco.com/foru/coupons-deals.html', '<div id=list></div>');
  const list = w.document.getElementById('list');
  for (let i = 0; i < 3; i++) {
    const b = w.document.createElement('button');
    b.textContent = 'Clip Coupon';
    b.addEventListener('pointerdown', () => { (b as any).down = true; });
    b.onclick = () => { if ((b as any).down) setTimeout(() => { b.textContent = 'Clipped'; }, 60); };
    list.appendChild(b);
  }
  w.eval(CLIP_SCRIPT);
  const done: any = await until(msgs, ['done', 'error']);
  assert.equal(done.clipped, 3);
  assert.equal(done.failed, 0);
  assert.ok(msgs.filter((m) => m.type === 'progress').every((m: any) => m.clipped === m.seen), 'each counted as it went');
});
