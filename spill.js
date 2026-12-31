"use strict";
const $ = s => document.querySelector(s), scene = $("#scene"), flate = $("#flate"), film = $("#film"), dans = $("#dans"), lyd = $("#musikk"), bak = $("#bakgrunn") || new Audio(), logo = $("#logo");
const SATS = 999999;                                             // fri innsats i finalen, bare begrenset av plassen på skjermen
const LYDSTART = 1.5, TITTEL = 35.6, SLUTT = 39.9;              // sekunder: hvor låta starter, når tittelen kommer, når filmen går over i quizen
const el = (t, k, tekst) => { const e = document.createElement(t); if (k) e.className = k; if (tekst != null) e.textContent = tekst; return e; };

/* ---------- tilstand, lagres så spillet tåler at siden lastes på nytt ---------- */
const MAKS = 12;                                                 // så mange spillere er det plass til på skjermen
const NY = () => ({ navn: [], p: [], steg: 0, fase: 0, alle: {}, svar: {}, delt: {}, buzz: {}, dev: [], innsats: {} });      // navnene skriver spillerne selv på mobilen
let T = NY(), velger = false;                                   // velger: siden er lastet på nytt midt i et spill, og vi venter på svar om å fortsette
try { const g = JSON.parse(localStorage.getItem("slaget")); if (g && g.alle && g.dev && g.navn && g.p.length === g.navn.length) T = g; } catch {}
const G = () => T.alle[T.steg] ??= {}, BZ = () => T.buzz[T.steg] ??= {};      // poeng gitt og antall forsøk på dette steget
const sk = () => T.steg + ":" + (["finale", "spor"].includes(STEG[T.steg].t) ? T.fase : 0), SV = k => T.svar[k ?? sk()] ??= {};
const lagre = () => { if (velger) return; try { localStorage.setItem("slaget", JSON.stringify({ ...T, film: STEG[T.steg].t === "film", naa: Date.now() })); } catch {} };

/* ---------- alle steg i rekkefølge ---------- */
let mobil = NETT.paa;                                            // M-tasten bytter til muntlige svar hvis nettet svikter
const STEG = [{ t: NETT.paa ? "koble" : "vent" }, { t: "film" }];
RUNDER.forEach((r, i) => {
  STEG.push({ t: "runde", r, nr: i + 1 });
  r.sporsmal.forEach((s, j) => STEG.push({ t: r.type, r, s, nr: j + 1 }));
  if (r.type !== "finale") STEG.push({ t: "tavle", siste: i === RUNDER.length - 2 });
});
STEG.push({ t: "vinner" });
const faser = s => ({ valg: 1, spor: s.s && s.s.spor ? s.s.spor.length : 0, pek: mobil ? 1 : 0, tall: 1, emoji: 1, finale: 2 }[s.t] || 0);

function nyttSpill() { T = { ...NY(), navn: T.navn, p: T.navn.map(() => 0), dev: T.dev }; fest = false; flate.style.justifyContent = ""; lyd.pause(); vis(); }

/* ---------- lyd ---------- */
let ac;
function pling(toner, l = .09) {
  try {
    ac = ac || new AudioContext();
    toner.forEach((f, i) => {
      const o = ac.createOscillator(), g = ac.createGain(), t = ac.currentTime + i * .09;
      o.type = "triangle"; o.frequency.value = f;
      g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(l, t + .01); g.gain.exponentialRampToValueAtTime(.0001, t + .9);
      o.connect(g).connect(ac.destination); o.start(t); o.stop(t + 1);
    });
  } catch {}
}
let volMal = 1;
const volum = v => { volMal = v; };
let bakPaa = false, bakNiva = .16; try { const g = parseFloat(localStorage.getItem("slaget-bak")); if (g >= 0 && g <= 1) bakNiva = g; } catch {}      // julemusikk lavt under spørsmålene
function bakgrunn(paa) { bakPaa = paa; if (paa && bak.paused) { bak.volume = 0; bak.play().then(() => { if (bakSperret) { bakSperret = false; hjelp(""); } }).catch(e => { if (e.name === "NotAllowedError" && STEG[T.steg].t === "koble") { bakSperret = true; hjelp(""); } }); } }
let bakSperret = false;                                 // nettleseren slipper ikke til lyd før noen har klikket eller trykket på en tast
const vekkBak = () => { const v = bakSperret; if (bakPaa && bak.paused && !passiv) bakgrunn(true); return v; };
let sang = null;                                        // egen sang på et spørsmål: sang: "navn" i sporsmal.js, og sangVed: "fasit" hvis den først skal spilles med svaret
const sangNiva = e => e.id === "sang-vinner" ? .9 : Math.max(.25, Math.min(1, bakNiva * 3));
function velgSang(e) {
  if (e === sang) return; sang = e; if (!e) return;
  e.currentTime = 0; e.volume = sangNiva(e); e.play().catch(() => { if (sang === e) sang = null; });      // starter i det du trykker, og julemusikken viker
}
function justerBak(d) { bakNiva = Math.max(0, Math.min(.6, Math.round((bakNiva + d) * 100) / 100)); try { localStorage.setItem("slaget-bak", bakNiva); } catch {} hjelp(bakNiva ? `Bakgrunnsmusikk: ${Math.round(bakNiva / .04)} av 15` : "Bakgrunnsmusikk: av"); }
const spillLyd = fra => { try { lyd.currentTime = fra; lyd.play().catch(() => {}); } catch {} };

