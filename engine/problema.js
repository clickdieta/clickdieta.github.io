// Uma dieta inteira a partir do que a pessoa informou: a mesma conta do app.js, usada nas curvas, na família e no arredondamento.
// P: { itens: [{ n, preco, min, max, fora }], L: limites, idade, modo: 'barata' | 'saude' | 'teto', teto, risco: { modo, p }, dp, fix: { n: g } }
import { resolver, linhas, totais } from './dieta.js';
import { maisSaudavel, juntar, nota, MAXPADRAO } from './iqd.js';
import { preparar, apertar, retas } from './zscore.js';

export const MAXIMO = 1000; // sem máximo informado: 1.000 g, como na planilha
// os alimentos que entram no cálculo. fix: quantidades fixadas pela pessoa; o que está "fora" ou sem preço não entra
export const montar = (F, itens, fix = {}, saude = false) => itens.filter((it) => it.preco != null && !it.fora).map((it) => {
  const g = fix[it.n], min = g ?? it.min ?? 0;
  return { f: F.get(it.n), preco: it.preco, min, max: g ?? it.max ?? (saude ? Math.max(MAXPADRAO, min) : MAXIMO) };
});
export function dieta(highs, F, D, P) {
  const modo = P.idade < 2 ? 'barata' : P.modo, saude = modo !== 'barata', usar = montar(F, P.itens, P.fix, saude), L = saude ? juntar(P.L, P.idade) : P.L, risco = preparar(usar, P.risco, D, P.dp);
  const r = saude && usar.length ? maisSaudavel(highs, usar, L, F, modo === 'teto' ? P.teto : null, risco) : resolver(highs, usar, L, risco);
  return { r, usar, L, bom: r.ok && !r.caro };
}
export const gramas = ({ r, usar }) => Object.fromEntries(usar.map((u, i) => [u.f.n, r.x[i] ?? 0]));

