// Dieta de custo mínimo: o modelo que o Solver resolve na planilha ClickDieta (Simplex LP), aqui com o HiGHS.
// Variáveis: gramas de cada alimento por dia. Limites: mínimo e máximo de cada alimento e de cada nutriente.

import { contaFV, ULTRA } from './classes.js';
import { lerLP } from './lp.js';
import { reduzir, apertar, margens, retas, comMargem } from './zscore.js';

// rótulo, unidade, casas decimais, grupo. kJ e os componentes sem exigência aparecem só como informação.
export const NUTR = {
  total: ['Consumo total', 'g', 0, 0], kcal: ['Energia', 'kcal', 0, 0], kj: ['Energia', 'kJ', 0, 0], prot: ['Proteína', 'g', 1, 0], pprot: ['Proteína na energia', '%', 1, 0], carb: ['Carboidrato', 'g', 0, 0], pcarb: ['Carboidrato na energia', '%', 1, 0], lip: ['Lipídeos', 'g', 1, 0], plip: ['Lipídeos na energia', '%', 1, 0], fibra: ['Fibra alimentar', 'g', 1, 0], col: ['Colesterol', 'mg', 0, 0], alcool: ['Bebidas alcoólicas', 'g', 0, 0], agua: ['Umidade', 'g', 0, 0], cinzas: ['Cinzas', 'g', 1, 0],
  ca: ['Cálcio', 'mg', 0, 1], fe: ['Ferro', 'mg', 1, 1], mg: ['Magnésio', 'mg', 0, 1], p: ['Fósforo', 'mg', 0, 1], k: ['Potássio', 'mg', 0, 1], na: ['Sódio', 'mg', 0, 1], zn: ['Zinco', 'mg', 1, 1], cu: ['Cobre', 'mg', 2, 1], mn: ['Manganês', 'mg', 2, 1],
  rae: ['Vitamina A (RAE)', 'mcg', 0, 2], retinol: ['Retinol', 'mcg', 0, 2], re: ['Vitamina A (RE)', 'mcg', 0, 2], c: ['Vitamina C', 'mg', 0, 2], b1: ['Tiamina (B1)', 'mg', 2, 2], b2: ['Riboflavina (B2)', 'mg', 2, 2], b3: ['Niacina (B3)', 'mg', 1, 2], b6: ['Piridoxina (B6)', 'mg', 2, 2],
  sat: ['Saturados', 'g', 1, 3], mono: ['Monoinsaturados', 'g', 1, 3], poli: ['Poli-insaturados', 'g', 1, 3], la: ['Linoleico, 18:2 n-6', 'g', 1, 3], ala: ['Linolênico, 18:3 n-3', 'g', 2, 3], c12: ['12:0', 'g', 2, 3], c14: ['14:0', 'g', 2, 3], c16: ['16:0', 'g', 2, 3], c18: ['18:0', 'g', 2, 3], c20: ['20:0', 'g', 2, 3], c22: ['22:0', 'g', 2, 3], c24: ['24:0', 'g', 2, 3], c14_1: ['14:1', 'g', 2, 3], c16_1: ['16:1', 'g', 2, 3], c18_1: ['18:1', 'g', 2, 3], c20_1: ['20:1', 'g', 2, 3], c20_4: ['20:4', 'g', 2, 3], epa: ['EPA, 20:5', 'g', 2, 3], c22_5: ['22:5', 'g', 2, 3], dha: ['DHA, 22:6', 'g', 2, 3], t18_1: ['18:1 trans', 'g', 2, 3], t18_2: ['18:2 trans', 'g', 2, 3],
  trp: ['Triptofano', 'mg', 0, 4], thr: ['Treonina', 'mg', 0, 4], ile: ['Isoleucina', 'mg', 0, 4], leu: ['Leucina', 'mg', 0, 4], lys: ['Lisina', 'mg', 0, 4], met: ['Metionina', 'mg', 0, 4], cys: ['Cistina', 'mg', 0, 4], phe: ['Fenilalanina', 'mg', 0, 4], tyr: ['Tirosina', 'mg', 0, 4], val: ['Valina', 'mg', 0, 4], arg: ['Arginina', 'mg', 0, 4], his: ['Histidina', 'mg', 0, 4], ala_: ['Alanina', 'mg', 0, 4], asp: ['Ácido aspártico', 'mg', 0, 4], glu: ['Ácido glutâmico', 'mg', 0, 4], gly: ['Glicina', 'mg', 0, 4], pro: ['Prolina', 'mg', 0, 4], ser: ['Serina', 'mg', 0, 4],
  // limites das opções saudáveis: fora da tabela de nutrientes (grupo 9)
  fv: ['Frutas, verduras e legumes', 'g', 0, 9], psat: ['Gordura saturada na energia', '%', 1, 9], ultra: ['Energia de ultraprocessados', 'kcal', 0, 9],
};
export const GRUPOS = ['Energia e macronutrientes', 'Minerais', 'Vitaminas', 'Ácidos graxos', 'Aminoácidos'];
const PCT = { pprot: ['prot', 4], pcarb: ['carb', 4], plip: ['lip', 9], psat: ['sat', 9] }; // % da energia: linear, porque é uma razão com limite fixo
const ALCOOL = new Set([472, 474]); // aguardente e cerveja

