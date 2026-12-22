"use strict";
const $ = s => document.querySelector(s), scene = $("#scene"), flate = $("#flate"), film = $("#film"), dans = $("#dans"), lyd = $("#musikk"), logo = $("#logo");
const LYDSTART = 1.5, TITTEL = 35.6, SLUTT = 39.9;              // sekunder: hvor låta starter, når tittelen kommer, når filmen går over i quizen
const el = (t, k, tekst) => { const e = document.createElement(t); if (k) e.className = k; if (tekst != null) e.textContent = tekst; return e; };

/* ---------- tilstand, lagres så spillet tåler at siden lastes på nytt ---------- */
const NY = () => ({ navn: [...SPILLERE], p: SPILLERE.map(() => 0), steg: 0, fase: 0, alle: {}, svar: {}, delt: {}, buzz: {}, dev: SPILLERE.map(() => null), innsats: {} });
let T = NY(), lagret = null;                                     // lagret: et avbrutt spill som kan fortsettes
try { const g = JSON.parse(localStorage.getItem("slaget")); if (g && g.alle && g.dev && g.navn && g.p.length === g.navn.length) T = g; } catch {}
const G = () => T.alle[T.steg] ??= {}, BZ = () => T.buzz[T.steg] ??= { n: -1, ute: [] };      // poeng gitt og buzzer på dette steget
const sk = () => T.steg + ":" + (["finale", "spor"].includes(STEG[T.steg].t) ? T.fase : 0), SV = k => T.svar[k ?? sk()] ??= {};
const lagre = () => { try { localStorage.setItem("slaget", JSON.stringify(lagret || T)); } catch {} };

/* ---------- alle steg i rekkefølge ---------- */
const STEG = [{ t: "oppsett" }, ...(NETT.paa ? [{ t: "koble" }] : []), { t: "vent" }, { t: "film" }, { t: "navn" }];
RUNDER.forEach((r, i) => {
  STEG.push({ t: "runde", r, nr: i + 1 });
  r.sporsmal.forEach((s, j) => STEG.push({ t: r.type, r, s, nr: j + 1 }));
  if (r.type !== "finale") STEG.push({ t: "tavle", siste: i === RUNDER.length - 2 });
});
STEG.push({ t: "vinner" });
const faser = s => ({ valg: 1, spor: s.s && s.s.spor ? s.s.spor.length : 0, pek: NETT.paa ? 1 : 0, tall: 1, emoji: 1, finale: 2 }[s.t] || 0);

function nyttSpill() { lagret = null; T = { ...NY(), navn: T.navn, p: T.navn.map(() => 0), dev: T.dev }; fest = false; flate.style.justifyContent = ""; lyd.pause(); vis(); }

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
const spillLyd = fra => { try { lyd.currentTime = fra; lyd.play().catch(() => {}); } catch {} };

