// Built into sync/sync-helper.gs (node helper/build.mjs) as IDSPush: the helper sends Web Push notifications
// (RFC 8291 aes128gcm payload + RFC 8292 VAPID) so a phone hears about a new lead with the app closed.
// Apps Script has no crypto API, so this is pure JavaScript (@noble). Random bytes come from the helper.
import { p256 } from '@noble/curves/p256';
import { sha256 } from '@noble/hashes/sha256';
import { hkdf } from '@noble/hashes/hkdf';
import { gcm } from '@noble/ciphers/aes';

type Rand = (n: number) => Uint8Array;
const enc = (s: string) => { const o: number[] = []; for (const ch of unescape(encodeURIComponent(s))) o.push(ch.charCodeAt(0)); return new Uint8Array(o); };
const cat = (...a: Uint8Array[]) => { const o = new Uint8Array(a.reduce((n, x) => n + x.length, 0)); let i = 0; a.forEach(x => { o.set(x, i); i += x.length; }); return o; };
const B64 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';
export function b64u(b: Uint8Array) { let s = ''; for (let i = 0; i < b.length; i += 3) { const n = (b[i] << 16) | ((b[i + 1] || 0) << 8) | (b[i + 2] || 0); s += B64[n >> 18 & 63] + B64[n >> 12 & 63] + (i + 1 < b.length ? B64[n >> 6 & 63] : '') + (i + 2 < b.length ? B64[n & 63] : ''); } return s; }
export function unb64u(s: string) { s = String(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); const o: number[] = []; let bits = 0, v = 0; for (const ch of s) { const x = B64.indexOf(ch); if (x < 0) throw new Error('bad key'); v = (v << 6) | x; bits += 6; if (bits >= 8) { bits -= 8; o.push((v >> bits) & 255); } } return new Uint8Array(o); }
function privKey(rand: Rand) { for (;;) { const k = rand(32); try { p256.getPublicKey(k); return k; } catch { /* out of range: try again */ } } }

/** A new VAPID key pair (kept by the helper). */
export function newVapid(rand: Rand) { const priv = privKey(rand); return { priv: b64u(priv), pub: b64u(p256.getPublicKey(priv, false)) }; }

/** The request that delivers `text` to one subscription: body bytes and headers. */
export function buildPush(sub: { endpoint: string; keys: { p256dh: string; auth: string } }, text: string, vapid: { priv: string; pub: string }, subject: string, rand: Rand, now = Date.now()) {
  const ua = unb64u(sub.keys.p256dh), auth = unb64u(sub.keys.auth);
  if (ua.length !== 65 || auth.length < 16) throw new Error('bad subscription keys');
  const asPriv = privKey(rand), asPub = p256.getPublicKey(asPriv, false);
  const shared = p256.getSharedSecret(asPriv, ua, true).slice(1);
  const ikm = hkdf(sha256, shared, auth, cat(enc('WebPush: info\0'), ua, asPub), 32);
  const salt = rand(16);
  const cek = hkdf(sha256, ikm, salt, enc('Content-Encoding: aes128gcm\0'), 16);
  const nonce = hkdf(sha256, ikm, salt, enc('Content-Encoding: nonce\0'), 12);
  const ct = gcm(cek, nonce).encrypt(cat(enc(text), new Uint8Array([2])));
  const body = cat(salt, new Uint8Array([0, 0, 16, 0, 65]), asPub, ct);
  const aud = sub.endpoint.match(/^https:\/\/[^/]+/)![0];
  const jwtIn = b64u(enc(JSON.stringify({ typ: 'JWT', alg: 'ES256' }))) + '.' + b64u(enc(JSON.stringify({ aud, exp: Math.floor(now / 1000) + 12 * 3600, sub: subject })));
  const sig = p256.sign(sha256(enc(jwtIn)), unb64u(vapid.priv)).toCompactRawBytes();
  return { body, headers: { TTL: '86400', Urgency: 'high', 'Content-Encoding': 'aes128gcm', Authorization: 'vapid t=' + jwtIn + '.' + b64u(sig) + ', k=' + vapid.pub } };
}
