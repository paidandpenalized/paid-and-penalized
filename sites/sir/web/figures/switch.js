// A figure with variants a reader switches between (the six measures, the peer groups): one figure (one number, one
// table holding every variant's values), its chart every variant drawn at build time, the first shown and the rest
// hidden, with a row of buttons the page's script unhides and wires (client/program.js, with web/client/switch.js). Its
// takeaway and note carry a span per variant, switched with it. Without a script the first variant shows.
//   name      the switch's name (data-switch), unique on the page; the chart, takeaway and note share it
//   label     the buttons' group name for screen readers
//   variants  [{ key, label, image }], image the variant's drawing (Safe: figure.js imagePair or imageOf)
//   first     the key shown first (default: the first variant's)
import { html } from '../../../../web/render/html.js';

export const switchChart = ({ name, label, variants, first = variants[0].key }) => html`<div class="sir-sw" data-switch="${name}">
<div class="seg sir-switch" role="group" aria-label="${label}" hidden>${variants.map((v) => html`<button type="button" class="btn" data-key="${v.key}" aria-pressed="${v.key === first ? 'true' : 'false'}">${v.label}</button>`)}</div>
${variants.map((v) => html`<div class="sir-v" data-switch-of="${name}" data-key="${v.key}"${v.key === first ? '' : html` hidden`}>${v.image}</div>
`)}</div>`;

// Words that follow a switch: a span per variant ({ key, text }), only the first shown.
export const switchText = (name, variants, first = variants[0].key) => html`${variants.map((v) => html`<span class="sir-v" data-switch-of="${name}" data-key="${v.key}"${v.key === first ? '' : html` hidden`}>${v.text}</span>`)}`;
