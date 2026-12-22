// Forbindelsen mellom TV-en og mobilene. Alt krypteres med koden i QR-koden før det sendes.
// tjeneste: adressen til meldingstjenesten (wss://...). Tom = virker bare mellom faner på samme PC (til prøving).
// mobil: adressen til mobilsiden på nettet. Tom = samme sted som denne siden.
// paa: false = muntlige svar, ingen mobiler og ingenting sendes ut på nettet.
const NETT = { paa: true, tjeneste: "wss://broker.hivemq.com:8884/mqtt", mobil: "https://trym-repseth-skoien.github.io/slaget-om-julen/mobil.html" };
const lagKode = () => { const a = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"; return [...crypto.getRandomValues(new Uint8Array(10))].map(x => a[x % 32]).join(""); };
async function kobleTil(kode, fra, paaMelding, paaStatus = () => {}) {
  const enc = new TextEncoder(), dec = new TextDecoder();
  const h = new Uint8Array(await crypto.subtle.digest("SHA-256", enc.encode("slaget-rom:" + kode)));
  const emne = "slaget/" + [...h.slice(0, 12)].map(x => x.toString(16).padStart(2, "0")).join("");
  const raa = await crypto.subtle.importKey("raw", enc.encode(kode), "PBKDF2", false, ["deriveKey"]);
  const nokkel = await crypto.subtle.deriveKey({ name: "PBKDF2", hash: "SHA-256", salt: enc.encode("slaget om julen"), iterations: 100000 }, raa, { name: "AES-GCM", length: 256 }, false, ["encrypt", "decrypt"]);
  const inn = async b => { try { const m = JSON.parse(dec.decode(await crypto.subtle.decrypt({ name: "AES-GCM", iv: b.slice(0, 12) }, nokkel, b.slice(12)))); if (m.fra !== fra) paaMelding(m); } catch {} };
  let ut = () => {};
  if (!NETT.tjeneste) { const k = new BroadcastChannel(emne); k.onmessage = e => inn(e.data); ut = b => k.postMessage(b); setTimeout(() => paaStatus(true)); }
  else {
    const tekst = s => { const b = enc.encode(s); return [b.length >> 8, b.length & 255, ...b]; };
    const pakke = (t, d) => { const l = []; let n = d.length; do { let x = n % 128; n = n / 128 | 0; l.push(n ? x | 128 : x); } while (n); return Uint8Array.from([t, ...l, ...d]); };
    let ws, buf, klar = false, ping, sist = 0;
    const start = () => {
      buf = new Uint8Array(0); klar = false; const w = ws = new WebSocket(NETT.tjeneste, "mqtt"); w.binaryType = "arraybuffer"; sist = Date.now();
      w.onopen = () => w.send(pakke(0x10, [...tekst("MQTT"), 4, 2, 0, 60, ...tekst("s" + lagKode())]));
      w.onmessage = e => {
        sist = Date.now(); const ny = new Uint8Array(e.data), s = new Uint8Array(buf.length + ny.length); s.set(buf); s.set(ny, buf.length); buf = s;
        for (;;) {
          let i = 1, n = 0, g = 1, x; if (buf.length < 2) return;
          do { if (i >= buf.length) return; x = buf[i++]; n += (x & 127) * g; g *= 128; } while (x & 128);
          if (buf.length < i + n) return;
          const t = buf[0] >> 4, d = buf.slice(i, i + n); buf = buf.slice(i + n);
          if (t === 2) { if (d[1]) return w.close(); w.send(pakke(0x82, [0, 1, ...tekst(emne), 0])); }
          else if (t === 9) { klar = true; paaStatus(true); }
          else if (t === 3) inn(d.slice(2 + (d[0] << 8 | d[1])));
        }
      };
      w.onclose = () => { if (w !== ws) return; klar = false; paaStatus(false); setTimeout(() => { if (w === ws) start(); }, 1200); };
    };
    start();
    // livstegn hvert 4. sekund; er det stille i 12 sekunder, kobles det til på nytt uten å vente på nettleseren
    const paaNytt = () => { const g = ws; paaStatus(false); start(); try { g.close(); } catch {} };
    setInterval(() => { if (Date.now() - sist > 12000) paaNytt(); else if (klar && ws.readyState === 1) ws.send(pakke(0xC0, [])); }, 4000);
    addEventListener("online", paaNytt);
    ut = b => { if (klar && ws.readyState === 1) ws.send(pakke(0x30, [...tekst(emne), ...b])); };
  }
  return async m => { const iv = crypto.getRandomValues(new Uint8Array(12)), c = new Uint8Array(await crypto.subtle.encrypt({ name: "AES-GCM", iv }, nokkel, enc.encode(JSON.stringify({ ...m, fra })))), b = new Uint8Array(12 + c.length); b.set(iv); b.set(c, 12); ut(b); };
}
