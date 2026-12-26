/* The thread where the maquette is made. First order { phone }: it answers with the tier it works for and with the land.
   Then { k }: one epoch, thing after thing. An order that comes while it works waits for its turn; { k: null } sends it home. */
import { epoch, land } from './build.js?v=5.0';

/* 1: phones and built-in graphics, 2: everything stronger */
function tierOf(phone) {
  if (phone) return 1;
  try {
    const gl = new OffscreenCanvas(1, 1).getContext('webgl2'), i = gl.getExtension('WEBGL_debug_renderer_info'), name = String(i ? gl.getParameter(i.UNMASKED_RENDERER_WEBGL) : '');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /swiftshader|llvmpipe|software|basic render|intel|mali|adreno|powervr/i.test(name) ? 1 : 2;
  } catch { return 1; } // this browser cannot tell
}
const buffers = (q) => Object.values(q).map((v) => (ArrayBuffer.isView(v) ? v.buffer : v)).filter((v) => v instanceof ArrayBuffer);

let tier = 0;
onmessage = ({ data: { phone, k } }) => {
  try {
    if (k === null) { postMessage({ kind: 'end' }); return close(); }
    if (!tier) postMessage({ kind: 'tier', tier: tier = tierOf(phone) });
    for (const q of k === undefined ? land(tier) : epoch(k, tier)) if (q) postMessage(q, buffers(q));
  } catch (e) { postMessage({ kind: 'broken', why: String(e.stack || e) }); close(); }
};