// ---------- porções práticas ----------
export const passo = (g) => (g < 10 ? 1 : g < 100 ? 5 : 10);
const TENTATIVAS = [[passo, 3], [passo, 8], [(g) => (g < 10 ? 1 : 5), 6], [() => 1, 12]]; // [múltiplo, quantos múltiplos para cada lado], do mais prático ao mais fino
// A dieta em múltiplos práticos mais próxima da atual que ainda atende a todos os limites: programação linear com números inteiros.
// x = múltiplo · k, com k inteiro; o desvio de cada alimento é medido em múltiplos. Os limites levam uma folga mínima, para a conta de volta fechar.
// Pede o motor inteiro (vendor/highs.wasm). Devolve { fix, antes, depois, finos: alimentos fora do múltiplo prático } ou null.
// Incluir um alimento que não estava na dieta pesa 8 vezes mais do que mudar um passo em outro.
export function arredondar(highs, F, D, P) {
  const antes = dieta(highs, F, D, P); if (!antes.bom) return null;
  const { r, usar, L } = antes, saude = r.ultra != null, risco = preparar(usar, P.risco, D, P.dp);
  const resumo = (d) => ({ custo: d.r.custo, nota: nota(d.usar, d.r.x, F).total }), t = (v) => (v < 0 ? '- ' : '+ ') + Math.abs(v).toPrecision(14);
  for (const [vez, [p, lado]] of TENTATIVAS.entries()) {
    const lim = saude ? { ...L, ultra: [null, r.ultra > .001 ? r.ultra * 1.15 + 10 * (vez + 1) : 1e-4] } : L;
    const s = r.x.map(p), k = r.x.map((x, i) => { const m = Math.round(x / s[i]), a = Math.max(Math.ceil(usar[i].min / s[i] - 1e-9), m - lado, 0), b = Math.min(Math.floor(usar[i].max / s[i] + 1e-9), m + lado); return !vez && x < .5 && !usar[i].min ? [0, 0] : a <= b ? [a, b] : null; });
    if (P.fix) usar.forEach((u, i) => { if (P.fix[u.f.n] != null) { s[i] = 1; k[i] = [P.fix[u.f.n], P.fix[u.f.n]]; } }); if (k.includes(null)) continue; // o mínimo e o máximo do alimento não deixam nenhum múltiplo
    for (let volta = 0; volta < 6; volta++) { // com a margem na dieta toda, as retas entram aos poucos (apertar, em zscore.js)
      const soma = (a) => a.map((v, i) => (v ? `${t(v * s[i])} k${i}` : '')).filter(Boolean).join(' ') || '0 k0', R = linhas(usar, lim, risco).map((l, i) => { const e = Math.max(1e-7, Math.abs(l.b) * 1e-6); return ` r${i}: ${soma(l.a)}${l.mais ?? ''} ${l.s > 0 ? '>=' : '<='} ${l.b + l.s * e}`; });
      const troca = (e) => e.replace(/([+-]) ([\d.e-]+) x(\d+)/g, (_, q, v, i) => `${q} ${(v * s[i]).toPrecision(14)} k${i}`);
      const texto = ['Minimize', ` obj: ${usar.map((_, i) => `+ ${r.x[i] < .5 ? 8 : 1} d${i}`).join(' ')} ${soma(usar.map((u) => u.preco / 1e5))}`, 'Subject To', ...R, ...retas(risco, L).map((e, i) => ` e${i}: ${troca(e)}`), ...(P.modo === 'teto' && saude ? [` teto: ${soma(usar.map((u) => u.preco / 1000))} <= ${Math.max(P.teto, r.custo)}`] : []),
        ...usar.flatMap((_, i) => [` a${i}: d${i} - k${i} >= ${-r.x[i] / s[i]}`, ` b${i}: d${i} + k${i} >= ${r.x[i] / s[i]}`]), 'Bounds', ...k.map(([a, b], i) => ` ${a} <= k${i} <= ${b}`), 'General', ` ${usar.map((u, i) => (P.fix?.[u.f.n] != null ? '' : `k${i}`)).filter(Boolean).join(' ') || ''}`, 'End'].join('\n');
      const q = highs.solve(texto, { output_flag: false, time_limit: 3, mip_rel_gap: .05 }), x = usar.map((_, i) => (q.Columns?.['k' + i]?.Primal ?? NaN)); if (x.some((v) => !Number.isFinite(v)) || /nfeasible/.test(q.Status)) break;
      const g = x.map((v, i) => +((P.fix?.[usar[i].f.n] ?? Math.round(v) * s[i])).toFixed(3)); if (apertar(risco, usar, L, g)) continue;
      const fix = Object.fromEntries(usar.map((u, i) => [u.f.n, g[i]])), d = dieta(highs, F, D, { ...P, fix }); if (!d.bom) break;
      return { fix, antes: resumo(antes), depois: resumo(d), finos: usar.filter((u, i) => P.fix?.[u.f.n] == null && Math.abs(g[i] / passo(g[i]) - Math.round(g[i] / passo(g[i]))) > 1e-9).map((u) => u.f.n) };
    }
  }
  return null;
}

// ---------- alimentos parecidos ----------
// mesmo grupo da TACO, do mais próximo ao mais distante em água, energia e macronutrientes por 100 g
const ESCALA = { agua: 20, kcal: 100, prot: 8, lip: 8, carb: 20, fibra: 5 };
export function parecidos(F, n, tirar = () => false, quantos = 15) {
  const a = F.get(n), dist = (f) => Object.entries(ESCALA).reduce((s, [c, e]) => s + Math.abs((f[c] ?? 0) - (a[c] ?? 0)) / e, 0);
  return [...F.values()].filter((f) => f.n !== n && f.g === a.g && f.kcal != null && !tirar(f)).map((f) => [dist(f), f]).sort((x, y) => x[0] - y[0]).slice(0, quantos).map((q) => q[1]);
}
