// Åpner quizen. På nettet ligger film, bilder, musikk og fasit kryptert og låses opp med passordet.
const PAKKET = true;
const FILER = ["sporsmal.js", ...[...document.querySelectorAll("[data-fil]:not(.sang)")].map(x => x.dataset.fil)];
async function las(b, pass) {
  const u = new TextEncoder(), k = await crypto.subtle.importKey("raw", u.encode(pass), "PBKDF2", false, ["deriveKey"]);
  const n = await crypto.subtle.deriveKey({ name: "PBKDF2", hash: "SHA-256", salt: u.encode("slaget om julen filer"), iterations: 400000 }, k, { name: "AES-GCM", length: 256 }, false, ["decrypt"]);
  return b2 => crypto.subtle.decrypt({ name: "AES-GCM", iv: b2.slice(0, 12) }, n, b2.slice(12));
}
const igjen = async (f, n = 5) => { for (let i = 1; ; i++) try { return await f(); } catch (e) { if (i >= n || /mangler/.test(e?.message)) throw e; await new Promise(r => setTimeout(r, 500 * i)); } };      // svikter nettet et øyeblikk, prøves det på nytt
const kode = src => igjen(() => new Promise((ok, feil) => { const s = document.createElement("script"); s.src = src; s.onload = ok; s.onerror = feil; document.body.append(s); }));
const MIME = { js: "text/javascript", mp4: "video/mp4", mp3: "audio/mpeg", png: "image/png", jpg: "image/jpeg" };
async function apne(pass) {
  const adr = {}; let sanger = async x => { x.src = x.dataset.fil; };
  if (PAKKET) {
    const hent = f => igjen(async () => { const r = await fetch("data/" + f.replace(/\W/g, "_") + ".bin?v=df98489e"); if (!r.ok) throw Error((r.status === 404 ? "mangler " : "feil ") + f); return r.arrayBuffer(); });
    const dekrypter = await las(null, pass), ta = async f => { adr[f] = URL.createObjectURL(new Blob([await dekrypter(await hent(f))], { type: MIME[f.split(".").pop()] })); };
    await ta("sporsmal.js"); await Promise.all([...new Set(FILER)].map(f => adr[f] || ta(f).catch(e => { if (!/mangler/.test(e.message)) throw e; })));
    sanger = async x => { for (;;) { try { await ta(x.dataset.fil); x.src = adr[x.dataset.fil]; return; } catch { await new Promise(r => setTimeout(r, 4000)); } } };
  } else FILER.forEach(f => adr[f] = f);
  document.querySelectorAll("[data-fil]").forEach(x => { if (adr[x.dataset.fil]) x.src = adr[x.dataset.fil]; });
  await kode(adr["sporsmal.js"]); await kode("spill.js?v=df98489e");
  document.querySelectorAll(".sang").forEach(sanger);      // sangene hentes i bakgrunnen når quizen er framme
}
{
  const f = document.getElementById("las"), i = f.querySelector("input"), p = f.querySelector("p"), husk = "slaget-pass";
  const prov = async x => { p.textContent = "Laster film og musikk …"; try { await apne(x); try { localStorage.setItem(husk, x); } catch {} f.hidden = true; } catch (e) { f.hidden = false; p.textContent = e.name === "OperationError" ? "Feil passord" : "Kunne ikke laste alt. Prøv igjen."; } };
  if (!PAKKET) apne(); else { f.hidden = false; f.onsubmit = e => { e.preventDefault(); prov(i.value.trim().toLowerCase()); }; let g; try { g = localStorage.getItem(husk); } catch {} if (g) prov(g); }
}
