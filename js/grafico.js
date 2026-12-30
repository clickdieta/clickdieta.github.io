// Gráfico de linhas em SVG, com leitura ponto a ponto pelo mouse, toque ou setas do teclado. A tabela dos valores fica em ferramentas.js.
const h = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]), r1 = (v) => Math.round(v * 10) / 10;
export function marcas(a, b, n) {
  const bruto = (b - a) / n || 1, p = 10 ** Math.floor(Math.log10(bruto)), s = [1, 2, 2.5, 5, 10].find((m) => m * p >= bruto * .999) * p, out = [];
  for (let v = Math.ceil(a / s - 1e-9) * s; v <= b + s * 1e-9; v += s) out.push(+v.toPrecision(12));
  return out;
}
// o: { series: [{ nome, cor, pts: [[x, y ou null]] }], x: { nome, fmt }, y: { nome, fmt, zero }, pontos: [{ x, y, t }], vertical: { x, t }, rotulo, ler(x) -> [título, [[cor, valor, nome]]], escolher(x), marcado }
export function grafico(el, o) {
  const W = Math.max(280, Math.round(el.clientWidth)), estreito = W < 560, H = estreito ? 270 : 340, xs = [...new Set(o.series.flatMap((s) => s.pts.map((p) => p[0])))].sort((a, b) => a - b);
  const X = [...xs, ...(o.pontos ?? []).map((p) => p.x), ...(o.vertical ? [o.vertical.x] : [])], Y = [...o.series.flatMap((s) => s.pts.map((p) => p[1])), ...(o.pontos ?? []).map((p) => p.y)].filter((v) => v != null);
  let x0 = Math.min(...X), x1 = Math.max(...X), y0 = o.y.zero ? 0 : Math.min(...Y), y1 = Math.max(...Y); if (o.x.zero) x0 = 0; if (x1 - x0 < 1e-9) { x0 -= 1; x1 += 1; }
  const folga = (y1 - y0) * .08 || Math.max(1, Math.abs(y1) * .1); if (!o.y.zero) y0 = Math.max(0, y0 - folga); y1 += folga; if (o.y.max != null) y1 = Math.min(y1, o.y.max);
  const ty = marcas(y0, y1, estreito ? 4 : 5), m = { l: Math.max(34, ...ty.map((v) => 14 + 7.4 * o.y.fmt(v).length)), r: estreito ? 14 : 20, t: 40, b: 46 };
  const sx = (v) => m.l + ((v - x0) / (x1 - x0)) * (W - m.l - m.r), sy = (v) => H - m.b - ((v - y0) / (y1 - y0)) * (H - m.t - m.b), nx = Math.max(3, Math.round((W - m.l - m.r) / 95)), tx = [0, 1, 2, 3].map((k) => marcas(x0, x1, nx + k)).find((q) => q.length > 2) ?? marcas(x0, x1, nx);
  const linha = (pts) => { let d = '', sobe = true; for (const [x, y] of pts) { if (y == null) { sobe = true; continue; } d += `${sobe ? 'M' : 'L'}${r1(sx(x))} ${r1(sy(y))}`; sobe = false; } return d; };
  // rótulos ao lado dos pontos: à direita ou, sem espaço, à esquerda; e um não cobre o outro
  const usados = [], largura = (t) => 7.2 * t.length, livre = (b) => usados.every((u) => b[2] < u[0] || b[0] > u[2] || b[3] < u[1] || b[1] > u[3]) && b[0] >= m.l && b[2] <= W && b[1] >= m.t - 26 && b[3] <= H - m.b,
    cruza = (b) => o.series.some((s) => s.pts.some((p, i) => { const q = s.pts[i + 1]; if (p[1] == null || q?.[1] == null) return false; const x = [sx(p[0]), sx(q[0])], y = [sy(p[1]), sy(q[1])]; for (let k = 0; k <= 8; k++) { const u = x[0] + ((x[1] - x[0]) * k) / 8, v = y[0] + ((y[1] - y[0]) * k) / 8; if (u > b[0] && u < b[2] && v > b[1] && v < b[3]) return true; } return false; })) || (o.vertical && sx(o.vertical.x) > b[0] && sx(o.vertical.x) < b[2]);
  let textos = ''; const por = (t, x, y, cl) => { const w = largura(t); for (const limpo of [1, 0]) for (const [dx, dy, a] of [[11, 4, 0], [11, 24, 0], [11, -12, 0], [0, -14, .5], [0, 26, .5], [-11, 4, 1], [-11, -12, 1], [-11, 24, 1]]) { const e = x + dx - a * w, b = [e, y + dy - 13, e + w, y + dy + 4]; if (livre(b) && !(limpo && cruza(b))) { usados.push(b); textos += `<text class="${cl}" x="${r1(x + dx)}" y="${r1(y + dy)}" text-anchor="${['start', 'middle', 'end'][a * 2]}">${h(t)}</text>`; return; } } };
  let vert = ''; if (o.vertical) { const x = r1(sx(o.vertical.x)), w = largura(o.vertical.t), a = x - w / 2 < m.l ? 0 : x + w / 2 > W - 4 ? 1 : .5; vert = `<line class="g-ref" x1="${x}" x2="${x}" y1="${m.t - 6}" y2="${H - m.b}"/><text class="g-txt" x="${a === 0 ? Math.max(m.l, x) : a === 1 ? Math.min(W - 4, x) : x}" y="${m.t - 12}" text-anchor="${['start', 'middle', 'end'][a * 2]}">${h(o.vertical.t)}</text>`; }
  const pontos = (o.pontos ?? []).map((p) => { usados.push([sx(p.x) - 6, sy(p.y) - 6, sx(p.x) + 6, sy(p.y) + 6]); return `<circle class="g-pt${p.vazio ? ' vazio' : ''}" cx="${r1(sx(p.x))}" cy="${r1(sy(p.y))}" r="5.5"/>`; }).join(''); for (const p of o.pontos ?? []) if (p.t) por(p.t, sx(p.x), sy(p.y), 'g-rot');
  el.innerHTML = `<svg viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" tabindex="0" aria-label="${h(o.rotulo)}"><text class="g-txt" x="0" y="13">${h(o.y.nome)}</text>` +
    ty.map((v) => `<line class="g-grade" x1="${m.l}" x2="${W - m.r}" y1="${r1(sy(v))}" y2="${r1(sy(v))}"/><text class="g-txt" text-anchor="end" x="${m.l - 8}" y="${r1(sy(v)) + 4}">${h(o.y.fmt(v))}</text>`).join('') +
    tx.map((v) => `<text class="g-txt" text-anchor="middle" x="${r1(sx(v))}" y="${H - m.b + 19}">${h(o.x.fmt(v))}</text>`).join('') + `<text class="g-txt" text-anchor="end" x="${W - m.r}" y="${H - 4}">${h(o.x.nome)}</text>${vert}` +
    o.series.map((s) => `<path class="g-linha" stroke="${s.cor}" d="${linha(s.pts)}"/>`).join('') + `${pontos}${textos}<g class="g-cruz" hidden><line y1="${m.t}" y2="${H - m.b}"/></g></svg><div class="g-dica" role="status" hidden></div>`;
  const svg = el.firstChild, cruz = svg.querySelector('.g-cruz'), dica = el.lastChild; let i = -1;
  const ler = (k) => {
    i = Math.max(0, Math.min(xs.length - 1, k)); const x = xs[i], [tit, l] = o.ler(x), px = sx(x); cruz.removeAttribute('hidden'); cruz.firstChild.setAttribute('x1', px); cruz.firstChild.setAttribute('x2', px);
    cruz.querySelectorAll('circle').forEach((c) => c.remove()); for (const s of o.series) { const p = s.pts.findLast((q) => q[0] === x); if (p?.[1] != null) cruz.insertAdjacentHTML('beforeend', `<circle cx="${r1(px)}" cy="${r1(sy(p[1]))}" r="5" fill="${s.cor}"/>`); }
    dica.hidden = false; dica.replaceChildren(); const c = document.createElement('p'); c.textContent = tit; dica.append(c);
    for (const [cor, v, n] of l) { const p = document.createElement('p'), b = document.createElement('strong'); if (cor) { const t = document.createElement('i'); t.style.background = cor; p.append(t); } b.textContent = v; p.append(b, ` ${n}`); dica.append(p); }
    const w = dica.offsetWidth; dica.style.left = `${Math.max(0, Math.min(W - w, px + (px + w + 14 > W ? -w - 12 : 12)))}px`; dica.style.top = `${m.t}px`;
  };
  const sair = () => { cruz.setAttribute('hidden', ''); dica.hidden = true; }, perto = (e) => { const b = svg.getBoundingClientRect(), v = x0 + ((((e.clientX - b.left) * W) / b.width - m.l) / (W - m.l - m.r)) * (x1 - x0); return xs.reduce((k, x, j) => (Math.abs(x - v) < Math.abs(xs[k] - v) ? j : k), 0); };
  svg.onpointermove = svg.onpointerdown = (e) => ler(perto(e)); svg.onpointerleave = (e) => { if (e.pointerType === 'mouse') sair(); }; svg.onblur = sair;
  svg.onclick = (e) => o.escolher?.(xs[perto(e)]);
  svg.onkeydown = (e) => { const d = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1, PageUp: 10, PageDown: -10 }[e.key]; if (d) { e.preventDefault(); ler(i < 0 ? 0 : i + d); } else if (e.key === 'Home' || e.key === 'End') { e.preventDefault(); ler(e.key === 'Home' ? 0 : xs.length - 1); } else if (e.key === 'Enter' && i >= 0) o.escolher?.(xs[i]); else if (e.key === 'Escape') sair(); };
}
