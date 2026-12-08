// The infections Methods page (placeholder until its sections land).
import { html } from '../../../../web/render/html.js';
import { page } from '../../../../web/render/layout.js';
import { SITE } from '../../../../web/site.js';
import { METHODS_PATH } from '../links.js';
import { shellOf } from './parts.js';

export function methodsPage({ view, robots, assets }) {
  return page({ title: `Methods · ${SITE.name}`, description: 'Methods', path: METHODS_PATH, robots, body: html`<article class="wrap page"><h1>Methods</h1></article>`, assets, scripts: [], ...shellOf({ current: 'methods', cy: view.meta.cy }) });
}
