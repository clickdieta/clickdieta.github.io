// Em que grupo do IQD-R entra cada alimento da TACO (pelo número). Os grupos seguem as listas do Anexo C do
// Guia Alimentar para a População Brasileira (Ministério da Saúde, 2006), base do índice. Classificação feita para
// este site, a partir do nome do alimento: PENDENTE de revisão por um nutricionista.
const S = (t) => new Set(t.split(' ').flatMap((p) => { const [a, b = a] = p.split('-').map(Number); return Array.from({ length: b - a + 1 }, (_, i) => a + i); }));

// exceções ao grupo da TACO
const CEREAL = S('44-45 86-94 99 102-103 121-124 126 129-132 136 140-141 146 533 551 592'); // Guia: "arroz, pães, massas, batata e mandioca"
const NADA = S('55-58 114 324-325 386-390 440-442 444-445 447 453 528 552'); // salgados com recheio, caldos, temperos secos, toucinho, creme de leite e leite condensado
const DOCE_FRUTA = S('167 171 173 176 195 198-199 224 227 245');
const SUCO = S('165 168 170 185 187-188 193 202 209 211 213 215 217-219 230 233-234 248 252 255 258'); // sucos e polpas: fruta total, mas não fruta integral
const VERDURA = S('544 546 559-560'); // quibebe e legumes no vapor; a ervilha verde está em legumes no Guia
const ESCURO = S('64-69 75 81 84-85 100-101 104-106 108-111 115-116 119-120 133 135 152-153 155-156 544'); // verde-escuros e alaranjados
const INTEGRAL = S('1-2 7 32 52 61'); // cereais integrais
const OLEAGINOSA = S('557-558 579-580 587-591 593-597');
const SOJA_BEBIDA = S('582-583'); // o índice põe as bebidas de soja com o leite
const OLEO = S('260 265-266 268-272 520-521 524'); // óleos vegetais líquidos, azeitona e afins; manteiga, dendê e babaçu são gordura sólida
const ALCOOLICA = S('472 474');

// Ultraprocessados (classificação NOVA, usada pelo Guia Alimentar de 2014, que recomenda evitá-los)
export const ULTRA = S('8-18 23-26 30 36 39 46 48 50-52 90 159 167 263-266 323-325 415-424 438-439 443 446 450-452 455 460 465-466 470 479-483 491 495-498 502 504-505 512 515 519 522 524');

// Açúcar de adição: a TACO não informa. ESTIMATIVA: parte do carboidrato que é açúcar adicionado, ou o número do
// alimento equivalente sem açúcar, cujo carboidrato é descontado.
const FRACAO = { 8: .3, 9: .5, 10: .5, 11: .5, 12: .5, 14: .5, 15: .45, 16: .45, 17: .45, 18: .45, 20: .4, 23: .3, 24: .3, 29: .4, 30: .5, 36: .4, 46: .3, 495: .9, 496: .9, 498: .85, 512: .8, 579: .8, 580: .8,
  ...Object.fromEntries([470, 473, 479, 480, 481, 482, 483, 491, 492, 493, 494, 499, 500, 501, 502, 503, 504, 505, 506, 507, 508, 509, 510, 515, 522].map((n) => [n, 1])) };
const IGUAL = { 26: 25, 167: 168, 171: 172, 173: 172, 176: 182, 195: 194, 198: 200, 199: 200, 224: 225, 227: 225, 245: 244, 446: 448, 450: 448, 451: 448, 452: 448, 453: 458, 455: 458, 460: 448, 466: 448 };

export function grupo(f) {
  const n = f.n;
  if (CEREAL.has(n)) return 'cereal';
  if (NADA.has(n) || DOCE_FRUTA.has(n)) return '';
  if (VERDURA.has(n)) return 'vegetal';
  if (OLEAGINOSA.has(n)) return 'oleaginosa';
  if (SOJA_BEBIDA.has(n)) return 'leite';
  return ['cereal', 'vegetal', 'fruta', '', 'carne', 'carne', 'leite', '', 'carne', '', '', '', '', 'feijao', 'oleaginosa'][f.g]; // os demais pratos prontos (grupo 12) misturam grupos: não somam pontos de nenhum
}
// Para cada grama do alimento, o que ele soma em cada parte do índice (kcal; sódio em g)
export function partes(f, F) {
  const g = grupo(f), n = f.n, k = f.kcal ?? 0;
  const base = IGUAL[n] ? F?.get(IGUAL[n])?.carb ?? 0 : 0;
  const acucar = 4 * (IGUAL[n] ? Math.max(0, (f.carb ?? 0) - base) : (FRACAO[n] ?? 0) * (f.carb ?? 0));
  const e = Math.max(0, k - acucar), boa = 9 * ((f.mono ?? 0) + (f.poli ?? 0)), sat = 9 * (f.sat ?? 0);
  const v = {
    kcal: k, frutas: g === 'fruta' ? e : 0, inteiras: g === 'fruta' && !SUCO.has(n) ? e : 0,
    vegetais: g === 'vegetal' ? e : 0, escuros: g === 'vegetal' && ESCURO.has(n) ? e : 0, feijao: g === 'feijao' ? e : 0,
    cereais: g === 'cereal' ? e : 0, integrais: INTEGRAL.has(n) ? e : 0, leite: g === 'leite' ? e : 0, carnes: g === 'carne' ? e : 0,
    oleos: OLEO.has(n) || g === 'oleaginosa' || f.g === 4 ? boa : 0, sat, sodio: (f.na ?? 0) / 1000,
    // gordura sólida (saturada e trans), álcool e açúcar de adição
    gordaa: sat + 9 * ((f.t18_1 ?? 0) + (f.t18_2 ?? 0)) + (ALCOOLICA.has(n) ? k : acucar),
  };
  for (const c in v) v[c] /= 100;
  return v;
}
// frutas, verduras e legumes como a OMS conta: sem sucos, doces, raízes e tubérculos
export const contaFV = (f) => { const g = grupo(f); return +(g === 'vegetal' || (g === 'fruta' && !SUCO.has(f.n))); };
