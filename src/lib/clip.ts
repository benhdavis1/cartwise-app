// Where each chain's digital coupons live. Cartwise opens the store's own coupon page for the
// shopper to clip by hand (under their own sign-in); it does not tap coupons for them.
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