// Composição básica que a TACO deixa em branco nestes dois leites. USDA FoodData Central, SR Legacy (2018), por 100 g,
// leites sem adição de vitaminas: FDC 173432 (desnatado) e 172217 (integral, 3,25% de gordura).
export const USDA = {
  457: { agua: 90.8, kcal: 35, kj: 144, prot: 3.37, lip: .18, carb: 4.86 },
  458: { agua: 88.1, kcal: 61, kj: 256, prot: 3.15, lip: 3.27, carb: 4.78 },
};
export function lerAlimentos(json, completar = true) {
  const k = ['n', 'nome', 'g', ...json.chaves];
  return new Map(json.alimentos.map((a) => { const o = Object.fromEntries(k.map((c, i) => [c, a[i]])); return [o.n, completar && USDA[o.n] ? { ...o, ...USDA[o.n], usda: true } : o]; }));
}
// quanto 1 g do alimento traz do nutriente
export const porGrama = (f, c) => (c === 'total' ? 1 : c === 'fv' ? contaFV(f) : c === 'ultra' ? (ULTRA.has(f.n) ? (f.kcal ?? 0) / 100 : 0) : c === 'alcool' ? +ALCOOL.has(f.n) : PCT[c] ? (f[PCT[c][0]] ?? 0) * PCT[c][1] / 100 : (f[c] ?? 0) / 100);
// o alimento não tem esse valor na TACO (diferente de zero ou traço)
export const semDado = (f, c) => (PCT[c] ? f[PCT[c][0]] == null || f.kcal == null : c in f && f[c] == null);

export function totais(itens, x) {
  const T = {};
  for (const c in NUTR) T[c] = itens.reduce((s, it, i) => s + porGrama(it.f, c) * x[i], 0);
  for (const c in PCT) T[c] = T.kcal ? (100 * T[c]) / T.kcal : 0;
  return T;
}

// linhas do modelo: coef·x >= ou <= rhs. risco (engine/zscore.js): a margem de segurança dos mínimos; sem ele, a composição média
export function linhas(itens, lim, risco = null) {
  const out = [];
  for (const [c, [lo, hi]] of Object.entries(lim)) {
    const media = itens.map((it) => porGrama(it.f, c));
    for (const [v, s] of [[lo, 1], [hi, -1]]) {
      if (v == null || (s > 0 && v <= 0)) continue;
      const a = s > 0 && risco ? reduzir(risco, c, media) : media;
      out.push(PCT[c] ? { c, s, a: a.map((y, i) => y - (v / 100) * porGrama(itens[i].f, 'kcal')), b: 0, esc: 20 * v } : { c, s, a, b: v, esc: v || 1 });
    }
  }
  return risco ? out.concat(margens(risco, itens, lim)) : out;
}
export const num = (v) => (v < 0 ? '- ' : '+ ') + Math.abs(v).toPrecision(15);
const soma = (a, p = 'x') => a.map((v, i) => (v ? `${num(v)} ${p}${i}` : '')).filter(Boolean).join(' ') || '0 x0';
// folga: cada exigência pode falhar, com multa proporcional à falta (para achar a dieta mais próxima quando não há solução)
const texto = (itens, L, folga, extra) => [
  'Minimize', ` obj: ${folga ? L.map((l, i) => (l.k ? '' : `${num(1 / l.esc)} f${i}`)).filter(Boolean).join(' ') : soma(itens.map((it) => it.preco / 1000))}`, 'Subject To',
  ...L.map((l, i) => ` r${i}: ${soma(l.a)}${l.mais ?? ''}${folga ? (l.k ? ` ${num(l.k)} f${L.findIndex((q) => q.c === l.c && q.s > 0)}` : ` ${l.s > 0 ? '+' : '-'} f${i}`) : ''} ${l.s > 0 ? '>=' : '<='} ${l.b}`), ...extra.map((e, i) => ` e${i}: ${e}`),
  'Bounds', ...itens.map((it, i) => ` ${it.min} <= x${i} <= ${it.max}`), 'End'].join('\n');

