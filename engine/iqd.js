// Qualidade da dieta: Índice de Qualidade da Dieta Revisado (IQD-R), de 0 a 100 pontos.
// Previdelli AN, Andrade SC, Pires MM, Ferreira SRG, Fisberg RM, Marchioni DM. Rev Saúde Pública 2011;45(4):794-8, Tabela.
// Porções em kcal: Guia Alimentar para a População Brasileira, 2006 (cereais 150, verduras 15, frutas 70, leite 120, carnes 190, óleos 73).
import { linhas, num, totais, resolver, porGrama, solucao } from './dieta.js';
import { partes } from './classes.js';
import { apertar, retas, comMargem } from './zscore.js';

// chave: [nome, pontos, kcal do grupo por 1.000 kcal que dão a nota máxima]
export const GRUPO = {
  frutas: ['Frutas totais', 5, 70], inteiras: ['Frutas integrais (sem suco)', 5, 35], vegetais: ['Verduras e legumes', 5, 15], escuros: ['Verde-escuros, alaranjados e feijões', 5, 7.5],
  cereais: ['Cereais, raízes e tubérculos', 5, 300], integrais: ['Cereais integrais', 5, 150], leite: ['Leite e derivados', 10, 180], carnes: ['Carnes, ovos e feijões', 10, 190], oleos: ['Óleos, oleaginosas e gordura de peixe', 10, 36.5],
};
// chave: [nome, pontos, unidade, [[valor, pontos], ...]]: quanto menos, melhor. Gorduras em % da energia; sódio em g por 1.000 kcal.
export const MENOS = {
  sat: ['Gordura saturada', 10, '% da energia', [[15, 0], [10, 8], [7, 10]]],
  sodio: ['Sódio', 10, 'g por 1.000 kcal', [[2, 0], [1, 8], [.75, 10]]],
  gordaa: ['Gordura sólida, álcool e açúcar', 20, '% da energia', [[35, 0], [10, 20]]],
};
const CARNE = GRUPO.carnes[2], ESC = { sat: 100, sodio: 1000, gordaa: 100 }; // da razão por kcal para a unidade da tabela

export function nota(itens, x, F) {
  const T = {}; itens.forEach((it, i) => { const p = partes(it.f, F); for (const c in p) T[c] = (T[c] ?? 0) + p[c] * x[i]; });
  const E = T.kcal; if (!(E > 0)) return { total: 0, itens: {} };
  const d = (v) => (1000 * v) / E, out = {};
  const sobra = Math.min(d(T.feijao), Math.max(0, d(T.carnes + T.feijao) - CARNE)); // feijão além da nota máxima das carnes conta como vegetal
  const tem = { frutas: d(T.frutas), inteiras: d(T.inteiras), vegetais: d(T.vegetais) + sobra, escuros: d(T.escuros) + sobra, cereais: d(T.cereais), integrais: d(T.integrais), leite: d(T.leite), carnes: d(T.carnes + T.feijao) - sobra, oleos: d(T.oleos) };
  for (const c in GRUPO) out[c] = { p: GRUPO[c][1] * Math.min(1, tem[c] / GRUPO[c][2]), max: GRUPO[c][1] };
  for (const c in MENOS) {
    const v = (T[c] * ESC[c]) / E, [, max, , P] = MENOS[c], i = P.findIndex((q) => v >= q[0]);
    out[c] = { v, max, p: i === 0 ? 0 : i < 0 ? max : P[i][1] + ((P[i][0] - v) * (P[i - 1][1] - P[i][1])) / (P[i][0] - P[i - 1][0]) };
  }
  return { total: Object.values(out).reduce((s, q) => s + q.p, 0), itens: out };
}