/* ---------- poeng ---------- */
const verdi = s => s.t === "spor" ? Math.max(1, s.s.spor.length - Math.max(0, Math.min(T.fase, s.s.spor.length - 1))) * 100 : s.t === "emoji" && Object.values(G()).some(Boolean) ? 100 : s.r.poeng;
function gi(i) {
  const s = STEG[T.steg];
  if (!s.r || !s.s || i >= T.navn.length) return;
  if (s.t === "finale") {
    if (T.fase < 2) return;
    const inn = T.innsats[i] || 0;
    T.p[i] += G()[i] ? -2 * inn : 2 * inn;                    // alle starter med tap når svaret vises
    G()[i] = G()[i] ? 0 : inn || 1;
  } else if (G()[i]) { T.p[i] -= G()[i]; delete G()[i]; }
  else { G()[i] = verdi(s); T.p[i] += G()[i]; pling([784, 1047]); }
  lagre(); tegnSpillere(); kring();
}
function tegnSpillere() {
  const f = $("#spillere"); f.replaceChildren(); scene.classList.toggle("mange", T.navn.length > 6);
  T.navn.forEach((n, i) => {
    const b = el("button", G()[i] ? "ja" : SV()[i] !== undefined && T.fase < faser(STEG[T.steg]) ? (["spor", "emoji"].includes(STEG[T.steg].t) ? "bom" : "svart") : ""); if (mobil && borte(i)) b.classList.add("borte"); b.append(el("i", "", i + 1), el("span", "", n), el("b", "", T.p[i]));
    b.onclick = e => { e.stopPropagation(); b.blur(); gi(i); }; f.append(b);
  });
}
const rekke = () => T.navn.map((n, i) => ({ n, p: T.p[i] })).sort((a, b) => b.p - a.p);

/* ---------- visning ---------- */
let klokke;
function tid(sek) {
  const d = el("div"); d.id = "tid"; const i = el("i"); d.append(i);
  i.animate([{ transform: "scaleX(1)" }, { transform: "scaleX(0)" }], { duration: sek * 1000, fill: "forwards" });
  clearTimeout(klokke); klokke = setTimeout(() => pling([660, 520, 392]), sek * 1000);
  return d;
}
let hjelpTid, nettfeil = "";
const borteTekst = () => { const s = STEG[T.steg], n = mobil && (s.r || s.t === "tavle") ? T.navn.filter((x, i) => borte(i)) : []; return n.length ? n.join(", ") + " er ikke tilkoblet. Trykk Q for QR-koden." : ""; };
function hjelp(t) { const h = $("#hjelp"); h.textContent = t || nettfeil || borteTekst() || (bakSperret && STEG[T.steg].t === "koble" ? "Klikk på skjermen for å starte musikken" : ""); h.classList.toggle("viktig", !t && !!(nettfeil || borteTekst())); h.style.opacity = 1; clearTimeout(hjelpTid); if (t) hjelpTid = setTimeout(() => hjelp(""), 7000); }

let filmNr = 0, dansTid, sisteT = "", innTid, granTid = 0, overT = 0, overV = 1, overInn = true;
function sluttbilde() {                                          // siste filmbilde går over i nissen som danser videre
  film.pause(); if (film.currentTime < SLUTT - 1) film.style.opacity = 0;
  if (dans.readyState >= 2) { dans.play().catch(() => {}); dans.style.opacity = 1; }
}
function visLogo(paa, brat) { logo.classList.toggle("myk", !brat); logo.style.opacity = paa ? 1 : 0; }

