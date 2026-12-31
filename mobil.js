"use strict";
const M = document.getElementById("m"), el = (t, k, x) => { const e = document.createElement(t); if (k) e.className = k; if (x != null) e.textContent = x; return e; };
const les = k => { try { return localStorage.getItem(k); } catch { return null; } }, skriv = (k, v) => { try { localStorage.setItem(k, v); } catch {} };
const dev = les("slaget-dev") || lagKode(); skriv("slaget-dev", dev);
let koblet = false, kladd = "", skriver = -1, send, S = null, sett = "", vent = null, sistHort = 0, onsket = "", bytter = false, navnFeil = "";           // vent: svar som TV-en ikke har bekreftet ennå
const meg = () => S ? S.dev.indexOf(dev) : -1;
const nokkel = s => s.steg + ":" + (s.t === "finale" || s.t === "spor" ? s.fase : 0);
function svar(v) { vent = { t: "svar", dev, k: nokkel(S), v, n: S.fors[meg()] }; send(vent); tegn(true); }
function melding(m) {
  if (m.fra !== "tv" || (S && m.tid < S.tid && S.tid - m.tid < 6e4)) return;
  if (!S && m.dev.includes(dev) && ["oppsett", "koble", "vent"].includes(m.t)) bytter = true;      // mobilsiden er lastet på nytt før start: skriv navnet igjen
  S = m; sistHort = Date.now(); if (vent && S.t === "emoji" && vent.k === nokkel(S)) { if (S.fors[meg()] > vent.n) vent = null; }
  else if (vent && (vent.k !== nokkel(S) || S.har.includes(meg()))) { kladd = S.t === "spor" && !S.har.includes(meg()) && !S.gitt[meg()] ? vent.v : ""; vent = null; } tegn();
}
const forstart = () => ["oppsett", "koble", "vent"].includes(S.t), likt = (a, b) => a.toLowerCase() === b.toLowerCase();
function meld(n) { onsket = n; navnFeil = ""; skriv("slaget-navn", n); send({ t: "med", dev, navn: n }); tegn(true); }
function sjekkNavn() {                                            // har TV-en tatt imot navnet, eller er det opptatt?
  const i = meg(); if (bytter && !forstart()) bytter = false;
  if (!onsket) return; const j = S.navn.findIndex(x => likt(x, onsket));
  if (j >= 0 && j === i) { onsket = ""; bytter = false; } else if (j >= 0 && (i >= 0 || (S.dev[j] && !S.borte[j]))) { if (i < 0 && !forstart()) navnFeil = "Er det deg som falt ut? Vent litt, så får du plassen din tilbake."; else { onsket = ""; navnFeil = "Navnet er i bruk. Skriv et annet."; } } else if (i < 0 && j < 0 && S.navn.length >= S.maks) { onsket = ""; navnFeil = "Det er dessverre fullt."; }
}
function visNavn() {                                              // skjemaet blir stående mens andre blir med, så ingen mister det de skriver
  if (!M.querySelector("#navn")) {
    M.replaceChildren(); tittel("Hva heter du?"); const f = el("form"), i = el("input"), b = el("button", "send", "Bli med"); f.id = "navn"; b.style.marginTop = "14px";
    Object.assign(i, { type: "text", maxLength: 14, autocomplete: "off", spellcheck: false, autocapitalize: "words", enterKeyHint: "go", required: true, value: (meg() >= 0 ? S.navn[meg()] : les("slaget-navn")) || "" }); i.setAttribute("aria-label", "Navnet ditt");
    f.append(i, b); f.onsubmit = e => { e.preventDefault(); const n = i.value.replace(/\s+/g, " ").trim(); if (n) meld(n[0].toUpperCase() + n.slice(1)); }; const l = el("div"); l.id = "ledige"; M.append(f, el("p", "navnfeil"), l);
  }
  M.querySelector("form button").textContent = onsket ? "Blir med …" : "Bli med"; M.querySelector(".navnfeil").textContent = navnFeil;
  const l = M.querySelector("#ledige"); l.replaceChildren(); if (meg() < 0) S.navn.forEach((x, j) => { if (S.dev[j] && !S.borte[j]) return; const b = el("button", "", x + " (ledig igjen)"); b.onclick = () => meld(x); l.append(b); });
}
const tittel = (h, p) => { M.append(el("h1", "", h)); if (p) M.append(el("h2", "", p)); };
function felt(type, knapp, attr) {
  const f = el("form"), i = el("input"), b = el("button", "send", knapp); i.type = type === "tall" ? "number" : "text"; Object.assign(i, { inputMode: type === "tall" ? "numeric" : "text", maxLength: 40, autocomplete: "off", spellcheck: false, enterKeyHint: "send", required: true }, attr);
  b.style.marginTop = "14px"; f.append(i, b); f.onsubmit = e => { e.preventDefault(); const v = i.value.trim(); if (v) svar(type === "tall" ? Number(v) : v); }; M.append(f);
}
function tegn(tving) {
  if (!S) return; document.getElementById("logo").classList.toggle("vis", !["koble", "vent", "film"].includes(S.t));      // tittelen vises først etter filmen
  sjekkNavn(); const i = meg(), a = i < 0 ? "" : JSON.stringify([S.gitt[i], S.har.includes(i), S.fors[i]]);
  document.getElementById("hvem").textContent = i < 0 ? "" : S.navn[i]; document.getElementById("poeng").textContent = i < 0 ? "" : S.p[i] + " poeng";
  if (i < 0 || bytter) { sett = ""; skriver = -1; return visNavn(); }
  const n = [S.steg, S.fase, i, a, S.t === "pek" ? S.navn.join() : S.navn[i], !!vent].join("|"); if (n === sett && !tving) return; sett = n;
  if (!tving && skriver === S.steg && S.t === "spor" && !S.ferdig && !vent && i >= 0 && !S.gitt[i] && !S.har.includes(i) && M.querySelector("input")) return;      // ny ledetråd: la den som skriver få skrive ferdig
  skriver = -1; M.replaceChildren();
  const har = vent || S.har.includes(i), mitt = vent ? vent.v : S.svar[i], fikk = S.gitt[i];
  const ferdig = () => fikk ? tittel("Riktig!", fikk > 1 ? "+" + fikk + " poeng" : "") : tittel(S.har.includes(i) ? "Ikke denne gangen" : "Se på TV-en");
  if (S.t === "valg") {
    if (S.fase) ferdig(); else M.append(el("h2", "", S.q));
    S.v.forEach((x, j) => { const b = el("button", S.fase && j === S.r ? "riktig" : mitt === j ? "valgt" : "", j + 1 + ".  " + x); b.disabled = !!(har || S.fase); b.onclick = () => svar(j); M.append(b); });
    if (har && !S.fase) M.append(el("p", "", "Svaret er sendt. Vent på fasiten."));
  } else if (S.t === "pek") {
    if (S.fase) return fikk ? ferdig() : tittel("Se på TV-en");
    M.append(el("h2", "", S.q)); const g = el("div", S.navn.length > 6 ? "to trang" : "to"); S.navn.forEach((x, j) => { const b = el("button", mitt === j ? "valgt" : "", x); b.disabled = !!har; b.onclick = () => svar(j); g.append(b); }); M.append(g); if (har) M.append(el("p", "", "Stemmen er sendt."));
  } else if (S.t === "tall") { if (S.fase) return ferdig(); M.append(el("h2", "", S.q)); har ? tittel(String(mitt), "Svaret er sendt") : felt("tall", "Send svaret"); }
  else if (S.t === "spor") {
    if (fikk) return tittel("Riktig!", "+" + fikk + " poeng"); if (S.ferdig) return tittel("Se på TV-en");
    if (vent) return tittel("Sjekker …"); if (S.har.includes(i)) return tittel("Feil svar", S.siste ? "Det var siste ledetråd" : "Du kan prøve igjen på neste ledetråd");
    M.append(el("h2", "", S.q)); if (!S.fase) M.append(el("p", "", "Les ledetråden på TV-en. Usikker? Vent på neste.")); felt("tekst", "Send svaret", { value: kladd }); kladd = ""; skriver = S.steg;
  } else if (S.t === "emoji") {
    if (fikk) return tittel("Riktig!", "+" + fikk + " poeng"); if (S.ferdig) return tittel("Se på TV-en"); if (vent) return tittel("Sjekker …");
    M.append(el("div", "emoji", S.q)); if (S.fors[i]) tittel("Feil svar", "Prøv igjen!"); felt("tekst", "Send svaret"); if (S.fors[i]) M.querySelector("input").focus();
  } else if (S.t === "finale") {
    if (S.fase === 2) return ferdig();
    if (S.fase === 0) { M.append(el("h2", "", "Tema: " + S.tema)); har ? tittel(mitt + " poeng", "Innsatsen er sendt") : (tittel("Hvor mye satser du?"), felt("tall", "Sats", { min: 0, max: 999999 })); }
    else { M.append(el("h2", "", S.q)); har ? tittel(mitt, "Svaret er sendt") : felt("tekst", "Send svaret"); }
  } else if (S.t === "vinner") tittel(S.p[i] === Math.max(...S.p) ? "Du vant Slaget om julen!" : "Takk for kampen!", S.p[i] + " poeng");
  else if (S.t === "runde") { tittel(S.runde); M.append(el("p", "", S.regel)); }
  else { tittel("Du er med, " + S.navn[i] + "!", "Se på TV-en"); if (forstart()) { const b = el("button", "", "Bytt navn"); b.onclick = () => { bytter = true; tegn(true); }; M.append(b); } }
}
async function start(kode) {
  tittel("Kobler til …"); setTimeout(() => { if (!S) { M.replaceChildren(); tittel("Får ikke kontakt med TV-en", "Prøver fortsatt. Skann QR-koden på TV-en på nytt hvis det ikke løsner."); } }, 15000); send = await kobleTil(kode, "m", melding, ok => { koblet = ok; document.getElementById("status").hidden = ok; if (ok) send?.({ t: "hei" }); });
  send({ t: "hei" }); setInterval(() => { if (vent) send(vent); else if (S && onsket) send({ t: "med", dev, navn: onsket }); else if (Date.now() - sistHort > 7000) send({ t: "hei" }); const st = document.getElementById("status"); if (S && Date.now() - sistHort > 13000) st.hidden = false; else if (koblet) st.hidden = true; }, 2000);
  setInterval(() => send({ t: "her", dev }), 5000);
}
let las; const vaken = async () => { try { if (document.visibilityState === "visible") { las = await navigator.wakeLock?.request("screen"); send?.({ t: "hei" }); } } catch {} };
document.addEventListener("visibilitychange", vaken); document.addEventListener("click", () => { if (!las || las.released) vaken(); });
const kode = location.hash.slice(1).toUpperCase().replace(/[^A-Z2-9]/g, "");
if (kode) start(kode); else { tittel("Slaget om julen", "Skann QR-koden på TV-en"); }
addEventListener("hashchange", () => location.reload());

/* pynt */
{
  const g = document.getElementById("gran"), l = document.getElementById("lys"); let lys = [];
  const mal = () => { const d = Math.min(3, devicePixelRatio || 1); for (const k of [g, l]) { k.width = innerWidth * d; k.height = 150 * d; k.getContext("2d").scale(d, d); } lys = girlander(g.getContext("2d"), innerWidth, { buer: innerWidth > 700 ? 4 : 2, topp: 2, heng: 44, tykk: 32 }); };
  mal(); let b = innerWidth; addEventListener("resize", () => { if (innerWidth !== b) { b = innerWidth; mal(); } });
  setInterval(() => { const c = l.getContext("2d"); c.clearRect(0, 0, innerWidth, 150); tenn(c, lys, performance.now() / 900, .55); }, 80);
}
