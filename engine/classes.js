// Em que grupo do IQD-R entra cada alimento da TACO (pelo número). Os grupos seguem as listas do Anexo C do
// Guia Alimentar para a População Brasileira (Ministério da Saúde, 2006), base do índice. A TACO não traz esta
// classificação: ela foi feita para este site em 25/12/2026, pelos critérios escritos abaixo, sem revisão de nutricionista.
const S = (t) => new Set(t.split(' ').flatMap((p) => { const [a, b = a] = p.split('-').map(Number); return Array.from({ length: b - a + 1 }, (_, i) => a + i); }));

// exceções ao grupo da TACO
const CEREAL = S('44-45 86-94 99 102-103 121-124 126 129-132 136 140-141 146 533 551 592'); // Guia: "arroz, pães, massas, batata e mandioca"
const NADA = S('55-58 114 324-325 386-390 440-442 444-445 447 453 528 552'); // salgados com recheio, caldos, temperos secos, toucinho, creme de leite e leite condensado
const DOCE_FRUTA = S('167 171 173 176 195 198-199 224 227 245');
const SUCO = S('165 168 170 185 187-188 193 202 209 211 213 215 217-219 230 233-234 248 252 255 258'); // sucos e polpas: fruta total, mas não fruta integral
const VERDURA = S('544 546 559-560'); // quibebe e legumes no vapor; a ervilha verde está em legumes no Guia
// verde-escuros e alaranjados: folhas verdes, brócolis, abóbora e cenoura com 100 mcg ou mais de vitamina A (RAE) por 100 g na TACO,
// ou o mesmo vegetal em outra forma quando falta o dado. A alface-americana e a cebolinha ficam de fora.
const ESCURO = S('64-69 75 78-81 84-85 100-101 104-106 109-111 115-116 119-120 133 135 152-153 155-156 544 546');
const INTEGRAL = S('1-2 7 32 52 61'); // cereais integrais
const OLEAGINOSA = S('557-558 579-580 587-591 593-597');
const SOJA_BEBIDA = S('582-583'); // o índice põe as bebidas de soja com o leite
const OLEO = S('260 265-266 268-272 520-521 524'); // óleos vegetais líquidos, azeitona e afins; manteiga, dendê e babaçu são gordura sólida
const ALCOOLICA = S('472 474');

// Ultraprocessados (classificação NOVA, usada pelo Guia Alimentar de 2014, que recomenda evitá-los). Critérios do Guia, p. 39 a 41:
// biscoitos, bolos e misturas, cereais matinais, pães de forma e pães com açúcar ou gordura, embutidos, molhos e temperos prontos, produtos
// congelados para aquecer, laticínios adoçados ou com emulsificante, guloseimas, refrigerantes e gorduras hidrogenadas ou interesterificadas.
export const ULTRA = S('8-18 23-26 30 36 39 46 48-52 54 90 99 159 167 263-266 323-325 389-390 415-424 438-439 443 446 450-452 455 460 465-466 468 470 479-483 491 495-498 502 504-505 512 515 518-519 522 524');

// Açúcar de adição: a TACO não informa. Parte do carboidrato que é açúcar adicionado, nesta ordem de preferência:
// 1. rótulos brasileiros (açúcares adicionados ÷ carboidratos, por 100 g), do Open Food Facts em 25/12/2026: mediana de um valor por marca,
//    com três marcas ou mais, ou com duas que concordam. Ficaram de fora os cadastros com valor convertido da porção e as versões sem açúcar;
// 2. alimento equivalente do USDA (FoodData Central, SR Legacy, 2018; número ao lado), em que quase todo o açúcar é adicionado.
// Conferido também com a coluna "açúcar de adição" das tabelas do IBGE (POF 2008-2009, publicadas em 2011).
const FRACAO = {
  // rótulos (marcas)
  8: .28, // maisena e maria (11)
  9: .5, 10: .5, // recheados (9)
  11: .6, 12: .6, // wafers (8)
  13: .07, // cream crackers (3)
  15: .51, 16: .51, 17: .51, 18: .51, // bolos prontos (6)
  23: .25, 24: .17, // uma marca só, a do próprio produto: Mucilon (de arroz) e Neston
  52: .1, 54: .16, // pão de forma integral (23), sovado e bisnaguinha (12)
  167: .74, // açaí adoçado (7)
  176: .52, // bananinha (3)
  446: .64, 450: .64, 451: .64, 452: .64, // iogurtes e bebidas lácteas com fruta (10)
  453: .82, 501: .72, // leite condensado (8) e doce de leite (25)
  460: .78, 466: .57, // leite fermentado (6) e petit suisse (2)
  491: .91, 512: .55, 515: .86, // achocolatado (8), cappuccino (2) e gelatina em pó (2)
  495: .77, 496: .73, 498: .86, // chocolates ao leite (15), com castanhas (2) e meio amargo (5)
  579: .84, 580: .81, // paçoca (9) e pé de moleque (6)
  // USDA
  14: .53, // mistura para bolo: 174947
  25: .09, 26: .44, // flocos de milho, sem e com açúcar: 174648 e 172990
  30: .48, 46: .48, // pó para pudim, para cozinhar: 169603
  36: .34, // cereal infantil misto, em pó: 170964
  20: .42, 29: .42, // arroz-doce, 168782 (63%), menos a lactose do leite
  48: .17, 49: .11, 50: .11, 51: .11, // pães industrializados: 172678 e 174924
  506: .83, // marmelada: a mesma parte da goiabada
  // só açúcar, ou quase
  ...Object.fromEntries([470, 473, 479, 480, 481, 482, 483, 492, 493, 494, 499, 502, 503, 504, 505, 507, 508, 509, 510, 522].map((n) => [n, 1])),
};
// carboidrato a mais que o do mesmo alimento sem açúcar, na própria TACO
const IGUAL = { 171: 172, 173: 172, 195: 194, 198: 200, 199: 200, 224: 225, 227: 225, 245: 244, 455: 458, 500: 65 };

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