function vis(nyttSteg = true) {
  const s = STEG[T.steg]; clearTimeout(klokke); lagre();
  const glir = sisteT === "film" && s.t === "runde"; sisteT = s.t; clearTimeout(innTid); scene.classList.toggle("glir", glir); granTid = glir ? performance.now() + 2500 : 0;
  if (glir) innTid = setTimeout(() => scene.classList.remove("glir"), 5200);      // kameraet går fra tittelen og inn gjennom vinduet
  const inne = !!s.r || s.t === "tavle";
  scene.classList.toggle("inne", inne); scene.classList.toggle("start", s.t === "koble"); scene.classList.toggle("kino", s.t === "film"); scene.classList.toggle("medspill", inne && s.t !== "tavle" && s.t !== "runde");
  if (s.t !== "film") { film.pause(); if (!["koble", "vent"].includes(s.t)) sluttbilde(); else { film.style.opacity = 0; dans.style.opacity = 0; } }
  visLogo(s.t === "vent", false);
  flate.className = nyttSteg ? "ut" : ""; flate.style.paddingBottom = inne && s.t !== "tavle" && s.t !== "runde" ? "" : "60px";
  flate.replaceChildren(); hjelp("");
  const vs = $("#sang-vinner"), egen = s.t === "vinner" && vs && vs.readyState >= 2;      // vinnerlåta, og elvis bare hvis den ikke er lastet
  volum(s.t === "film" ? 1 : s.t === "vinner" && !egen ? .9 : 0); bakgrunn(inne || s.t === "koble"); velgSang(egen ? vs : s.s && s.s.sang && (T.fase >= faser(s)) === (s.s.sangVed === "fasit") ? $("#sang-" + s.s.sang) : null);
  overT = 0; if (glir) { overInn = false; overT = performance.now(); overV = lyd.paused ? 0 : lyd.volume; }
  clearTimeout(dansTid); if (inne) dansTid = setTimeout(() => dans.pause(), glir ? 4200 : 2600);      // bak spørsmålene trengs ikke videoen
  VIS[s.t](s, flate); tegnSpillere(); kring();
}
const hode = (s, f) => f.append(el("div", "lite", `${s.r.navn}  ·  ${s.nr} av ${s.r.sporsmal.length}`));
const svar = (f, t, n) => { const d = el("div", "svar"); d.append(el("div", "gull", t)); if (n) d.append(el("p", "", n)); f.append(d); };
const tett = (t, n, maks) => { if (n > maks) { t.classList.add("tett"); t.style.setProperty("--rad", Math.ceil(n / 2)); } };      // to kolonner når det er mange
const VIS = {
  koble(s, f) {
    const r = el("div", "koble"), adr = MOBIL + "#" + ROM, ramme = el("div", "qrramme"), side = [el("div", "liste"), el("div", "liste")];
    try { ramme.append(tegnQR(adr)); } catch { ramme.append(el("p", "regel", adr)); }
    const lue = el("img", "lue"), kilde = $("#lue"); lue.alt = ""; if (kilde && kilde.src) { lue.src = kilde.src; ramme.append(lue); }
    r.append(side[0], ramme, side[1]); const p = el("p", "skann"); f.append(r, p); visListe();
  },
  vent() {},
  film() {
    film.style.opacity = 1; dans.style.opacity = 0; film.currentTime = 0; lyd.volume = 1; filmSist = -1; filmTid = performance.now(); visLogo(false, true);
    const nr = ++filmNr, her = () => nr === filmNr && STEG[T.steg].t === "film"; film.play().then(() => { if (her()) spillLyd(LYDSTART); }).catch(() => { if (her()) neste(); });      // gjelder bare hvis vi fortsatt er på filmen
  },
  runde(s, f) { f.append(el("div", "lite", s.r.type === "finale" ? "Siste runde" : "Runde " + s.nr), el("h1", "", s.r.navn), el("p", "regel", mobil ? s.r.regel : s.r.muntlig)); },
  valg(s, f) {
    hode(s, f); f.append(el("div", "q", s.s.q)); const v = el("div", "valg");
    s.s.v.forEach((t, i) => { const d = el("div", T.fase ? (i === s.s.r ? "riktig" : "feil") : ""); d.append(el("b", "", i + 1), el("span", "", t)); v.append(d); });
    f.append(v); if (T.fase) { const p = el("p", "regel", s.s.f); f.append(p); } else f.append(tid(20));
  },
  spor(s, f) {
    const n = s.s.spor.length, ferdig = T.fase >= n; hode(s, f); f.append(el("div", "q", s.s.q)); const u = el("ol", "spor");
    s.s.spor.slice(0, T.fase + 1).forEach((t, i) => { const l = el("li"); if (i < T.fase || ferdig) l.style.animation = "none"; l.append(el("b", "", (n - i) * 100), el("span", "", t)); u.append(l); });
    if (ferdig) svar(f, s.s.f); else f.append(u);
  },
  pek(s, f) {
    hode(s, f); f.append(el("div", "q", s.s.q)); if (!T.fase) return f.append(el("p", "regel", mobil ? "Stem på mobilen" : "Tre … to … én … pek!"));
    const a = stemmer(), m = Math.max(1, ...a), t = el("div", "tavle"); T.navn.map((n, i) => ({ n, a: a[i] })).filter(x => x.a).sort((x, y) => y.a - x.a).forEach((x, i, alle) => { if (!i) tett(t, alle.length, 4); const d = el("div"); if (x.a < m) d.style.background = "#2a060bd9"; d.append(el("span", "", x.n), el("b", "", x.a)); d.style.fontSize = "42px"; t.append(d); }); f.append(t);
  },
  tall(s, f) { hode(s, f); f.append(el("div", "q", s.s.q)); if (!T.fase) return f.append(tid(s.s.tid || 30)); svar(f, s.s.f, s.s.n); visSvar(f, i => Math.abs(SV()[i] - s.s.a)); },
  emoji(s, f) { hode(s, f); f.append(el("div", "emoji", s.s.q)); if (T.fase) svar(f, s.s.f); },
  finale(s, f) {
    f.append(el("div", "lite", "Tema: " + s.s.tema));
    if (T.fase === 0) {
      f.append(el("h2", "", "Hvor mye tør du å satse?")); const g = el("div", "felt");
      T.navn.forEach((n, i) => { if (mobil && T.dev[i]) { T.innsats[i] ??= 0; const d = el("div", "sats", n), b = el("b"); b.dataset.i = i; d.append(b); return g.append(d); }      // de med mobil satser skjult
        const l = el("label", "", n), x = el("input"); x.type = "number"; x.min = 0; x.max = SATS; x.step = 50; x.value = T.innsats[i] ?? 0;
        x.oninput = () => { T.innsats[i] = Math.max(0, Math.min(SATS, Math.round(+x.value || 0))); lagre(); }; x.onchange = () => x.value = T.innsats[i]; T.innsats[i] = +x.value; x.dataset.i = i; l.append(x); g.append(l); });
      g.onclick = e => e.stopPropagation(); f.append(g); if (mobil && T.dev.some(Boolean)) f.append(el("p", "regel skjult")); visInnsats();
    } else { f.append(el("div", "q", s.s.q), el("p", "regel", s.s.hint)); T.fase === 1 ? f.append(tid(45)) : svar(f, s.s.f); if (T.fase === 2) { visSvar(f, i => i, T.steg + ":1"); } }
  },
  tavle(s, f) { f.append(el("h2", "", s.siste ? "Stillingen før Slaget" : "Stillingen")); const t = el("div", "tavle"); tett(t, T.navn.length, 6); rekke().forEach((x, i) => { const d = el("div"); d.style.animationDelay = .15 * (T.navn.length - i) + "s"; d.append(el("b", "", i + 1), el("span", "", x.n), el("b", "", x.p)); d.lastChild.style.width = "auto"; t.append(d); }); f.append(t); },
  vinner(s, f) {
    const r = rekke(); if (!r.length) r.push({ n: "Alle sammen", p: 0 }); const v = r.filter(x => x.p === r[0].p).map(x => x.n); if (!volMal) lyd.pause(); else spillLyd(LYDSTART + 6); fest = true;
    f.style.justifyContent = "flex-start"; f.append(el("div", "lite", v.length > 1 ? "Delt seier i Slaget om julen" : "Vinner av Slaget om julen"), el("h1", "", v.join(" og ")), el("h2", "", r[0].p + " poeng"));
    const b = el("button", "knapp igjen", "Spill på nytt"); b.onclick = e => { e.stopPropagation(); nyttSpill(); }; f.append(b);
  }
};
function neste() {
  const s = STEG[T.steg];
  if (T.fase < faser(s)) {
    if (["spor", "emoji"].includes(s.t) && T.dev.some(Boolean) && T.dev.every((d, i) => !d || G()[i])) T.fase = faser(s) - 1;      // alle har svart riktig
    T.fase++;
    if (s.t === "finale" && T.fase === 2) { T.alle[T.steg] = {}; T.navn.forEach((n, i) => T.p[i] -= T.innsats[i] || 0); }
    if (T.fase === faser(s)) delUt(s);
    return vis(false);
  }
  if (T.steg < STEG.length - 1) { T.steg++; T.fase = 0; vis(); }
}
function forrige() {
  if (T.steg <= 0) return;
  const s = STEG[T.steg];
  if (s.t === "finale" && T.fase === 2) T.navn.forEach((n, i) => T.p[i] += G()[i] ? -(T.innsats[i] || 0) : (T.innsats[i] || 0));
  if (T.fase > 0) { T.fase--; if (s.t === "finale" && T.fase === 1) { T.alle[T.steg] = {}; delete T.delt[T.steg]; } return vis(false); }
  T.steg--; T.fase = faser(STEG[T.steg]); fest = false; flate.style.justifyContent = ""; vis();
}

