// Store coupon pages (no real store site is contacted).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { clipTargetFor } from '../src/lib/clip';

test('coupon pages exist for both store families, nationwide banners included', () => {
  assert.equal(clipTargetFor('jewel')?.couponsUrl, 'https://www.jewelosco.com/foru/coupons-deals.html');
  assert.equal(clipTargetFor('marianos')?.couponsUrl, 'https://www.marianos.com/savings/cl/coupons/');
  assert.ok(clipTargetFor('safeway'));
  assert.ok(clipTargetFor('kroger'));
  assert.ok(clipTargetFor('ralphs'));
  assert.equal(clipTargetFor('aldi'), null);
  assert.equal(clipTargetFor('other'), null);
});
