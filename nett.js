// Forbindelsen mellom TV-en og mobilene. Alt krypteres med koden i QR-koden før det sendes.
// tjeneste: adressene til meldingstjenestene (wss://...). Alle brukes samtidig, så spillet går videre når én av dem henger. Tom = bare mellom faner på samme PC.
// mobil: adressen til mobilsiden på nettet. Tom = samme sted som denne siden.
// paa: false = muntlige svar, ingen mobiler og ingenting sendes ut på nettet.
const NETT = { paa: true, tjeneste: ["wss://broker.emqx.io:8084/mqtt", "wss://broker.hivemq.com:8884/mqtt"], mobil: "https://trym-repseth-skoien.github.io/slaget-om-julen/mobil.html" };
const lagKode = () => { const a = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"; return [...crypto.getRandomValues(new Uint8Array(10))].map(x => a[x % 32]).join(""); };
async function kobleTil(kode, fra, paaMelding, paaStatus = () => {}) {
  const enc = new TextEncoder(), dec = new TextDecoder();
  const h = new Uint8Array(await crypto.subtle.digest("SHA-256", enc.encode("slaget-rom:" + kode)));
  const emne = "slaget/" + [...h.slice(0, 12)].map(x => x.toString(16).padStart(2, "0")).join("");
  const raa = await crypto.subtle.importKey("raw", enc.encode(kode), "PBKDF2", false, ["deriveKey"]);
  const nokkel = await crypto.subtle.deriveKey({ name: "PBKDF2", hash: "SHA-256", salt: enc.encode("slaget om julen"), iterations: 100000 }, raa, { name: "AES-GCM", length: 256 }, false, ["encrypt", "decrypt"]);
  const inn = async b => { try { const m = JSON.parse(dec.decode(await crypto.subtle.decrypt({ name: "AES-GCM", iv: b.slice(0, 12) }, nokkel, b.slice(12)))); if (m.fra !== fra) paaMelding(m); } catch {} };
  let ut = () => {};
  if (!NETT.tjeneste.length) { const k = new BroadcastChannel(emne); k.onmessage = e => inn(e.data); ut = b => k.postMessage(b); setTimeout(() => paaStatus(true)); }
  else {
    const tekst = s => { const b = enc.encode(s); return [b.length >> 8, b.length & 255, ...b]; };
    const pakke = (t, d) => { const l = []; let n = d.length; do { let x = n % 128; n = n / 128 | 0; l.push(n ? x | 128 : x); } while (n); return Uint8Array.from([t, ...l, ...d]); };
    const sette = new Set(), ny = b => { const id = b.slice(0, 12).join(); if (sette.has(id)) return false; sette.add(id); if (sette.size > 400) sette.delete(sette.values().next().value); return true; };      // samme melding kommer én gang per tjeneste
    const linjer = NETT.tjeneste.map(adr => {
      const l = { klar: false }; let ws, buf, sist = 0, feil = 0;
      const nede = () => { l.klar = false; if (!linjer.some(x => x.klar)) paaStatus(false); };
      const start = () => {
        buf = new Uint8Array(0); l.klar = false; sist = Date.now(); let w; try { w = ws = new WebSocket(adr, "mqtt"); } catch { return; } w.binaryType = "arraybuffer";
        w.onopen = () => w.send(pakke(0x10, [...tekst("MQTT"), 4, 2, 0, 60, ...tekst("s" + lagKode())]));
        w.onmessage = e => {
          if (w !== ws) return; sist = Date.now(); const mer = new Uint8Array(e.data), s = new Uint8Array(buf.length + mer.length); s.set(buf); s.set(mer, buf.length); buf = s;
          for (;;) {
            let i = 1, n = 0, g = 1, x; if (buf.length < 2) return;
            do { if (i >= buf.length) return; x = buf[i++]; n += (x & 127) * g; g *= 128; } while (x & 128);
            if (buf.length < i + n) return;
            const t = buf[0] >> 4, d = buf.slice(i, i + n); buf = buf.slice(i + n);
            if (t === 2) { if (d[1]) return w.close(); w.send(pakke(0x82, [0, 1, ...tekst(emne), 0])); }
            else if (t === 9) { l.klar = true; feil = 0; paaStatus(true); }
            else if (t === 3) { const b = d.slice(2 + (d[0] << 8 | d[1])); if (ny(b)) inn(b); }
          }
        };
        w.onclose = () => { if (w !== ws) return; nede(); setTimeout(() => { if (w === ws) start(); }, Math.min(6000, 1000 * 1.6 ** feil++) * (.8 + Math.random() * .4)); };      // venter litt lenger for hver gang, så tjenesten ikke stenger oss ute
      };
      l.paaNytt = () => { const g = ws; ws = null; nede(); start(); try { g.close(); } catch {} };
      l.sjekk = maks => { if (Date.now() - sist > maks) l.paaNytt(); else if (l.klar && ws.readyState === 1) ws.send(pakke(0xC0, [])); };
      l.send = b => { if (l.klar && ws.readyState === 1) ws.send(pakke(0x30, [...tekst(emne), ...b])); };
      l.start = start; return l;
    });
    linjer.forEach(l => l.start());
    setInterval(() => linjer.forEach(l => l.sjekk(l.klar ? 9000 : 12000)), 3000);      // livstegn hvert 3. sekund; er en tjeneste stille, kobles den til på nytt mens den andre bærer spillet
    addEventListener("online", () => linjer.forEach(l => l.paaNytt()));
    globalThis.document?.addEventListener("visibilitychange", () => { if (document.visibilityState === "visible") linjer.forEach(l => l.sjekk(5000)); });      // mobilen har vært låst: ikke vent på neste sjekk
    ut = b => linjer.forEach(l => l.send(b));
  }
  return async m => { const iv = crypto.getRandomValues(new Uint8Array(12)), c = new Uint8Array(await crypto.subtle.encrypt({ name: "AES-GCM", iv }, nokkel, enc.encode(JSON.stringify({ ...m, fra })))), b = new Uint8Array(12 + c.length); b.set(iv); b.set(c, 12); ut(b); };
}
