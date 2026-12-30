// "Atualizar preços": do preço de mercado (dados/mercado.json, feito por tools/mercado.py toda semana) ao preço por kg do alimento como ele aparece na TACO.
// O mercado vende o produto cru, com casca e osso. Preço do alimento = preço de compra ÷ parte que se come × (cozido: quanto do cru há em 1 kg dele).
//   casca, osso e aparas (%): USDA National Nutrient Database, SR 28, campo "refuse";
//   cozido: a própria TACO. O preparo muda a água, não a matéria seca (grãos, verduras) nem a proteína (carnes, ovo): a razão entre o cozido e o cru dá quanto do cru foi usado.
// Alimento fora desta lista não tem cotação: o preço dele não muda.
const X = {
  // número na TACO: [produto do mercado, perda %, cru correspondente, base]. Com mais de um produto, vale o primeiro que a região tiver, com a perda dele.
  3: ['arroz', 0, 4, 's'], 4: ['arroz'], 35: ['farinhaTrigo'], 33: ['farinhaMilho'], 43: ['fuba'], 40: ['macarrao'], 53: ['pao'],
  64: ['abobora', 30, 65, 's'], 65: ['abobora', 30], 70: ['abobrinha', 5, 71, 's'], 71: ['abobrinha', 5], 74: ['acelga', 8], 76: ['aipo', 11], 77: [['alface', 'alfaceRomana'], [5, 6]], 78: [['alface', 'alfaceRomana'], [36, 6]], 79: [['alface', 'alfaceRomana'], [26, 6]], 80: [['alface', 'alfaceRomana'], [20, 6]], 82: ['alho', 13], 83: ['alhoPoro', 56],
  91: ['batata', 25, 92, 's'], 92: ['batata', 25], 95: ['berinjela', 19, 96, 's'], 96: ['berinjela', 19], 97: ['beterraba', 33, 98, 's'], 98: ['beterraba', 33], 100: ['brocolis', 39, 101, 's'], 101: ['brocolis', 39], 107: ['cebola', 10], 109: ['cenoura', 11, 110, 's'], 110: ['cenoura', 11],
  112: ['chuchu', 1, 113, 's'], 113: ['chuchu', 1], 117: ['couveFlor', 61], 118: ['couveFlor', 61, 117, 's'], 121: ['farinhaMandioca'], 122: ['farinhaMandioca'], 129: ['mandioca', 16, 130, 's'], 130: ['mandioca', 16], 142: ['pepino', 3], 143: ['pimentao', 18], 144: ['pimentao', 18], 145: ['pimentao', 18],
  148: ['rabanete', 10], 149: ['repolho', 20], 157: ['tomate', 9], 161: ['tomate', 9], 162: ['vagem', 12],
  163: ['abacate', 26], 164: ['abacaxi', 49], 172: ['ameixa', 6], 179: ['banana', 36], 182: ['banana', 36], 189: ['caqui', 16], 207: ['kiwi', 24], 208: ['laranja', 27], 212: ['laranja', 27], 214: ['laranja', 27], 216: ['laranja', 27], 220: ['limao', 16], 221: ['maca', 10], 222: ['maca', 10],
  228: ['manga', 29], 229: ['manga', 29], 231: ['manga', 29], 235: ['melancia', 48], 236: ['melao', 49], 237: ['tangerina', 26], 238: ['tangerina', 26], 239: ['morango', 6], 242: ['pera', 10], 243: ['pera', 10], 244: ['pessego', 4], 251: ['tangerina', 26], 256: ['uva', 4], 257: ['uva', 4],
  260: ['azeite'], 261: ['manteiga'], 262: ['manteiga'], 269: ['oleoGirassol'], 270: ['oleoMilho'], 272: ['oleoSoja'], 321: ['sardinha'],
  326: ['moida', 0, 327, 'p'], 327: ['moida'], 328: ['acem', 0, 329, 'p'], 329: ['acem'], 343: ['contrafile'], 344: ['contrafile', 0, 343, 'p'], 347: ['costela', 27, 348, 'p'], 348: ['costela', 27],
  349: ['carne', 0, 350, 'p'], 350: ['carne'], 351: ['carne', 0, 352, 'p'], 352: ['carne'], 357: ['mignon'], 358: ['mignon', 0, 357, 'p'], 361: ['fraldinha', 0, 362, 'p'], 362: ['fraldinha'], 369: ['alcatra'], 370: ['alcatra', 0, 369, 'p'], 376: ['carne'], 377: ['carne', 0, 376, 'p'],
  396: ['coxa', 27, 397, 'p'], 397: ['coxa', 27], 398: ['coxa', 43, 399, 'p'], 399: ['coxa', 43], 411: ['coxa', 27, 412, 'p'], 412: ['coxa', 27], 413: ['coxa', 43, 414, 'p'], 414: ['coxa', 43],
  402: ['frango', 32], 403: ['frango', 52, 405, 'p'], 404: ['frango', 52, 405, 'p'], 405: ['frango', 52],
  406: ['peito', 20, 407, 'p'], 407: ['peito', 20], 408: [['peitoSem', 'peito'], [0, 28], 409, 'p'], 409: [['peitoSem', 'peito'], [0, 28]], 410: [['peitoSem', 'peito'], [0, 28], 409, 'p'],
  421: ['linguicaPorco'], 427: [['bisteca', 'porco'], [22, 0]], 429: [['bisteca', 'porco'], [22, 0], 427, 'p'], 432: [['lombo', 'porco'], [0, 0], 433, 'p'], 433: [['lombo', 'porco'], [0, 0]], 435: [['pernil', 'porco'], [35, 0], 436, 'p'], 436: [['pernil', 'porco'], [35, 0]], 438: ['presunto'], 439: ['presunto'],
  448: ['iogurte'], 449: ['iogurteDesnatado'], 457: ['leiteDesnatado'], 458: ['leite'], 459: ['leitePo'], 461: ['queijoFrescal'], 462: ['queijoPadrao'], 463: ['mussarela'], 464: ['parmesao'], 467: ['queijoPrato'],
  488: ['ovo', 12, 489, 'p'], 489: ['ovo', 12], 492: ['acucar'], 494: ['acucar'], 507: ['mel'], 511: ['cafe'], 517: ['sal'], 557: ['amendoim'], 597: ['noz'],
  561: [['feijaoCarioca', 'feijao'], [0, 0], 562, 's'], 562: [['feijaoCarioca', 'feijao'], [0, 0]], 567: [['feijaoPreto', 'feijao'], [0, 0], 568, 's'], 568: [['feijaoPreto', 'feijao'], [0, 0]], 575: ['graoBico'], 577: ['lentilha', 0, 578, 's'], 578: ['lentilha'],
};
export const temCotacao = (n) => n in X;
const seco = (f) => 100 - f.agua;
// R$ por kg do alimento n da TACO a partir dos preços de uma região. null: sem cotação nela.
export function preco(n, precos, F) {
  if (!X[n]) return null;
  const [chaves, perdas = 0, cru, base] = X[n], l = [].concat(chaves), i = l.findIndex((k) => precos[k]); if (i < 0) return null;
  const perda = [].concat(perdas)[i], q = precos[l[i]], f = F.get(n), c = cru && F.get(cru), usa = c ? (base === 'p' ? f.prot / c.prot : seco(f) / seco(c)) : 1; // usa: kg do cru em 1 kg do pronto
  return { v: Math.round((q.kg / (1 - perda / 100)) * usa * 100) / 100, k: l[i], q, perda, usa };
}

