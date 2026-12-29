// Três formas de cálculo, como no PPFR. risco = { modo, p }:
//   none: a composição média da TACO, sem margem (a planilha original).
//   ing:  Z-score nos alimentos. No mínimo de cada nutriente, cada alimento conta com a média menos z desvios.
//   feed: Z-score na dieta toda. Os alimentos contam com a média, e a margem é uma só, a do desvio da mistura:
//         Σ aᵢxᵢ - z·√Σ(sᵢxᵢ)² >= mínimo, com os alimentos variando de forma independente.
// A margem vale para os mínimos dos nutrientes com desvio (engine/desvios.js). Máximos e % da energia ficam na média. Também ficam na média
// a energia, porque a DRI dela é a necessidade média e passar dela engorda; o carboidrato, obtido por diferença; e o sódio, cujo excesso é o risco.
export const RISCO = { modo: 'none', p: 75 }, FAIXA_P = [50, 99], RAPIDAS = [75, 84, 95];

export function phi(x) { // distribuição normal padrão, por série ou fração contínua
  const a = Math.abs(x), f = Math.exp((-a * a) / 2) / Math.sqrt(2 * Math.PI); let q;
  if (a > 38) q = 0;
  else if (a > 5) { let b = a + .65; for (let k = 40; k > 0; k--) b = a + k / b; q = f / b; } else { let t = a, s = a; for (let k = 3; Math.abs(t) > 1e-17 && k < 400; k += 2) { t *= (a * a) / k; s += t; } q = .5 - f * s; }
  return x > 0 ? 1 - q : q;
}
export function zDe(p) { // a inversa, por Newton-Halley; p em %
  if (p === 50) return 0;
  const q = p / 100; let x = 0;
  for (let k = 0; k < 60; k++) { const f = Math.exp((-x * x) / 2) / Math.sqrt(2 * Math.PI), e = (phi(x) - q) / f, d = e / (1 + (x * e) / 2); x -= d; if (Math.abs(d) < 1e-15) break; }
  return x;
}

// desvios: a tabela de engine/desvios.js, { NUTS, CV }. Devolve n -> { nutriente: [CV em %, origem] }, origem '' (USDA), 'b' (Brasil) ou 'g' (grupo).
export function lerDesvios({ NUTS, CV }) {
  const D = new Map();
  for (const l of CV) {
    const [ns, vs] = l.split('|'), o = {};
    vs.split(' ').forEach((v, i) => { if (v) o[NUTS[i]] = [parseFloat(v), /[bg]$/.exec(v)?.[0] ?? '']; });
    for (const f of ns.split(' ')) { const [a, b = a] = f.split('-').map(Number); for (let n = a; n <= b; n++) D.set(n, o); }
  }
  D.nuts = NUTS; return D;
}
// desvio padrão por 100 g, na unidade do nutriente: o informado pela pessoa (dp) ou o CV vezes a média da TACO
export const desvio = (D, dp, f, c) => dp?.[f.n]?.[c] ?? ((D.get(f.n)?.[c]?.[0] ?? 0) / 100) * (f[c] ?? 0);

// o risco pronto para o cálculo: a ordem dos itens é a do modelo. null: sem margem
export function preparar(itens, { modo, p }, D, dp) {
  if (modo === 'none') return null;
  const s = {}; for (const c of D.nuts) s[c] = itens.map((it) => desvio(D, dp, it.f, c) / 100);
  return { modo, z: zDe(p), s, retas: {} };
}
export const temMargem = (risco, c) => !!risco && c in risco.s;

// ing: o mínimo com o teor de cada alimento já reduzido (a: teor médio por grama)
export const reduzir = (risco, c, a) => (risco.modo === 'ing' && c in risco.s ? a.map((v, i) => Math.max(0, v - risco.z * risco.s[c][i])) : a);
const dp = (s, x) => Math.sqrt(x.reduce((q, v, i) => q + (v * s[i]) ** 2, 0));
const media = (itens, c, x) => itens.reduce((q, it, i) => q + ((it.f[c] ?? 0) / 100) * x[i], 0);

// feed: o desvio da mistura não é linear, e entra por retas que o cercam. Com y = s·x e d = √Σy², o modelo ganha d e um w por alimento:
//   teor - z·d >= mínimo;  Σw <= d;  w >= 2r·y - r²·d, a reta que toca y²/d em y/d = r.
// As retas nunca passam do desvio de verdade. Onde a margem falta, entram as que tocam na dieta encontrada, e a conta se repete: em poucas
// voltas a dieta é a ótima com a margem inteira. x está na escala t (1 em gramas por dia); folga(c): a falta permitida. Diz se entrou alguma.
const VOLTAS = 60;
export function apertar(risco, itens, lim, x, t = 1, folga = null) {
  if (risco?.modo !== 'feed' || !(risco.z > 0)) return false;
  let entrou = false;
  for (const c in risco.s) {
    const v = lim[c]?.[0]; if (v == null || v <= 0) continue;
    const s = risco.s[c], d = dp(s, x); if (!(d > 0) || media(itens, c, x) - risco.z * d + (folga ? folga(c) : 0) >= v * t * (1 - 1e-5)) continue;
    const R = (risco.retas[c] ??= itens.map(() => []));
    x.forEach((q, i) => { const r = (q * s[i]) / d; if (r > 0 && R[i].length < VOLTAS && !R[i].some((o) => Math.abs(o - r) < 1e-6)) { R[i].push(r); entrou = true; } });
  }
  return entrou;
}
// o que entra no modelo: em margens, um mínimo por nutriente, com `mais`, o termo da margem; em retas, as linhas que prendem d. k: escala
export const margens = (risco, itens, lim) => Object.keys(risco.retas).map((c) => { const k = 1000 / lim[c][0]; return { c, s: 1, a: itens.map((it) => (k * (it.f[c] ?? 0)) / 100), mais: ` - ${risco.z} d_${c}`, b: 1000, esc: 1000, k }; });
export const retas = (risco, lim) => (risco ? Object.entries(risco.retas).flatMap(([c, R]) => {
  const k = 1000 / lim[c][0], w = (i) => `w_${c}_${i}`, tem = R.map((_, i) => i).filter((i) => R[i].length);
  return [`${tem.map((i) => `+ ${w(i)}`).join(' ')} - d_${c} <= 0`, ...tem.flatMap((i) => R[i].map((r) => `${w(i)} - ${(2 * r * k * risco.s[c][i]).toPrecision(15)} x${i} + ${(r * r).toPrecision(15)} d_${c} >= 0`))];
}) : []);
// o teor de cada nutriente com mínimo, já com a margem
export function comMargem(risco, itens, lim, x, T) {
  if (!risco) return null;
  const M = {};
  for (const c in risco.s) if (lim[c]?.[0] > 0) M[c] = risco.modo === 'ing' ? itens.reduce((q, it, i) => q + Math.max(0, (it.f[c] ?? 0) / 100 - risco.z * risco.s[c][i]) * x[i], 0) : T[c] - risco.z * dp(risco.s[c], x);
  return M;
}
// a chance (0 a 1) de a dieta x atender ao mínimo de cada nutriente com desvio; a menor delas e o nutriente
export function chance(risco, itens, lim, x) {
  let pior = null;
  for (const c in risco.s) {
    const v = lim[c]?.[0]; if (!(v > 0)) continue;
    const d = dp(risco.s[c], x), folga = media(itens, c, x) - v, p = d > 0 ? phi(folga / d) : folga >= -1e-6 * v ? 1 : 0;
    if (!pior || p < pior.p) pior = { c, p };
  }
  return pior;
}
