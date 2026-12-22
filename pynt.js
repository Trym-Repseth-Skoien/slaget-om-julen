// Tegner grangirlander med julekuler og lys. Lysene returneres, så de kan blinke i takt.
function girlander(c, B, { buer = 3, topp = -14, heng = 95, tykk = 46, kuler = true, fro = 7 } = {}) {
  let s = fro; const R = () => (s = s * 16807 % 2147483647) / 2147483647, lys = [], pynt = [];
  const bw = B / buer, y = x => { const u = (x % bw) / bw * 2 - 1; return topp + heng * (1 - u * u); };
  c.lineCap = "round";
  for (let lag = 0; lag < 4; lag++) for (let x = -20; x < B + 20; x += 2.2) {
    const x0 = Math.max(0, Math.min(B - 1, x)), h = (y(Math.min(B - 1, x0 + 3)) - y(Math.max(0, x0 - 3))) / 6, r = Math.atan(h), side = R() < .5 ? -1 : 1, v = r + side * (.5 + R() * .75), l = tykk * (.55 + R() * .6) * (1 - lag * .12);
    const px = x + (R() - .5) * 10, py = y(x0) + (R() - .5) * tykk * .3, lysstyrke = 10 + lag * 6 + R() * 9;
    c.strokeStyle = `hsl(${128 + R() * 24} ${32 + R() * 18}% ${lysstyrke}%)`; c.lineWidth = tykk * (.035 + R() * .03);
    c.beginPath(); c.moveTo(px, py); c.quadraticCurveTo(px + Math.cos(v) * l * .5, py + Math.sin(v) * l * .5, px + Math.cos(v) * l, py + Math.sin(v) * l + l * .12); c.stroke();
  }
  for (let i = 0; i < buer * 9; i++) { const x = (i + .5) * bw / 9 + (R() - .5) * bw * .03; lys.push({ x, y: y(x) + (R() - .5) * tykk * .7, n: i }); }
  if (kuler) for (let b = 0; b < buer; b++) for (const [u, r, f] of [[.22, .36, 0], [.5, .5, 1], [.78, .36, 0]]) pynt.push([(b + u) * bw, r * tykk, (f + b) % 2]);
  for (const [x, r, f] of pynt) {
    const cy = y(x) + tykk * .45 + r, [a, m, d] = f ? ["#fff3c4", "#d99a2b", "#6b3d06"] : ["#ff8d86", "#c4161f", "#4d0409"];
    c.strokeStyle = "#e9c36a"; c.lineWidth = 2; c.beginPath(); c.moveTo(x, y(x)); c.lineTo(x, cy - r); c.stroke();
    c.save(); c.shadowColor = "#000a"; c.shadowBlur = r * .6; c.shadowOffsetY = r * .25; const g = c.createRadialGradient(x - r * .35, cy - r * .4, r * .05, x, cy, r); g.addColorStop(0, a); g.addColorStop(.35, m); g.addColorStop(1, d); c.fillStyle = g; c.beginPath(); c.arc(x, cy, r, 0, 7); c.fill(); c.restore();
    c.fillStyle = "#e9c36a"; c.fillRect(x - r * .2, cy - r * 1.18, r * .4, r * .26);
    c.fillStyle = "#fff9"; c.beginPath(); c.ellipse(x - r * .38, cy - r * .42, r * .2, r * .12, -.7, 0, 7); c.fill();
  }
  return lys;
}
function tenn(c, lys, slag, st = 1) {
  c.save(); c.globalCompositeOperation = "lighter";
  for (const p of lys) { const a = .45 + .55 * Math.pow(.5 + .5 * Math.cos(Math.PI * (slag + p.n)), 2), r = 30 * st, g = c.createRadialGradient(p.x, p.y, 0, p.x, p.y, r); g.addColorStop(0, `rgba(255,246,214,${a})`); g.addColorStop(.16, `rgba(255,205,110,${a * .85})`); g.addColorStop(1, "rgba(255,150,40,0)"); c.fillStyle = g; c.fillRect(p.x - r, p.y - r, 2 * r, 2 * r); }
  c.restore();
}
