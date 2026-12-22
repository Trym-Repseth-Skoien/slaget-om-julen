// Lager QR-kode (byte-modus, feilretting M, versjon 1-6) som rutenett av true/false
function lagQR(tekst) {
  const d = [...new TextEncoder().encode(tekst)], V = [[16, 10, 1], [28, 16, 1], [44, 26, 1], [64, 18, 2], [86, 24, 2], [108, 16, 4]];
  const v = V.findIndex(x => x[0] - 2 >= d.length); if (v < 0) throw Error("For lang adresse til QR-kode");
  const [D, E, B] = V[v], N = 21 + 4 * v, bits = [], put = (x, n) => { while (n--) bits.push(x >> n & 1); };
  put(4, 4); put(d.length, 8); d.forEach(x => put(x, 8)); put(0, Math.min(4, D * 8 - bits.length)); while (bits.length % 8) bits.push(0);
  const cw = []; for (let i = 0; i < bits.length; i += 8) cw.push(parseInt(bits.slice(i, i + 8).join(""), 2)); for (let p = 0xEC; cw.length < D; p ^= 0xEC ^ 0x11) cw.push(p);
  const ex = [], lg = []; for (let i = 0, x = 1; i < 255; i++) { ex[i] = x; lg[x] = i; x = x * 2 ^ (x > 127 ? 0x11D : 0); }
  const mul = (a, b) => a && b ? ex[(lg[a] + lg[b]) % 255] : 0;
  let g = [1]; for (let i = 0; i < E; i++) { const n = Array(g.length + 1).fill(0); g.forEach((c, j) => { n[j] ^= c; n[j + 1] ^= mul(c, ex[i]); }); g = n; }
  const bl = [], ec = [], L = D / B;
  for (let b = 0; b < B; b++) { const x = cw.slice(b * L, b * L + L), r = [...x, ...Array(E).fill(0)]; for (let i = 0; i < L; i++) { const f = r[i]; if (f) g.forEach((c, j) => r[i + j] ^= mul(c, f)); } bl.push(x); ec.push(r.slice(L)); }
  const alt = []; for (let i = 0; i < L; i++) bl.forEach(x => alt.push(x[i])); for (let i = 0; i < E; i++) ec.forEach(x => alt.push(x[i]));
  const M = Array.from({ length: N }, () => Array(N).fill(null)), sett = (r, c, x) => { if (r >= 0 && c >= 0 && r < N && c < N) M[r][c] = x; };
  for (const [r0, c0] of [[0, 0], [0, N - 7], [N - 7, 0]]) for (let r = -1; r < 8; r++) for (let c = -1; c < 8; c++) { const k = Math.max(Math.abs(r - 3), Math.abs(c - 3)); sett(r0 + r, c0 + c, k !== 2 && k !== 4); }
  if (v) { const a = N - 7; for (let r = -2; r < 3; r++) for (let c = -2; c < 3; c++) sett(a + r, a + c, Math.max(Math.abs(r), Math.abs(c)) !== 1); }
  for (let i = 8; i < N - 8; i++) { M[6][i] = i % 2 === 0; M[i][6] = i % 2 === 0; }
  const F = []; for (let i = 0; i < 6; i++) F.push([i, 8]); F.push([7, 8], [8, 8], [8, 7]); for (let i = 5; i >= 0; i--) F.push([8, i]);
  const F2 = []; for (let i = 0; i < 8; i++) F2.push([8, N - 1 - i]); for (let i = 0; i < 7; i++) F2.push([N - 7 + i, 8]);
  [...F, ...F2].forEach(([r, c]) => M[r][c] = false); M[N - 8][8] = true;
  const fri = M.map(r => r.map(x => x === null)), s = alt.flatMap(x => [7, 6, 5, 4, 3, 2, 1, 0].map(i => x >> i & 1)); let k = 0;
  for (let c = N - 1, opp = true; c > 0; c -= 2, opp = !opp) { if (c === 6) c--; for (let i = 0; i < N; i++) for (const q of [c, c - 1]) { const r = opp ? N - 1 - i : i; if (fri[r][q]) M[r][q] = !!s[k++]; } }
  const maske = [(r, c) => (r + c) % 2, r => r % 2, (r, c) => c % 3, (r, c) => (r + c) % 3, (r, c) => ((r >> 1) + (c / 3 | 0)) % 2, (r, c) => r * c % 2 + r * c % 3, (r, c) => (r * c % 2 + r * c % 3) % 2, (r, c) => ((r + c) % 2 + r * c % 3) % 2];
  let best;
  maske.forEach((f, m) => {
    const R = M.map((r, i) => r.map((x, j) => fri[i][j] && f(i, j) === 0 ? !x : x)); let z = m << 10; for (let i = 14; i > 9; i--) if (z >> i & 1) z ^= 0x537 << i - 10; z = (m << 10 | z) ^ 0x5412;
    for (const G of [F, F2]) G.forEach(([r, c], i) => R[r][c] = !!(z >> i & 1)); R[N - 8][8] = true;
    let p = 0; for (const X of [R, R[0].map((_, j) => R.map(r => r[j]))]) for (const r of X) { let n = 1; for (let i = 1; i <= N; i++) if (r[i] === r[i - 1]) n++; else { if (n > 4) p += n - 2; n = 1; } if (/10111010000|00001011101/.test(r.map(Number).join(""))) p += 40; }
    if (!best || p < best.p) best = { p, R };
  });
  return best.R;
}
function tegnQR(tekst, px = 12) {
  const q = lagQR(tekst), n = q.length + 8, k = document.createElement("canvas"); k.width = k.height = n * px; const c = k.getContext("2d");
  c.fillStyle = "#fff"; c.fillRect(0, 0, k.width, k.width); c.fillStyle = "#1d0307"; q.forEach((r, i) => r.forEach((x, j) => x && c.fillRect((j + 4) * px, (i + 4) * px, px, px))); return k;
}