// O HiGHS, sem refazer contas: a mais barata, a mais saudável e a do orçamento passam pelos mesmos problemas, e trocar de opção também.
// O texto traz o problema inteiro, então o mesmo texto tem a mesma resposta. Ficam guardadas as últimas; quem recebe não altera.
const feitas = new Map(); let dono = null;
export function solucao(highs, t) {
  if (dono !== highs) { feitas.clear(); dono = highs; }
  let r = feitas.get(t); if (r) feitas.delete(t); else r = highs.solve(lerLP(t) ?? t, { output_flag: false });
  feitas.set(t, r); if (feitas.size > 60) feitas.delete(feitas.keys().next().value);
  return r;
}

// o mínimo com a margem e o mesmo mínimo pela média são um só
const juntas = (l) => l.filter((q, i) => { const j = l.findIndex((o) => o.c === q.c && o.s === q.s); if (j < i) l[j].v += q.v; return j === i; });

// itens: [{f, preco (R$/kg), min, max (g/dia)}]; lim: {nutriente: [mín, máx]}
export function resolver(highs, itens, lim, risco = null) {
  if (!itens.length) return { ok: false, x: [], custo: 0, faltas: [], T: totais([], []) };
  let L; const xs = (r) => itens.map((_, i) => Math.max(0, r.Columns['x' + i]?.Primal ?? 0));
  const custoDe = (x) => x.reduce((s, v, i) => s + (v * itens[i].preco) / 1000, 0);
  // com a margem da dieta toda, a conta se repete até a margem valer em todos os mínimos (apertar)
  const calcular = (folga) => { for (;;) { L = linhas(itens, lim, risco); const r = solucao(highs, texto(itens, L, folga, retas(risco, lim))); if (r.Status !== 'Optimal' || !apertar(risco, itens, lim, xs(r), 1, folga && ((c) => r.Columns['f' + L.findIndex((q) => q.c === c && q.s > 0)]?.Primal ?? 0))) return r; } };
  let r = calcular();
  if (r.Status === 'Optimal') {
    const x = xs(r), T = totais(itens, x), row = Object.values(r.Rows).reduce((o, q) => ((o[q.Name] = q.Dual ?? 0), o), {});
    return {
      ok: true, x, custo: custoDe(x), T, M: comMargem(risco, itens, lim, x, T), faltas: [],
      // preço (R$/kg) a partir do qual um alimento fora da dieta entraria
      entra: itens.map((it, i) => (x[i] < 1e-6 && it.max > 0 ? it.preco - 1000 * (r.Columns['x' + i]?.Dual ?? 0) : null)),
      // R$ por dia que 1% de cada limite custa
      pesa: juntas(L.map((l, i) => ({ c: l.c, s: l.s, v: Math.abs(row['r' + i] ?? 0) * (PCT[l.c] ? (lim[l.c][l.s > 0 ? 0 : 1] / 100) * T.kcal * .01 : l.b * .01) }))).filter((q) => q.v > 1e-6).sort((a, b) => b.v - a.v),
    };
  }
  r = calcular(true);
  if (r.Status !== 'Optimal') return { ok: false, x: [], custo: 0, faltas: [], T: totais([], []) };
  const x = xs(r), T = totais(itens, x), M = comMargem(risco, itens, lim, x, T), faltas = [];
  L.forEach((l) => { if (l.k) return; const tem = l.s > 0 ? M?.[l.c] ?? T[l.c] : T[l.c], v = lim[l.c][l.s > 0 ? 0 : 1], d = l.s * (v - tem); if (d > (risco ? 2e-5 : 1e-6) * (v || 1)) faltas.push({ c: l.c, s: l.s, v, tem }); });
  return { ok: false, x, custo: custoDe(x), T, M, faltas };
}
