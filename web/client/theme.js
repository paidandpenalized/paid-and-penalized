// The head's one classic script (layout.js page()): it runs before the stylesheets and the body, so a page opened after
// the reader chose light or dark this visit paints in that theme from its first frame (theme-store.js). Built as one
// self-contained function call (pipeline/site/build.js CLASSIC_ENTRIES), so it leaves no global name behind. It also
// marks <html> when the address follows a hospital (?h=; follow-ccn.js markFollowing), so the chip's row is held open from
// that first frame.
import { markFollowing } from './follow-ccn.js';
import { applySavedTheme, sessionStore } from './theme-store.js';

applySavedTheme(document.documentElement, sessionStore(window));
markFollowing(document.documentElement, window.location.search);