// Programação linear. A nota é uma razão (por 1.000 kcal), então o modelo é homogêneo, com a variável t:
// na 1ª etapa, a dieta é medida por 1.000 kcal e t é a escala (Charnes e Cooper); na 2ª, t = 1 e são gramas por dia.
// s = pontos vezes a energia/1.000; l = kcal de feijão que contam como vegetal.
// O feijão só conta como vegetal depois de completar a nota das carnes. São dois casos, cada um linear: sem sobra e com sobra.
function modelo(itens, P, L, sobra, { alvo, teto, extra }) {
  const somar = (a, v = 'x') => a.map((q, i) => (q ? `${num(q)} ${v}${i}` : '')).filter(Boolean).join(' '), col = (c, m = 1) => P.map((p) => p[c] * m), R = [];
  const por = (e, s, b) => R.push(` c${R.length}: ${e || '0 t'} ${s} ${b}`);
  L.forEach((l) => por(`${somar(l.a)}${l.mais ?? ''} ${l.b ? `${num(-l.b)} t` : ''}`.trim(), l.s > 0 ? '>=' : '<=', 0)); extra.forEach((e) => R.push(` c${R.length}: ${e}`));
  itens.forEach((it, i) => { if (it.min) por(`x${i} ${num(-it.min)} t`, '>=', 0); por(`x${i} ${num(-it.max)} t`, '<=', 0); });
  const K = (m) => somar(col('kcal', m / 1000)), S = [];
  for (const [c, [, pts, ref]] of Object.entries(GRUPO)) {
    const m = pts / ref, extra = sobra && { vegetais: 1, escuros: 1, carnes: -1 }[c];
    S.push('s_' + c); por(`s_${c} ${K(-pts)}`, '<=', 0);
    por(`s_${c} ${somar(P.map((p) => -m * (p[c] + (c === 'carnes' ? p.feijao : 0))))} ${extra ? `${num(-m * extra)} l` : ''}`, '<=', 0);
  }
  for (const [c, [, pts, , T]] of Object.entries(MENOS)) {
    S.push('s_' + c); por(`s_${c} ${K(-pts)}`, '<=', 0);
    for (let i = 1; i < T.length; i++) { // cada trecho da tabela é uma reta: pontos = a - b·valor
      const b = (T[i][1] - T[i - 1][1]) / (T[i - 1][0] - T[i][0]), a = T[i][1] + b * T[i][0];
      por(`s_${c} ${somar(P.map((p) => (b * ESC[c] * p[c] - a * p.kcal) / 1000))}`, '<=', 0);
    }
  }
  if (sobra) { por(`${somar(P.map((p) => p.carnes + p.feijao - (CARNE * p.kcal) / 1000))} - l`, '>=', 0); por(`l ${somar(col('feijao', -1))}`, '<=', 0); }
  const custo = somar(itens.map((it) => it.preco / 1000));
  if (teto != null) por(`${custo} ${num(-teto)} t`, '<=', 0);
  if (alvo == null) por(somar(col('kcal')), '=', 1000); else por(`${S.join(' + ')} ${K(-alvo)}`, '>=', 0);
  // abaixo de zero ponto a reta continua: só importa em dietas extremas, e evita dizer que não há solução
  return [alvo == null ? 'Maximize' : 'Minimize', ` obj: ${alvo == null ? S.join(' + ') : custo || '0 t'}`, 'Subject To', ...R, 'Bounds', alvo == null ? ' t >= 0' : ' t = 1', ...Object.keys(MENOS).map((c) => ` s_${c} free`), 'End'].join('\n');
}

const TOL = .01; // ponto: notas mais próximas que isso são empate, e vale a dieta mais barata
// maior nota possível e, a até `folga` ponto dela, o menor custo
function melhor(highs, itens, P, lim, { teto = null, folga = TOL, risco = null } = {}) {
  let sai = null; const X = (r) => itens.map((_, i) => Math.max(0, r.Columns['x' + i]?.Primal ?? 0));
  const calcular = (sobra, o) => { for (;;) { const r = solucao(highs, modelo(itens, P, linhas(itens, lim, risco), sobra, { ...o, extra: retas(risco, lim) })); if (r.Status !== 'Optimal' || !apertar(risco, itens, lim, X(r), r.Columns.t?.Primal ?? 1)) return r; } };
  const casos = [false, true].map((sobra) => { const r = calcular(sobra, { teto }); return { sobra, v: r.Status === 'Optimal' ? r.ObjectiveValue : -Infinity }; });
  const alvo = Math.max(...casos.map((c) => c.v)) - folga;
  for (const c of casos) {
    if (c.v < alvo) continue;
    const r = calcular(c.sobra, { alvo, teto }); if (r.Status !== 'Optimal') continue;
    const x = X(r), custo = x.reduce((q, v, i) => q + (v * itens[i].preco) / 1000, 0);
    if (!sai || custo < sai.custo) sai = { x, custo };
  }
  if (!sai) throw new Error('IQD-R sem solução'); // não deve ocorrer: quem chama já sabe que os limites fecham
  return sai;
}
// mesma entrada de resolver(), mais o teto de custo (R$ por dia). Devolve a dieta de maior nota e, no empate, de menor custo.
export function maisSaudavel(highs, itens, lim, F, teto = null, risco = null) {
  const P = itens.map((it) => partes(it.f, F)), so = itens.map((it) => ({ ...it, preco: 1000 * porGrama(it.f, 'ultra') })); // so: o "custo" é a energia de ultraprocessados
  // ultraprocessados: nenhum, se os limites fecham sem eles; se não, o mínimo para ficar a até 1 ponto da maior nota
  const min = resolver(highs, so, lim, risco);
  if (!min.ok) return resolver(highs, itens, lim, risco);
  const u = min.custo < 1e-4 ? 0 : melhor(highs, so, P, lim, { folga: 1, risco }).custo * 1.0001 + 1e-4;
  lim = { ...lim, ultra: [null, u] };
  const piso = { ...resolver(highs, itens, lim, risco), ultra: u }; // a mais barata dentro dos mesmos limites: o orçamento mínimo
  if (!piso.ok) return piso;
  if (teto != null && teto < piso.custo - .005) return { ...piso, caro: true, piso: piso.custo };
  const { x, custo } = melhor(highs, itens, P, lim, { teto: teto == null ? null : Math.max(teto, piso.custo) + (risco ? 1e-4 : 1e-6), risco });
  const T = totais(itens, x);
  return { ok: true, x, custo, T, M: comMargem(risco, itens, lim, x, T), faltas: [], piso: piso.custo, ultra: u };
}

// Limites da OMS (Healthy diet, 26 jan. 2026): frutas, verduras e legumes por idade; gordura saturada até 10% da energia.
export const oms = (idade) => ({ fv: [idade < 6 ? 250 : idade < 10 ? 350 : 400, null], psat: [null, 10] });
export const juntar = (L, idade) => { const o = oms(idade), s = L.psat?.[1]; return { ...L, ...o, psat: [null, s == null ? 10 : Math.min(10, s)] }; };
export const MAXPADRAO = 300; // g por dia de um alimento sem máximo informado, para a dieta variar
