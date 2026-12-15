// The CCN a page's address follows (?h=<CCN>), read without the site's map: a module of its own, so a page script that
// only reads the ?h= carries none of follow.js's links (web/site.js). follow.js re-exports it.
import { CCN } from '../../engine/js/ccn.js';

// Six ASCII digits or letters, in either case. Checked before the CCN is uppercased, because uppercasing turns a few
// other characters (a dotless i, a long s) into ASCII letters, and those are not a lowercase CCN.
const ASCII_CCN = /^[0-9A-Za-z]{6}$/;

// The CCN a query string follows: the first h parameter, uppercased, when it is six digits or letters, else null. known:
// asked about the CCN (uppercase) only once it is well formed, and a null answer makes it null too.
export function followedCcn(search, known = () => true) {
  const raw = new URLSearchParams(search ?? '').get('h');
  if (raw === null || !ASCII_CCN.test(raw)) return null;
  const ccn = raw.toUpperCase();
  return CCN.test(ccn) && known(ccn) ? ccn : null;
}

// The class the head's script (theme.js) puts on <html> before the first paint when the address follows a well-formed
// CCN, so the stylesheet holds the followed hospital's chip's place open until the shell's script fills the chip, or
// takes the class away when it can't name the hospital (web/client/shell.js): nothing under the header moves as the chip
// appears. root: <html>; where: window.location.
export const FOLLOWING = 'pp-following';
// where: the page's location, read inside the guard, so a throwing location (or anything else here) leaves the page as it was.
export function markFollowing(root, where) {
  try {
    if (followedCcn(where.search) !== null) root.classList.add(FOLLOWING);
  } catch {}
}