/* ---------- mobilene ---------- */
let ROM; try { ROM = localStorage.getItem("slaget-rom"); } catch {} ROM ||= lagKode(); try { localStorage.setItem("slaget-rom", ROM); } catch {}
const MOBIL = NETT.mobil || new URL("mobil.html", location.href).href.split("#")[0];
let sendUt;
const sett = {}, borte = i => !!T.dev[i] && Date.now() - (sett[T.dev[i]] || 0) > 15000;      // mobiler som ikke har gitt livstegn på 15 sekunder
const stemmer = () => { const a = T.navn.map(() => 0); Object.values(SV()).forEach(x => a[x]++); return a; };
const rens = t => String(t).toLowerCase().normalize("NFD").replace(/[^a-z0-9]/g, "");
function lik(a, b) {                                              // antall tegn som skiller to ord
  let r = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) { const n = [i]; for (let j = 1; j <= b.length; j++) n[j] = Math.min(n[j - 1] + 1, r[j] + 1, r[j - 1] + (a[i - 1] !== b[j - 1])); r = n; }
  return r[b.length];
}
const riktig = (v, godta) => { const a = rens(v); return godta.map(rens).some(g => a.includes(g) || lik(a, g) <= (g.length > 7 ? 2 : g.length > 4 ? 1 : 0)); };
function delUt(s) {                                               // gir poeng automatisk når fasiten vises, én gang per spørsmål
  if (T.delt[T.steg]) return; const v = SV(s.t === "finale" ? T.steg + ":1" : undefined), e = Object.entries(v); let vant = [];
  if (s.t === "valg") vant = e.filter(x => x[1] === s.s.r);
  if (s.t === "pek" && e.length) { const a = stemmer(), m = Math.max(...a); vant = e.filter(x => a[x[1]] === m); }
  if (s.t === "tall" && e.length) { const m = Math.min(...e.map(x => Math.abs(x[1] - s.s.a))); vant = e.filter(x => Math.abs(x[1] - s.s.a) === m); }
  if (s.t === "finale") vant = e.filter(x => riktig(x[1], s.s.godta));
  T.delt[T.steg] = 1; vant.forEach(x => { if (!G()[x[0]]) gi(+x[0]); });
}
function visSvar(f, orden, k) { const v = SV(k), d = el("p", "regel svarene"); Object.keys(v).map(Number).sort((a, b) => orden(a) - orden(b)).forEach(i => d.append(el("span", G()[i] ? "vant" : "", T.navn[i] + ": " + v[i]))); f.append(d); }
function visListe() {                                             // navnene kommer fram etter hvert som folk velger dem på mobilen
  const side = document.querySelectorAll(".liste"), p = $(".skann"); if (!p) return;
  const d = [...document.querySelectorAll(".liste div")].sort((a, b) => a.dataset.i - b.dataset.i); d.slice(T.navn.length).forEach(x => x.remove());
  T.navn.forEach((n, i) => {
    let x = d[i]; if (!x) { x = el("div"); x.dataset.i = i; x.title = "Klikk for å fjerne spilleren"; x.onclick = e => { e.stopPropagation(); fjern(i); }; side[i % 2].append(x); x.offsetWidth; }
    x.textContent = n; x.classList.add("med"); x.classList.toggle("vekk", borte(i));
  });
  p.textContent = "Skann koden og skriv navnet ditt";
}
const harNoe = o => Object.values(o).some(x => Object.keys(x).length);
function fjern(i) {                                               // bare før spillet er i gang, ellers ville svarene havnet hos feil spiller
  if (harNoe(T.svar) || harNoe(T.alle) || Object.keys(T.innsats).length) T.dev[i] = null; else for (const l of [T.navn, T.p, T.dev]) l.splice(i, 1);
  lagre(); visListe(); tegnSpillere(); kring();
}
const rensNavn = t => { const n = [...String(t ?? "").replace(/\s+/g, " ").replace(/\p{C}/gu, "").trim()].slice(0, 14).join("").trim(); return n.charAt(0).toUpperCase() + n.slice(1); };
const finnNavn = n => T.navn.findIndex(x => x.toLowerCase() === n.toLowerCase());
function bliMed(navn, dev) {                                      // ny spiller, nytt navn på en som er med, eller en som kommer tilbake på en annen mobil
  const n = rensNavn(navn), i = dev ? T.dev.indexOf(dev) : -1, j = finnNavn(n); if (!n) return;
  if (i >= 0) { if (T.navn[i] === n || (j >= 0 && j !== i) || !["koble", "vent"].includes(STEG[T.steg].t)) return; T.navn[i] = n; }
  else if (j >= 0) { if (!dev || (T.dev[j] && !borte(j))) return; T.dev[j] = dev; }
  else { if (T.navn.length >= MAKS) return; T.navn.push(n); T.p.push(0); T.dev.push(dev); }
  lagre(); visListe(); tegnSpillere();
}
function visInnsats() {                                           // innsatsene er skjult til alle med mobil har satset
  const b = [...document.querySelectorAll(".sats b")], alle = b.every(x => SV()[x.dataset.i] !== undefined), p = $(".skjult");
  b.forEach(x => { const i = x.dataset.i, inne = SV()[i] !== undefined; x.textContent = alle ? T.innsats[i] : inne ? "✓" : "…"; x.className = alle ? "vist" : inne ? "inne" : ""; });
  if (p) p.textContent = alle ? "Alle har satset!" : "Innsatsene vises når alle har satset"; return alle;
}
function kring() {
  if (!sendUt || passiv || velger) return; const s = STEG[T.steg], f = s.s && T.fase >= faser(s), ut = { t: s.t, tid: Date.now(), steg: T.steg, fase: T.fase, navn: T.navn, p: T.p, dev: T.dev, gitt: G(), svar: s.t === "pek" || s.t === "tall" || s.t === "finale" || s.t === "valg" ? SV() : {}, har: Object.keys(SV()).map(Number), borte: T.navn.map((n, i) => borte(i)), fors: T.navn.map((n, i) => (BZ().f || {})[i] || 0), ferdig: !!f, maks: MAKS };
  if (s.t === "runde") { ut.runde = s.r.navn; ut.regel = mobil ? s.r.regel : s.r.muntlig; }
  if (["valg", "pek", "tall", "spor", "emoji"].includes(s.t)) ut.q = s.s.q; if (s.t === "spor") ut.siste = T.fase === faser(s) - 1; if (s.t === "valg") { ut.v = s.s.v; if (T.fase) ut.r = s.s.r; }
  if (s.t === "finale") { ut.tema = s.s.tema; if (T.fase) ut.q = s.s.q; }
  sendUt(ut);
}
const forsok = () => BZ().f ??= {};                               // antall forsøk per spiller i emojirunden
function fraMobil(m) {                                            // alt fra mobilene kontrolleres før det brukes
  if (m.fra !== "m" || passiv || velger) return; if (m.t === "hei") return kring(); if (typeof m.dev !== "string" || m.dev.length > 20) return;
  sett[m.dev] = Date.now(); if (m.t === "her") return;
  const s = STEG[T.steg], i = T.dev.indexOf(m.dev);
  if (m.t === "med") { bliMed(m.navn, m.dev); return kring(); }
  if (i < 0 || m.k !== sk() || !s.s) return;
  if (m.t !== "svar" || T.fase >= faser(s) || (s.t === "emoji" ? m.n !== (forsok()[i] || 0) : SV()[i] !== undefined)) return kring();
  let v = m.v; const nr = Number.isFinite(v), hel = n => Number.isInteger(v) && v >= 0 && v < n;
  if (s.t === "valg" ? !hel(s.s.v.length) : s.t === "pek" ? !hel(T.navn.length) : s.t === "tall" ? !nr : !["finale", "spor", "emoji"].includes(s.t)) return;
  if (["spor", "emoji"].includes(s.t)) {
    if (typeof v !== "string" || G()[i]) return kring();
    SV()[i] = v = v.slice(0, 40); if (s.t === "emoji") forsok()[i] = (forsok()[i] || 0) + 1;
    if (riktig(v, s.s.godta)) return gi(i);
    pling([220, 185], .06); lagre(); tegnSpillere(); return kring();
  }
  if (s.t === "finale") { if (T.fase === 0) { if (!nr) return; v = T.innsats[i] = Math.max(0, Math.min(SATS, Math.round(v))); const x = $(`input[data-i="${i}"]`); if (x) x.value = v; } else { if (typeof v !== "string") return; v = v.slice(0, 40); } }
  SV()[i] = v; pling([880], .05); if (s.t === "finale" && T.fase === 0 && visInnsats()) pling([523, 659, 784, 1047]); lagre(); tegnSpillere(); kring();
}

