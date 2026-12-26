// O prato do logo do ClickDieta: cada fatia ocupa a parte do grupo no peso da dieta.
export const PRATO = [ // nome, foto, grupos da TACO
  ['Cereais, pães e massas', 'cereais', [0]],
  ['Frutas e hortaliças', 'hortifruti', [1, 2]],
  ['Carnes, ovos e feijões', 'carnes', [4, 5, 8, 13, 14]],
  ['Leite e derivados', 'leite', [6]],
  ['Óleos, doces e outros', 'outros', [3, 7, 9, 10, 11, 12]],
];
export const setor = (f) => PRATO.findIndex((p) => p[2].includes(f.g));
const NS = 'http://www.w3.org/2000/svg', C = 200, R = 172;
const el = (n, a) => { const e = document.createElementNS(NS, n); for (const k in a) e.setAttribute(k, a[k]); return e; };
const pt = (t) => [C + R * Math.sin(t), C - R * Math.cos(t)]; // 0 = topo, sentido horário
let img, vias, bordas, atual = PRATO.map(() => .2), quadro;

export function montar(svg) {
  const defs = el('defs', {});
  svg.append(defs, el('circle', { cx: C, cy: C, r: 194, class: 'louca' }), el('circle', { cx: C, cy: C, r: 181, class: 'aro' }));
  vias = []; img = []; bordas = [];
  PRATO.forEach(([, foto], i) => {
    const cp = el('clipPath', { id: 'fatia' + i }), p = el('path', {}); cp.append(p); defs.append(cp); vias.push(p);
    const m = el('image', { href: `img/${foto}.avif`, 'clip-path': `url(#fatia${i})`, preserveAspectRatio: 'xMidYMid slice' });
    m.addEventListener('error', () => m.setAttribute('href', `img/${foto}.jpg`), { once: true });
    img.push(m); bordas.push(el('path', { class: 'corte' }));
  });
  svg.append(...img, ...bordas);
  desenhar(atual);
}
function desenhar(v) {
  let a = -Math.PI / 2; // os cereais começam à esquerda, como no logo
  v.forEach((q, i) => {
    const b = a + q * 2 * Math.PI, some = q < .002, cheio = q > .998;
    img[i].style.display = bordas[i].style.display = some ? 'none' : '';
    if (!some) {
      const [x1, y1] = pt(a), [x2, y2] = pt(b);
      const d = cheio ? `M${C} ${C - R}a${R} ${R} 0 1 1 -.01 0z` : `M${C} ${C}L${x1} ${y1}A${R} ${R} 0 ${q > .5 ? 1 : 0} 1 ${x2} ${y2}z`;
      vias[i].setAttribute('d', d); bordas[i].setAttribute('d', d);
      // a foto cobre só a caixa da fatia, para o assunto dela aparecer inteiro
      const P = [[C, C], [x1, y1], [x2, y2]];
      for (let k = -2; k < 5; k++) { const t = (k * Math.PI) / 2; if (t > a && t < b) P.push(pt(t)); }
      const X = P.map((p) => p[0]), Y = P.map((p) => p[1]), x = Math.min(...X), y = Math.min(...Y);
      for (const [k, w] of Object.entries({ x, y, width: Math.max(...X) - x, height: Math.max(...Y) - y })) img[i].setAttribute(k, w);
    }
    a = b;
  });
}
export function girar(alvo) {
  cancelAnimationFrame(quadro);
  const de = atual.slice(), t0 = performance.now();
  if (matchMedia('(prefers-reduced-motion: reduce)').matches || document.hidden) { atual = alvo; desenhar(alvo); return; }
  const passo = (t) => { const k = Math.min(1, Math.max(0, (t - t0) / 420)), e = 1 - (1 - k) ** 4; atual = alvo.map((v, i) => de[i] + (v - de[i]) * e); desenhar(atual); if (k < 1) quadro = requestAnimationFrame(passo); };
  quadro = requestAnimationFrame(passo);
}
