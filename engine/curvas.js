// As curvas: a dieta refeita em vários pontos. Rodam em segundo plano (js/trabalho.js).
import { dieta, gramas } from './problema.js';
import { nota } from './iqd.js';
import { dri } from './exigencias.js';
import { corpo } from './medianas.js';

// Custo e qualidade: a maior nota possível para cada valor por dia, do mais barato que segue os limites da OMS ao da dieta mais saudável.
export function qualidade(highs, F, D, P, N = 30) {
  P = { ...P, modo: 'saude' }; const topo = dieta(highs, F, D, P); if (!topo.bom) return { ok: false };
  const de = topo.r.piso, ate = topo.r.custo, medir = (d) => ({ custo: d.r.custo, nota: nota(d.usar, d.r.x, F).total }), pts = [];
  if (ate - de > .02) for (let k = 0; k < N; k++) { const d = dieta(highs, F, D, { ...P, modo: 'teto', teto: de + (ate - de) * (k / N) ** 1.7 }); if (d.bom) pts.push(medir(d)); } // mais pontos no começo, onde a nota sobe mais depressa
  pts.push(medir(topo)); pts.sort((a, b) => a.custo - b.custo);
  const limpos = []; for (const p of pts) { const u = limpos.at(-1); if (u && p.custo - u.custo < .005) { u.nota = Math.max(u.nota, p.nota); continue; } limpos.push({ ...p, nota: Math.max(p.nota, u?.nota ?? 0) }); }
  const b = dieta(highs, F, D, { ...P, modo: 'barata' }); return { ok: true, pts: limpos, barata: b.bom ? medir(b) : null };
}
// o gasto a partir do qual cada real rende menos que a média da curva: o ponto mais distante da reta entre os extremos
export function joelho(pts) {
  if (pts.length < 3) return null; const a = pts[0], b = pts.at(-1), X = b.custo - a.custo, Y = b.nota - a.nota; if (!(X > .05 && Y > .5)) return null;
  const alt = (p) => (p.nota - a.nota) / Y - (p.custo - a.custo) / X, m = pts.reduce((x, y) => (alt(y) > alt(x) ? y : x)); return alt(m) > .08 ? m : null;
}

// Custo e exigência: o custo da dieta mais barata quando o mínimo de um nutriente muda. Na energia, o máximo acompanha o mínimo.
export function exigencia(highs, F, D, P, c, N = 30) {
  const [v0, m0] = P.L[c] ?? []; if (!(v0 > 0)) return { ok: false };
  const en = c === 'kcal', de = v0 * (en ? .7 : .5), ate = en ? v0 * 1.5 : Math.min(2 * v0, m0 ?? Infinity);
  const conta = (v) => { const d = dieta(highs, F, D, { ...P, modo: 'barata', L: { ...P.L, [c]: [v, en && m0 != null ? (m0 * v) / v0 : m0] } }); return d.bom ? d.r.custo : null; };
  const vs = Array.from({ length: N + 1 }, (_, k) => de + ((ate - de) * k) / N); if (v0 < ate) vs.push(v0); vs.sort((a, b) => a - b);
  let pts = vs.map((v) => ({ v, custo: conta(v) })); const bordas = [];
  for (let k = 1; k < pts.length; k++) if ((pts[k].custo == null) !== (pts[k - 1].custo == null)) { // onde a solução começa ou acaba
    const sobe = pts[k].custo == null; let bom = pts[sobe ? k - 1 : k], ruim = pts[sobe ? k : k - 1].v;
    for (let i = 0; i < 12; i++) { const m = (bom.v + ruim) / 2, q = conta(m); if (q == null) ruim = m; else bom = { v: m, custo: q }; }
    bordas.push({ ...bom, sobe });
  }
  pts = pts.concat(bordas.map(({ v, custo }) => ({ v, custo }))).sort((a, b) => a.v - b.v);
  return { ok: pts.some((p) => p.custo != null), pts, atual: { v: v0, custo: conta(v0) }, maximo: bordas.find((b) => b.sobe)?.v ?? null, minimo: bordas.find((b) => !b.sobe)?.v ?? null, teto: !en && m0 != null && 2 * v0 >= m0 };
}

// Preço de um alimento: quanto dele entra na dieta mais barata em cada preço. A quantidade nunca aumenta com o preço, então dois preços com a
// mesma quantidade não escondem nada entre eles: basta dividir ao meio, até 1 centavo, os trechos em que ela muda.
export function preco(highs, F, D, P, n, contas = 260) {
  const it = P.itens.find((x) => x.n === n), min = it.min ?? 0, fix = { ...P.fix }; delete fix[n]; let feitas = 0;
  const conta = (p) => { feitas++; const d = dieta(highs, F, D, { ...P, modo: 'barata', fix, itens: P.itens.map((x) => (x.n === n ? { ...x, preco: p, fora: false } : x)) }); return d.bom ? { p, g: gramas(d)[n], custo: d.r.custo } : null; };
  const a = conta(.01); if (!a) return { ok: false };
  if (a.g < min + .5) return { ok: true, pts: [a], nunca: true, min };
  let b = conta(Math.max(10, 2 * (it.preco ?? 0))); while (b.g > min + .5 && b.p < 500) b = conta(b.p * 2);
  const essencial = b.g > min + .5, pts = [a, b], aberto = [[a, b]];
  while (aberto.length && feitas < contas) {
    aberto.sort((x, y) => (x[0].g - x[1].g) - (y[0].g - y[1].g)); const [e, d] = aberto.pop(); if (e.g - d.g < .5 || d.p - e.p < .011) continue;
    const m = conta(Math.round((e.p + d.p) * 50) / 100); pts.push(m); aberto.push([e, m], [m, d]);
  }
  pts.sort((x, y) => x.p - y.p); // com a margem na dieta toda, a conta para a poucos gramas do ponto exato: a quantidade não volta a subir
  for (let i = 1; i < pts.length; i++) pts[i].g = Math.min(pts[i].g, pts[i - 1].g);
  const sai = essencial ? null : pts.find((q) => q.g < min + .5).p, fim = Math.max(1.3 * (sai ?? 0), 1.3 * (it.preco ?? 0), essencial ? 30 : 1), ult = conta(fim); ult.g = Math.min(ult.g, pts.filter((q) => q.p < fim).at(-1).g);
  const vis = pts.filter((q) => q.p < fim).concat(ult);
  const degraus = []; for (const q of vis) { const u = degraus.at(-1); if (u && Math.abs(u.g - q.g) < .5) u.ate = q.p; else degraus.push({ de: q.p, ate: q.p, g: q.g }); }
  return { ok: true, pts: vis, sai, min, essencial, degraus, atual: it.preco == null ? null : conta(Math.max(.01, it.preco)), completo: feitas < contas };
}

// Custo por idade: pessoas com o peso e a altura medianos dos brasileiros, com os mesmos alimentos e preços.
export function idades(highs, F, D, P, atividade = 1) {
  const s = (sexo) => Array.from({ length: 90 }, (_, k) => { const idade = k + 1, p = { sexo, idade, ...corpo(sexo, idade), atividade, fase: '', semanas: 28, imc: 1, meses: 0 }, L = dri(p), d = dieta(highs, F, D, { ...P, L, idade, modo: 'barata' }); return { idade, kcal: L.kcal[0], custo: d.bom ? d.r.custo : null }; });
  const m = s('m'), f = s('f'); return { ok: [...m, ...f].some((q) => q.custo != null), m, f };
}