/* ---------- styring ---------- */
let sistTrykk = 0;
function videre() { const n = Date.now(); if (n - sistTrykk < 450) return; sistTrykk = n; if (STEG[T.steg].t === "koble") document.documentElement.requestFullscreen?.().catch(() => {}); neste(); }      // dobbelttrykk hopper ikke over noe
addEventListener("keydown", e => {
  if (e.ctrlKey || e.altKey || e.metaKey) return;
  if (velger) { if (e.target.tagName !== "BUTTON" && [" ", "Enter"].includes(e.key)) { e.preventDefault(); $("#fortsett .knapp")?.focus(); } return; }
  if ($("#qr") && [" ", "Enter", "Escape", "ArrowRight", "ArrowLeft", "PageDown", "PageUp"].includes(e.key)) { e.preventDefault(); if (!e.repeat) visQR(); return; }      // lukk koden først, uten å gå videre
  if (e.target.tagName === "BUTTON" && [" ", "Enter"].includes(e.key)) return;
  if (e.target.tagName === "INPUT") { if (e.key === "Enter") e.target.blur(); return; }
  if ([" ", "ArrowRight", "Enter", "PageDown"].includes(e.key)) { e.preventDefault(); if (!e.repeat) videre(); }
  else if (["ArrowLeft", "PageUp"].includes(e.key)) { e.preventDefault(); forrige(); }
  else if (e.key === "ArrowUp" || e.key === "ArrowDown") { e.preventDefault(); justerBak(e.key === "ArrowUp" ? .04 : -.04); }
  else if (/^[1-9]$/.test(e.key)) gi(+e.key - 1);
  else if (e.key === "f") document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen?.();
  else if (e.key === "q") visQR();
  else if (e.key === "+") { const n = prompt("Hva heter spilleren?"); if (n) { bliMed(n, null); kring(); } }
  else if (e.key === "m") { mobil = !mobil; vis(false); hjelp(mobil ? "Svar på mobilen" : "Muntlige svar. Gi poeng med tastene 1–9. + legger til en spiller."); }
  else if (e.key === "h") hjelp("Mellomrom: videre · ←: tilbake · 1–9: poeng av/på · +: ny spiller uten mobil · ↑ ↓: bakgrunnsmusikk · Q: QR-kode · M: med eller uten mobil · F: fullskjerm · Shift+N: nytt spill");
  else if (e.key === "N" && e.shiftKey && confirm("Vil du starte et nytt spill og nullstille poengene?")) nyttSpill();
});
flate.addEventListener("click", () => { if (vekkBak() && STEG[T.steg].t === "koble") return; videre(); });      // er lyden sperret, starter første klikk bare musikken
addEventListener("keyup", vekkBak); addEventListener("click", vekkBak);