// Quanto comprar para ter 1 kg do alimento como ele aparece na lista: o cru, com casca e osso. null: sem dado para converter.
export function compra(n, F) {
  if (!X[n]) return null;
  const [, perdas = 0, cru, base] = X[n], f = F.get(n), c = cru && F.get(cru), usa = c ? (base === 'p' ? f.prot / c.prot : seco(f) / seco(c)) : 1;
  return usa / (1 - [].concat(perdas)[0] / 100);
}

const URL_DADOS = new URL('../dados/mercado.json', import.meta.url);
let dados;
export async function carregar() { // só quando a janela é aberta
  if (dados) return dados;
  const r = await fetch(URL_DADOS, { cache: 'no-cache' }); if (!r.ok) throw new Error(`${URL_DADOS}: ${r.status}`);
  const d = await r.json(); if (!Object.keys(d.states ?? {}).length) throw new Error('sem estados'); return (dados = d);
}
export const REGIOES = ['US', 'CN', 'EU', 'AS']; // além do Brasil; as duas últimas são médias de países
export const precosDe = (d, reg, uf) => (reg === 'BR' ? d.states[uf] : d.world?.regions?.[reg]) ?? null;
export const ESTADOS = {
  AC: 'Acre', AL: 'Alagoas', AP: 'Amapá', AM: 'Amazonas', BA: 'Bahia', CE: 'Ceará', DF: 'Distrito Federal', ES: 'Espírito Santo', GO: 'Goiás', MA: 'Maranhão', MT: 'Mato Grosso', MS: 'Mato Grosso do Sul', MG: 'Minas Gerais',
  PA: 'Pará', PB: 'Paraíba', PR: 'Paraná', PE: 'Pernambuco', PI: 'Piauí', RJ: 'Rio de Janeiro', RN: 'Rio Grande do Norte', RS: 'Rio Grande do Sul', RO: 'Rondônia', RR: 'Roraima', SC: 'Santa Catarina', SP: 'São Paulo', SE: 'Sergipe', TO: 'Tocantins',
};
