// Refeições do dia: em que parte cada alimento entra no café da manhã, no almoço, no lanche e no jantar.
// A divisão inicial é uma sugestão pelo tipo de alimento, feita para este site. A pessoa muda o que quiser.
import { porGrama } from './dieta.js';
export const REFEICOES = 4;
const MANHA = [.6, 0, .4, 0], PRATO = [0, .55, 0, .45], TODAS = [.4, .3, .3, 0], LANCHE = [.3, 0, .7, 0];
const POR_GRUPO = [PRATO, PRATO, TODAS, PRATO, PRATO, PRATO, MANHA, MANHA, PRATO, MANHA, PRATO, PRATO, PRATO, PRATO, LANCHE]; // na ordem dos grupos da TACO
const EXCECAO = [ // pelo nome, dentro do grupo
  [0, /^(Aveia|Biscoito|Bolo|Canjica|Cerea|Curau|Farinha, láctea|Mingau|Pamonha|Pão|Pipoca|Torrada|Pastel)/, MANHA],
  [3, /^(Manteiga|Margarina)/, MANHA], [5, /^(Presunto|Mortadela|Salame)/, MANHA], [10, /^(Café|Capuccino|Gelatina)/, MANHA],
];
export const sugerida = (f) => EXCECAO.find(([g, r]) => g === f.g && r.test(f.nome))?.[2] ?? POR_GRUPO[f.g] ?? PRATO;
export const parte = (f, refe) => refe?.[f.n] ?? sugerida(f);
// a pessoa informou que a refeição k recebe a fração v do alimento: o que sobra vai para as outras, na proporção em que estavam
export function mudar(p, k, v) {
  v = Math.min(1, Math.max(0, v)); const resto = p.reduce((s, q, i) => s + (i === k ? 0 : q), 0), base = resto > 1e-9 ? p : p.map(() => 1), soma = base.reduce((s, q, i) => s + (i === k ? 0 : q), 0);
  return p.map((_, i) => (i === k ? v : ((1 - v) * base[i]) / soma));
}
// por refeição: gramas de cada alimento, energia, proteína e custo
export function dividir(usar, x, refe) {
  const total = Array.from({ length: REFEICOES }, () => ({ g: 0, kcal: 0, prot: 0, custo: 0 }));
  const linhas = usar.map((u, i) => ({ u, x: x[i] ?? 0 })).filter((q) => q.x >= .05).map(({ u, x: g }) => {
    const p = parte(u.f, refe); p.forEach((q, k) => { const t = total[k]; t.g += q * g; t.kcal += q * g * porGrama(u.f, 'kcal'); t.prot += q * g * porGrama(u.f, 'prot'); t.custo += (q * g * u.preco) / 1000; });
    return { f: u.f, x: g, g: p.map((q) => q * g), mudou: !!refe?.[u.f.n] };
  });
  return { linhas, total };
}
