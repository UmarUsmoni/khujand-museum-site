/* Worker: fetches a picture, cuts its stones and packs them for the graphics card, 24 bytes per stone:
   x, y (1/16 unit) | size, tone, zone, a random byte that stays with the stone | 7 corners (1/8 unit) */
import { read, cut, K } from './lay.js?v=5.0';

onmessage = async ({ data: { id, url, joint } }) => {
  try {
    const res = await fetch(url); if (!res.ok) throw new Error(res.status + ' ' + url);
    const m = read(await res.arrayBuffer()), c = cut(m.x, m.y, m.r, m.n, joint), out = new ArrayBuffer(m.n * 24);
    const u16 = new Uint16Array(out), u8 = new Uint8Array(out), i8 = new Int8Array(out);
    for (let i = 0; i < m.n; i++) {
      const b = i * 24;
      u16[b / 2] = m.x[i] * 16;
      u16[b / 2 + 1] = m.y[i] * 16;
      u8[b + 4] = m.r[i] * 8;
      u8[b + 5] = m.c[i];
      u8[b + 6] = m.z[i];
      u8[b + 7] = Math.imul(i + 1, 2654435761) >>> 24;
      if (m.z[i] === 15) { // loose stones: rough chips with four or five corners
        const s = Math.imul(i + 7, 1597334677) >>> 0, q = 4 + (s & 1), R = m.r[i] * 10;
        for (let k = 0; k < K; k++) { const e = Math.min(k, q - 1), a = (e + ((s >>> (4 + e * 3)) & 7) * .06) * 6.2832 / q - 3.1, l = R * (.8 + ((s >>> (6 + e * 2)) & 7) * .06); i8[b + 8 + k * 2] = Math.cos(a) * l; i8[b + 9 + k * 2] = Math.sin(a) * l; }
      } else for (let k = 0; k < K * 2; k++) i8[b + 8 + k] = c[i * K * 2 + k];
    }
    postMessage({ id, n: m.n, out }, [out]);
  } catch (e) { postMessage({ id, fail: String(e) }); }
};