/* ---------- snø, misteltein og overgang fra filmen ---------- */
const kan = $("#sno"), c = kan.getContext("2d"), fnugg = Array.from({ length: 150 }, () => ({ x: Math.random() * 1920, y: Math.random() * 1080, r: 1 + Math.random() * 3.2, v: 28 + Math.random() * 60, s: Math.random() * 9 }));
const granLys = girlander($("#gran").getContext("2d"), 1920, { buer: 4, topp: 6, heng: 92, tykk: 58 });
let filmSist = -1, filmTid = 0, pyntet = 0, fest = false, konf = [], sist = performance.now();
const kvister = [...document.querySelectorAll(".mt")];
function slag(t) { let a = 0, b = TAKT.length - 1; if (t >= TAKT[b]) return b + (t - TAKT[b]) / .375; if (t <= TAKT[0]) return (t - TAKT[0]) / .375; while (b - a > 1) { const m = a + b >> 1; TAKT[m] <= t ? a = m : b = m; } return a + (t - TAKT[a]) / (TAKT[b] - TAKT[a]); }
function bilde(na) {
  requestAnimationFrame(bilde);
  const dt = Math.min(.05, (na - sist) / 1000); sist = na;
  const s = STEG[T.steg].t, t = lyd.paused ? na / 1000 : lyd.currentTime, b = slag(t);
  if (logo.style.opacity > 0 || s === "film") kvister.forEach((k, i) => { const v = (i === 1 ? .24 : .20) * Math.cos(Math.PI * b); k.style.transform = `rotate(${v}rad)${i === 1 ? " scaleX(-1)" : ""}`; });
  const over = overT && !sang ? (na - overT) / 1000 : 99, myk = x => { x = Math.max(0, Math.min(1, x)); return x * x * (3 - 2 * x); };
  if (over < 2.4) lyd.volume = overV * (1 - Math.max(0, over) / 2.4) ** 2;      // elvis glir ut mens julemusikken stiger
  else if (Math.abs(lyd.volume - volMal) > .005) lyd.volume = Math.max(0, Math.min(1, lyd.volume + Math.sign(volMal - lyd.volume) * Math.min(dt * .45, Math.abs(volMal - lyd.volume))));
  if (volMal === 0 && lyd.volume < .01 && !lyd.paused) lyd.pause();
  document.querySelectorAll(".sang").forEach(e => {
    const m = e === sang ? sangNiva(e) : 0; if (e.volume !== m && !e.paused) e.volume = Math.max(0, Math.min(1, e.volume + Math.sign(m - e.volume) * Math.min(dt * (m || !sang ? (m ? 2 : .5) : 2.5), Math.abs(m - e.volume))));
    if (!m && e.volume === 0 && !e.paused) e.pause();
  });
  if (s === "vinner" && sang && !sang.paused && dans.duration) {      // danserne går ned på hvert taktslag i vinnerlåta
    let i = 0; while (i < VTAKT.length - 2 && VTAKT[i + 1] <= sang.currentTime) i++;
    const takt = VTAKT[i + 1] - VTAKT[i], av = 4 * (sang.currentTime - VTAKT[i]) / takt - 4 * dans.currentTime / dans.duration - .63;
    dans.playbackRate = Math.max(.8, Math.min(1.5, dans.duration / takt * (1 + Math.max(-.12, Math.min(.12, (av - Math.round(av)) * .6)))));
  } else if (dans.playbackRate !== 1) dans.playbackRate = 1;
  if (over < 8.5) {      // klokkespillet i skomakergata slår inn idet elvis gir seg, litt sterkere først og så rolig ned til vanlig nivå
    if (over >= 1.25 && !overInn) { overInn = true; try { bak.currentTime = 0; } catch {} }
    bak.volume = overInn ? Math.min(1, bakNiva * (1 + 1.8 * (1 - myk((over - 4) / 4.5)))) : 0;
  }
  const bm = over < 8.5 ? bak.volume : bakPaa && !(sang && !sang.ended) && (lyd.paused || lyd.volume < .1) ? bakNiva : 0; if (bm && bak.volume === 0 && bak.currentTime > .3 && bak.currentTime < 5) bak.currentTime = 0;      // elvis toner ut før julemusikken toner inn fra start
  if (bak.volume !== bm) bak.volume = Math.abs(bak.volume - bm) < .002 ? bm : Math.max(0, Math.min(1, bak.volume + Math.sign(bm - bak.volume) * Math.min(dt * (s === "film" ? Math.max(.35, bakNiva * 2.2) : sang ? .8 : .1), Math.abs(bm - bak.volume))));
  if (!bakPaa && bak.volume === 0 && !bak.paused) bak.pause();
  if (s === "film") {
    const f = film.currentTime; if (!lyd.paused) { const av = f + LYDSTART - lyd.currentTime; film.playbackRate = Math.abs(av) < .02 ? 1 : Math.max(.9, Math.min(1.1, 1 - av)); }
    if (f !== filmSist) { filmSist = f; filmTid = na; } else if (na - filmTid > 6000) { filmTid = na; return neste(); }      // står filmen stille, går vi videre
    logo.style.opacity = Math.max(0, Math.min(1, (f - TITTEL) / 1.1));
    if (f >= Math.min(SLUTT, (film.duration || 99) - .06)) { visLogo(true, true); neste(); }
  }
  c.clearRect(0, 0, 1920, 1080);
  pyntet += (((scene.classList.contains("inne") && na > granTid) || s === "koble" ? 1 : 0) - pyntet) * Math.min(1, dt * 2.2);
  if (s === "film") pyntet = 0;
  if (pyntet > .01) { c.globalAlpha = pyntet; tenn(c, granLys, b / 2); c.globalAlpha = 1; }
  if (s !== "film") {
    c.fillStyle = "#fff"; for (const q of fnugg) { q.y += q.v * dt; q.s += dt; q.x += Math.sin(q.s) * 12 * dt; if (q.y > 1090) { q.y = -8; q.x = Math.random() * 1920; } c.globalAlpha = .22 + q.r * .12; c.beginPath(); c.arc(q.x, q.y, q.r, 0, 7); c.fill(); }
    if (fest && konf.length < 130) konf.push({ x: Math.random() * 1920, y: -20, v: 160 + Math.random() * 200, a: Math.random() * 7, k: ["#ffdf90", "#c4161f", "#2d8a4e", "#fff"][Math.random() * 4 | 0] });
    if (fest) for (const q of konf) { q.y += q.v * dt; q.a += 4 * dt; if (q.y > 1100) { q.y = -20; q.x = Math.random() * 1920; } c.globalAlpha = .95; c.fillStyle = q.k; c.save(); c.translate(q.x, q.y); c.rotate(q.a); c.scale(1, Math.cos(q.a * 1.7)); c.fillRect(-9, -6, 18, 12); c.restore(); } else konf = [];
    c.globalAlpha = 1;
  }
}
function tilpass() { const k = Math.min(innerWidth / 1920, innerHeight / 1080); scene.style.transform = `scale(${k}) translate(-50%,-50%)`; }
addEventListener("resize", tilpass); tilpass();
lyd.volume = 1; if (STEG[T.steg]?.t === "film") T.steg = 0;
const forrigeSpill = T; T = NY();
{ const g = forrigeSpill, s = STEG[g.steg]; velger = !!(s && (g.steg > 0 || g.film) && g.navn.length && Date.now() - (g.naa || 0) < 6 * 36e5); }      // lastet på nytt midt i et spill: spør først
function sporFortsett() {
  const d = el("div"), g = forrigeSpill, r = el("div", "to"), lukk = f => e => { e.stopPropagation(); d.remove(); velger = false; if (f) { T = f; for (const x of T.dev) if (x) sett[x] = Date.now(); } vis(); }; d.id = "fortsett";
  const a = el("button", "knapp", "Fortsett spillet"), b = el("button", "knapp svak", "Start på nytt"); a.onclick = lukk(g); b.onclick = lukk(null); r.append(a, b);
  d.append(el("h2", "", "Vil dere fortsette der dere var?"), el("p", "regel", g.navn.map((n, i) => n + "\u00a0" + g.p[i]).join(", ")), r); d.onclick = e => e.stopPropagation(); scene.append(d); a.focus();
}
/* bare én TV-fane om gangen, advarsel før siden lukkes midt i spillet, og skjermen holdes våken */
let passiv = false;
function varsel(t) { const d = $("#buzz"); d.replaceChildren(el("p", "", t)); d.classList.add("paa"); }
try { const k = new BroadcastChannel("slaget-tv"), id = lagKode(); k.onmessage = e => { if (e.data !== id && !passiv) { passiv = true; film.pause(); dans.pause(); lyd.pause(); bak.pause(); document.querySelectorAll(".sang").forEach(e => e.pause()); varsel("Quizen er åpnet i en annen fane. Lukk denne."); } }; k.postMessage(id); } catch {}
addEventListener("beforeunload", e => { if (!passiv && (STEG[T.steg].r || STEG[T.steg].t === "tavle")) e.preventDefault(); });
film.onended = () => { if (STEG[T.steg].t === "film") { visLogo(true, true); neste(); } };
const vaaken = () => { if (document.visibilityState === "visible") navigator.wakeLock?.request("screen").catch(() => {}); };
document.addEventListener("visibilitychange", vaaken); vaaken();
function visQR() { let d = $("#qr"); if (d) return d.remove(); d = el("div"); d.id = "qr"; d.append(tegnQR(MOBIL + "#" + ROM, 14), el("p", "", "Skann koden. Skriv samme navn som før, så beholder du poengene.")); d.onclick = () => d.remove(); scene.append(d); }

vis(); if (velger) sporFortsett(); requestAnimationFrame(bilde);
if (NETT.paa) kobleTil(ROM, "tv", fraMobil, ok => { nettfeil = ok ? "" : "Ingen kontakt med mobilene. Prøver igjen …"; hjelp(""); if (ok) kring(); }).then(x => {
  sendUt = x; kring(); let for_ = "";
  setInterval(() => { if (passiv) return; kring(); const b = T.navn.map((n, i) => borte(i)).join(); if (b !== for_) { for_ = b; tegnSpillere(); visListe(); hjelp(""); } }, 4000);
});