/* ---------- poeng ---------- */
const verdi = s => s.t === "spor" ? Math.max(1, s.s.spor.length - Math.max(0, Math.min(T.fase, s.s.spor.length - 1))) * 100 : s.t === "emoji" && Object.values(G()).some(Boolean) ? 100 : s.r.poeng;
function gi(i) {
  const s = STEG[T.steg];
  if (!s.r || !s.s || i >= T.navn.length) return;
  if (BZ().n >= 0) BZ().n = -1;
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
  visBuzz();
  const f = $("#spillere"); f.replaceChildren();
  T.navn.forEach((n, i) => {
    const b = el("button", G()[i] ? "ja" : SV()[i] !== undefined && T.fase < faser(STEG[T.steg]) ? (["spor", "emoji"].includes(STEG[T.steg].t) ? "bom" : "svart") : ""); b.append(el("i", "", i + 1), el("span", "", n), el("b", "", T.p[i]));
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
let hjelpTid;
function hjelp(t) { const h = $("#hjelp"); h.textContent = t || ""; h.style.opacity = 1; clearTimeout(hjelpTid); hjelpTid = setTimeout(() => h.style.opacity = 0, 6000); }

function sluttbilde() {                                          // siste filmbilde går over i nissen som danser videre
  film.pause();
  if (dans.readyState >= 2) { dans.play().catch(() => {}); dans.style.opacity = 1; }
}
function visLogo(paa, brat) { logo.classList.toggle("myk", !brat); logo.style.opacity = paa ? 1 : 0; }

function vis(nyttSteg = true) {
  const s = STEG[T.steg]; clearTimeout(klokke); lagre();
  const inne = !!s.r || s.t === "tavle";
  scene.classList.toggle("inne", inne); scene.classList.toggle("start", s.t === "oppsett" || s.t === "koble"); scene.classList.toggle("medspill", inne && s.t !== "tavle" && s.t !== "runde");
  if (s.t !== "film") { film.pause(); if (!["oppsett", "koble", "vent"].includes(s.t)) sluttbilde(); else { film.style.opacity = 0; dans.style.opacity = 0; } }
  visLogo(["vent", "navn"].includes(s.t), false);
  flate.className = nyttSteg ? "ut" : ""; flate.style.paddingBottom = inne && s.t !== "tavle" && s.t !== "runde" ? "" : "60px";
  flate.replaceChildren(); hjelp("");
  volum(s.t === "film" ? 1 : s.t === "vinner" ? .9 : s.t === "navn" ? .45 : .12);
  VIS[s.t](s, flate); tegnSpillere(); kring();
}
const hode = (s, f) => f.append(el("div", "lite", `${s.r.navn}  ·  ${s.nr} av ${s.r.sporsmal.length}`));
const svar = (f, t, n) => { const d = el("div", "svar"); d.append(el("div", "gull", t)); if (n) d.append(el("p", "", n)); f.append(d); };
const VIS = {
  oppsett(s, f) {
    f.append(el("h2", "", "Hvem er med?"));
    const g = el("div", "felt"), inn = [];
    for (let i = 0; i < 6; i++) { const l = el("label", "", "Spiller " + (i + 1)), x = el("input"); x.value = T.navn[i] || ""; x.maxLength = 14; l.append(x); g.append(l); inn.push(x); }
    const b = el("button", "knapp", "Klar til fest");
    b.onclick = e => { e.stopPropagation(); const n = inn.map(x => x.value.trim()).filter(Boolean); if (n.length < 2) return inn[n.length].focus(); const dev = T.dev, gml = T.navn; lagret = null; T = { ...NY(), navn: n, p: n.map(() => 0), dev: n.map((x, i) => gml[i] === x ? dev[i] ?? null : null), steg: 1 }; document.documentElement.requestFullscreen?.().catch(() => {}); vis(); };
    b.style.margin = "0 14px"; const rad = el("div"); rad.append(b);
    if (lagret) { const k = el("button", "knapp dus", "Fortsett forrige spill"); k.style.margin = "0 14px"; k.onclick = e => { e.stopPropagation(); T = lagret; lagret = null; document.documentElement.requestFullscreen?.().catch(() => {}); vis(); }; rad.append(k); }
    f.append(g, rad); g.onclick = e => e.stopPropagation();
  },
  koble(s, f) {
    f.append(el("h2", "", "Bli med på mobilen")); const r = el("div", "koble"), l = el("div", "liste"), adr = MOBIL + "#" + ROM;
    try { r.append(tegnQR(adr)); } catch { r.append(el("p", "regel", adr)); }
    l.id = "liste"; r.append(l); f.append(r, el("p", "lite", "Skann koden med kameraet og velg navnet ditt")); visListe();
  },
  vent() {},
  film() {
    film.style.opacity = 1; dans.style.opacity = 0; film.currentTime = 0; visLogo(false, true);
    film.play().then(() => spillLyd(LYDSTART)).catch(() => { spillLyd(41.4); neste(); });
  },
  navn(s, f) { if (lyd.paused) spillLyd(41.4); const d = el("div", "navn"); T.navn.forEach((n, i) => { const x = el("span", "", n); x.style.animationDelay = .5 + i * .74 + "s"; d.append(x); }); f.append(d); },
  runde(s, f) { pling([523, 659, 784, 1047]); f.append(el("div", "lite", s.r.type === "finale" ? "Siste runde" : "Runde " + s.nr), el("h1", "", s.r.navn), el("p", "regel", NETT.paa ? s.r.regel : s.r.muntlig)); },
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
    hode(s, f); f.append(el("div", "q", s.s.q)); if (!T.fase) return f.append(el("p", "regel", NETT.paa ? "Stem på mobilen" : "Tre … to … én … pek!"));
    const a = stemmer(), m = Math.max(1, ...a), t = el("div", "tavle"); T.navn.map((n, i) => ({ n, a: a[i] })).filter(x => x.a).sort((x, y) => y.a - x.a).forEach(x => { const d = el("div"); if (x.a < m) d.style.background = "#2a060bd9"; d.append(el("span", "", x.n), el("b", "", x.a)); d.style.fontSize = "42px"; t.append(d); }); f.append(t);
  },
  tall(s, f) { hode(s, f); f.append(el("div", "q", s.s.q)); if (!T.fase) return f.append(tid(30)); svar(f, s.s.f, s.s.n); visSvar(f, i => Math.abs(SV()[i] - s.s.a)); },
  emoji(s, f) { hode(s, f); f.append(el("div", "emoji", s.s.q)); if (T.fase) svar(f, s.s.f); },
  finale(s, f) {
    f.append(el("div", "lite", "Tema: " + s.s.tema));
    if (T.fase === 0) {
      f.append(el("h2", "", "Hvor mye tør du å satse?")); const g = el("div", "felt");
      T.navn.forEach((n, i) => { const maks = Math.max(100, T.p[i]), l = el("label", "", `${n} (maks ${maks})`), x = el("input"); x.type = "number"; x.min = 0; x.max = maks; x.step = 50; x.value = T.innsats[i] ?? 100;
        x.oninput = () => { T.innsats[i] = Math.max(0, Math.min(maks, Math.round(+x.value || 0))); lagre(); }; x.onchange = () => x.value = T.innsats[i]; T.innsats[i] = +x.value; x.dataset.i = i; l.append(x); g.append(l); });
      g.onclick = e => e.stopPropagation(); f.append(g);
    } else { f.append(el("div", "q", s.s.q), el("p", "regel", s.s.hint)); T.fase === 1 ? f.append(tid(45)) : svar(f, s.s.f); if (T.fase === 2) { visSvar(f, i => i, T.steg + ":1"); } }
  },
  tavle(s, f) { f.append(el("h2", "", s.siste ? "Stillingen før Slaget" : "Stillingen")); const t = el("div", "tavle"); rekke().forEach((x, i) => { const d = el("div"); d.style.animationDelay = .15 * (T.navn.length - i) + "s"; d.append(el("b", "", i + 1), el("span", "", x.n), el("b", "", x.p)); d.lastChild.style.width = "auto"; t.append(d); }); f.append(t); },
  vinner(s, f) {
    const r = rekke(), v = r.filter(x => x.p === r[0].p).map(x => x.n); pling([523, 659, 784, 1047, 1319], .14); spillLyd(LYDSTART + 6); fest = true;
    f.style.justifyContent = "flex-start"; f.append(el("div", "lite", v.length > 1 ? "Delt seier i Slaget om julen" : "Vinner av Slaget om julen"), el("h1", "", v.join(" og ")), el("h2", "", r[0].p + " poeng"));
    const b = el("button", "knapp igjen", "Spill på nytt"); b.onclick = e => { e.stopPropagation(); nyttSpill(); }; f.append(b);
  }
};
function neste() {
  const s = STEG[T.steg]; if (s.t === "oppsett" || BZ().n >= 0) return;
  if (T.fase < faser(s)) {
    if (["spor", "emoji"].includes(s.t) && T.dev.some(Boolean) && T.dev.every((d, i) => !d || G()[i])) T.fase = faser(s) - 1;      // alle har svart riktig
    T.fase++; if (T.fase === faser(s)) pling([659, 880]); else pling([440]);
    if (s.t === "finale" && T.fase === 2) { T.alle[T.steg] = {}; T.navn.forEach((n, i) => T.p[i] -= T.innsats[i] || 0); }
    if (T.fase === faser(s)) delUt(s);
    return vis(false);
  }
  if (T.steg < STEG.length - 1) { T.steg++; T.fase = 0; vis(); }
}
function forrige() {
  if (T.steg <= 1 || BZ().n >= 0) return;
  const s = STEG[T.steg];
  if (s.t === "finale" && T.fase === 2) T.navn.forEach((n, i) => T.p[i] += G()[i] ? -(T.innsats[i] || 0) : (T.innsats[i] || 0));
  if (T.fase > 0) { T.fase--; if (s.t === "finale" && T.fase === 1) { T.alle[T.steg] = {}; delete T.delt[T.steg]; } return vis(false); }
  T.steg--; T.fase = faser(STEG[T.steg]); fest = false; flate.style.justifyContent = ""; vis();
}

/* ---------- mobilene ---------- */
let ROM; try { ROM = localStorage.getItem("slaget-rom"); } catch {} ROM ||= lagKode(); try { localStorage.setItem("slaget-rom", ROM); } catch {}
const MOBIL = NETT.mobil || new URL("mobil.html", location.href).href.split("#")[0];
let sendUt;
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
  if (s.t === "finale") vant = e.filter(x => rens(x[1]).includes(s.s.nokkelord));
  T.delt[T.steg] = 1; vant.forEach(x => { if (!G()[x[0]]) gi(+x[0]); });
}
function visSvar(f, orden, k) { const v = SV(k), d = el("p", "regel svarene"); Object.keys(v).map(Number).sort((a, b) => orden(a) - orden(b)).forEach(i => d.append(el("span", G()[i] ? "vant" : "", T.navn[i] + ": " + v[i]))); f.append(d); }
function visListe() { const l = $("#liste"); if (l) l.replaceChildren(...T.navn.map((n, i) => { const d = el("div", T.dev[i] ? "med" : "", (T.dev[i] ? "✓ " : "") + n); d.title = "Klikk for å frigjøre navnet"; d.onclick = e => { e.stopPropagation(); T.dev[i] = null; lagre(); visListe(); kring(); }; return d; })); }
function visBuzz() { const b = BZ().n, d = $("#buzz"); d.classList.toggle("paa", b >= 0); if (b >= 0) d.replaceChildren(el("div", "gull", T.navn[b] + " svarer!"), el("p", "", "J: riktig · N: feil")); }
function dom(ok) {
  const b = BZ(), i = b.n, s = STEG[T.steg]; b.n = -1;
  if (ok) { if (!G()[i]) gi(i); T.fase = faser(s); vis(false); } else { b.ute.push(i); pling([220, 165]); lagre(); tegnSpillere(); kring(); }
}
function kring() {
  if (!sendUt) return; const s = STEG[T.steg], f = s.s && T.fase >= faser(s), ut = { t: s.t, tid: Date.now(), steg: T.steg, fase: T.fase, navn: T.navn, p: T.p, dev: T.dev, gitt: G(), svar: s.t === "pek" || s.t === "tall" || s.t === "finale" || s.t === "valg" ? SV() : {}, har: Object.keys(SV()).map(Number), buzz: BZ().n, ute: BZ().ute, fors: T.navn.map((n, i) => (BZ().f || {})[i] || 0), ferdig: !!f, lost: Object.values(G()).some(Boolean) };
  if (["valg", "pek", "tall", "spor", "emoji"].includes(s.t)) ut.q = s.s.q; if (s.t === "spor") ut.siste = T.fase === faser(s) - 1; if (s.t === "valg") { ut.v = s.s.v; if (T.fase) ut.r = s.s.r; }
  if (s.t === "finale") { ut.tema = s.s.tema; ut.maks = T.p.map(x => Math.max(100, x)); if (T.fase) ut.q = s.s.q; }
  sendUt(ut);
}
const forsok = () => BZ().f ??= {};                               // antall forsøk per spiller i emojirunden
function fraMobil(m) {                                            // alt fra mobilene kontrolleres før det brukes
  if (m.fra !== "m") return; if (m.t === "hei") return kring(); if (typeof m.dev !== "string" || m.dev.length > 20) return;
  const s = STEG[T.steg], i = T.dev.indexOf(m.dev);
  if (m.t === "med") { if (i < 0 && Number.isInteger(m.i) && m.i >= 0 && m.i < T.navn.length && !T.dev[m.i]) { T.dev[m.i] = m.dev; pling([659, 988]); lagre(); visListe(); } return kring(); }
  if (m.t === "bytt") { if (i >= 0 && ["oppsett", "koble", "vent"].includes(s.t)) { T.dev[i] = null; lagre(); visListe(); } return kring(); }
  if (i < 0 || m.k !== sk() || !s.s) return;
  if (m.t === "buzz") { const b = BZ(); if (s.t === "emoji" && T.fase < faser(s) && b.n < 0 && !b.ute.includes(i) && !Object.values(G()).some(Boolean)) { b.n = i; pling([988, 1319], .16); lagre(); tegnSpillere(); } return kring(); }
  if (m.t !== "svar" || T.fase >= faser(s) || (s.t === "emoji" ? m.n !== (forsok()[i] || 0) : SV()[i] !== undefined)) return kring();
  let v = m.v; const nr = Number.isFinite(v), hel = n => Number.isInteger(v) && v >= 0 && v < n;
  if (s.t === "valg" ? !hel(s.s.v.length) : s.t === "pek" ? !hel(T.navn.length) : s.t === "tall" ? !nr : !["finale", "spor", "emoji"].includes(s.t)) return;
  if (["spor", "emoji"].includes(s.t)) {
    if (typeof v !== "string" || G()[i]) return kring();
    SV()[i] = v = v.slice(0, 40); if (s.t === "emoji") forsok()[i] = (forsok()[i] || 0) + 1;
    if (riktig(v, s.s.godta)) return gi(i);
    pling([220, 185], .06); lagre(); tegnSpillere(); return kring();
  }
  if (s.t === "finale") { if (T.fase === 0) { if (!nr) return; v = T.innsats[i] = Math.max(0, Math.min(Math.max(100, T.p[i]), Math.round(v))); const x = $(`input[data-i="${i}"]`); if (x) x.value = v; } else { if (typeof v !== "string") return; v = v.slice(0, 40); } }
  SV()[i] = v; pling([880], .05); lagre(); tegnSpillere(); kring();
}

/* ---------- styring ---------- */
addEventListener("keydown", e => {
  if (e.target.tagName === "INPUT") { if (e.key === "Enter") { e.target.blur(); if (STEG[T.steg].t === "oppsett") $(".knapp").click(); } return; }
  if ([" ", "ArrowRight", "Enter", "PageDown"].includes(e.key)) { e.preventDefault(); if (!e.repeat) neste(); }
  else if (["ArrowLeft", "PageUp"].includes(e.key)) { e.preventDefault(); forrige(); }
  else if (BZ().n >= 0 && ["j", "n"].includes(e.key)) dom(e.key === "j");
  else if (/^[1-9]$/.test(e.key)) gi(+e.key - 1);
  else if (e.key === "f") document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen?.();
  else if (e.key === "h") hjelp("Mellomrom: videre · ←: tilbake · 1–6: poeng av/på · F: fullskjerm · Shift+N: nytt spill");
  else if (e.key === "N" && e.shiftKey && confirm("Vil du starte et nytt spill og nullstille poengene?")) nyttSpill();
});
flate.addEventListener("click", () => neste());

/* ---------- snø, misteltein og overgang fra filmen ---------- */
const kan = $("#sno"), c = kan.getContext("2d"), fnugg = Array.from({ length: 150 }, () => ({ x: Math.random() * 1920, y: Math.random() * 1080, r: 1 + Math.random() * 3.2, v: 28 + Math.random() * 60, s: Math.random() * 9 }));
const granLys = girlander($("#gran").getContext("2d"), 1920, { buer: 4, topp: 6, heng: 92, tykk: 58 });
let pyntet = 0, fest = false, konf = [], sist = performance.now();
const kvister = [...document.querySelectorAll(".mt")];
function slag(t) { let a = 0, b = TAKT.length - 1; if (t >= TAKT[b]) return b + (t - TAKT[b]) / .375; if (t <= TAKT[0]) return (t - TAKT[0]) / .375; while (b - a > 1) { const m = a + b >> 1; TAKT[m] <= t ? a = m : b = m; } return a + (t - TAKT[a]) / (TAKT[b] - TAKT[a]); }
function bilde(na) {
  const dt = Math.min(.05, (na - sist) / 1000); sist = na;
  const s = STEG[T.steg].t, t = lyd.paused ? na / 1000 : lyd.currentTime, b = slag(t);
  if (logo.style.opacity > 0 || s === "film") kvister.forEach((k, i) => { const v = (i === 1 ? .24 : .20) * Math.cos(Math.PI * b); k.style.transform = `rotate(${v}rad)${i === 1 ? " scaleX(-1)" : ""}`; });
  if (Math.abs(lyd.volume - volMal) > .005) lyd.volume = Math.max(0, Math.min(1, lyd.volume + Math.sign(volMal - lyd.volume) * Math.min(dt * .45, Math.abs(volMal - lyd.volume))));
  if (s === "film") {
    const f = film.currentTime; if (!lyd.paused) { const av = f + LYDSTART - lyd.currentTime; film.playbackRate = Math.abs(av) < .02 ? 1 : Math.max(.9, Math.min(1.1, 1 - av)); }
    logo.style.opacity = Math.max(0, Math.min(1, (f - TITTEL) / 1.1));
    if (f >= Math.min(SLUTT, (film.duration || 99) - .06)) { visLogo(true, true); neste(); }
  }
  c.clearRect(0, 0, 1920, 1080);
  pyntet += ((scene.classList.contains("inne") || s === "oppsett" ? 1 : 0) - pyntet) * Math.min(1, dt * 2.2);
  if (pyntet > .01) { c.globalAlpha = pyntet; tenn(c, granLys, b / 2); c.globalAlpha = 1; }
  if (s !== "film") {
    c.fillStyle = "#fff"; for (const q of fnugg) { q.y += q.v * dt; q.s += dt; q.x += Math.sin(q.s) * 12 * dt; if (q.y > 1090) { q.y = -8; q.x = Math.random() * 1920; } c.globalAlpha = .22 + q.r * .12; c.beginPath(); c.arc(q.x, q.y, q.r, 0, 7); c.fill(); }
    if (fest && konf.length < 130) konf.push({ x: Math.random() * 1920, y: -20, v: 160 + Math.random() * 200, a: Math.random() * 7, k: ["#ffdf90", "#c4161f", "#2d8a4e", "#fff"][Math.random() * 4 | 0] });
    if (fest) for (const q of konf) { q.y += q.v * dt; q.a += 4 * dt; if (q.y > 1100) { q.y = -20; q.x = Math.random() * 1920; } c.globalAlpha = .95; c.fillStyle = q.k; c.save(); c.translate(q.x, q.y); c.rotate(q.a); c.scale(1, Math.cos(q.a * 1.7)); c.fillRect(-9, -6, 18, 12); c.restore(); } else konf = [];
    c.globalAlpha = 1;
  }
  requestAnimationFrame(bilde);
}
function tilpass() { const k = Math.min(innerWidth / 1920, innerHeight / 1080); scene.style.transform = `scale(${k}) translate(-50%,-50%)`; }
addEventListener("resize", tilpass); tilpass();
lyd.volume = 1; if (STEG[T.steg]?.t === "film") T.steg = STEG.findIndex(x => x.t === "vent");
{ const g = T; T = { ...NY(), navn: g.navn, p: g.navn.map(() => 0), dev: g.navn.map(() => null) };      // siden er lastet på nytt: alt starter forfra, også mobilene
  if (STEG[g.steg] && !["oppsett", "koble", "vent", "vinner"].includes(STEG[g.steg].t)) lagret = g; }
vis(); requestAnimationFrame(bilde);
if (NETT.paa) kobleTil(ROM, "tv", fraMobil, ok => { hjelp(ok ? "" : "Ingen kontakt med mobilene. Prøver igjen …"); if (ok) kring(); }).then(x => { sendUt = x; kring(); setInterval(kring, 4000); });
