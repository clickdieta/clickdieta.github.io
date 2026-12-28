// "Atualizar preços": a janela. Mostra o preço atual e o de mercado de cada alimento da lista, e só muda alguma coisa quando a pessoa confirma.
// De onde vêm os preços: tools/mercado.py. Como o preço de compra vira o do alimento da lista: engine/mercado.js.
import { L, loc, nome } from './idioma.js';
import { preco, precosDe, REGIOES, ESTADOS } from '../engine/mercado.js';

const $ = (s) => document.querySelector(s);
const PROD = { // o que foi pesquisado: [português, inglês, espanhol]
  arroz: ['Arroz branco', 'White rice', 'Arroz blanco'], farinhaTrigo: ['Farinha de trigo', 'Wheat flour', 'Harina de trigo'], farinhaMilho: ['Farinha de milho', 'Corn flour', 'Harina de maíz'], fuba: ['Fubá', 'Cornmeal', 'Harina fina de maíz'], macarrao: ['Macarrão', 'Pasta', 'Pasta'],
  pao: ['Pão comum', 'White bread', 'Pan común'], farinhaMandioca: ['Farinha de mandioca', 'Cassava flour', 'Harina de yuca'], feijao: ['Feijão', 'Dry beans', 'Legumbres secas'], feijaoCarioca: ['Feijão carioca', 'Pinto beans', 'Frijol pinto'], feijaoPreto: ['Feijão preto', 'Black beans', 'Frijol negro'],
  graoBico: ['Grão-de-bico', 'Chickpeas', 'Garbanzo'], lentilha: ['Lentilha', 'Lentils', 'Lenteja'], amendoim: ['Amendoim', 'Peanuts', 'Cacahuete'], noz: ['Noz sem casca', 'Shelled walnuts', 'Nuez sin cáscara'],
  acucar: ['Açúcar', 'Sugar', 'Azúcar'], mel: ['Mel', 'Honey', 'Miel'], cafe: ['Café torrado e moído', 'Ground roast coffee', 'Café tostado y molido'], sal: ['Sal', 'Salt', 'Sal'], manteiga: ['Manteiga', 'Butter', 'Mantequilla'], azeite: ['Azeite extra virgem', 'Extra virgin olive oil', 'Aceite de oliva extra virgen'],
  oleoSoja: ['Óleo de soja', 'Soybean oil', 'Aceite de soja'], oleoMilho: ['Óleo de milho', 'Corn oil', 'Aceite de maíz'], oleoGirassol: ['Óleo de girassol', 'Sunflower oil', 'Aceite de girasol'],
  leite: ['Leite', 'Milk', 'Leche'], leiteDesnatado: ['Leite desnatado', 'Nonfat milk', 'Leche descremada'], leitePo: ['Leite em pó', 'Milk powder', 'Leche en polvo'], iogurte: ['Iogurte natural', 'Plain yogurt', 'Yogur natural'], iogurteDesnatado: ['Iogurte desnatado', 'Nonfat yogurt', 'Yogur descremado'],
  queijoFrescal: ['Queijo fresco', 'Fresh cheese', 'Queso fresco'], queijoPadrao: ['Queijo minas padrão', 'Minas cheese, cured', 'Queso minas curado'], mussarela: ['Muçarela', 'Mozzarella', 'Mozzarella'], parmesao: ['Parmesão', 'Parmesan', 'Parmesano'], queijoPrato: ['Queijo prato', 'Prato cheese', 'Queso prato'], ovo: ['Ovo', 'Eggs', 'Huevo'],
  carne: ['Carne bovina sem osso', 'Boneless beef', 'Carne de res sin hueso'], acem: ['Acém', 'Beef chuck', 'Aguja de res'], moida: ['Carne moída', 'Ground beef', 'Carne molida'], alcatra: ['Alcatra', 'Beef sirloin', 'Cuadril de res'], contrafile: ['Contrafilé', 'Strip loin', 'Lomo de res'], mignon: ['Filé mignon', 'Beef tenderloin', 'Solomillo de res'],
  fraldinha: ['Fraldinha', 'Flank steak', 'Vacío de res'], costela: ['Costela bovina', 'Beef ribs', 'Costilla de res'], porco: ['Carne suína', 'Pork', 'Carne de cerdo'], bisteca: ['Bisteca suína', 'Pork chops', 'Chuleta de cerdo'], lombo: ['Lombo suíno', 'Pork loin', 'Lomo de cerdo'], pernil: ['Pernil suíno', 'Pork leg', 'Pernil de cerdo'],
  presunto: ['Presunto', 'Ham', 'Jamón cocido'], linguicaPorco: ['Linguiça suína', 'Pork sausage', 'Salchicha de cerdo'], frango: ['Frango inteiro', 'Whole chicken', 'Pollo entero'], peito: ['Peito com osso', 'Bone-in breast', 'Pechuga con hueso'], peitoSem: ['Peito sem osso', 'Boneless breast', 'Pechuga sin hueso'],
  coxa: ['Coxa e sobrecoxa', 'Chicken legs', 'Pierna y muslo'], sardinha: ['Sardinha', 'Sardines', 'Sardina'], batata: ['Batata', 'Potatoes', 'Papa (patata)'], tomate: ['Tomate', 'Tomatoes', 'Tomate'], cebola: ['Cebola', 'Onions', 'Cebolla'], cenoura: ['Cenoura', 'Carrots', 'Zanahoria'], beterraba: ['Beterraba', 'Beets', 'Remolacha'],
  chuchu: ['Chuchu', 'Chayote', 'Chayote'], repolho: ['Repolho', 'Cabbage', 'Repollo'], mandioca: ['Mandioca', 'Cassava', 'Yuca'], abobora: ['Abóbora', 'Squash', 'Calabaza'], abobrinha: ['Abobrinha', 'Zucchini', 'Calabacín'], berinjela: ['Berinjela', 'Eggplant', 'Berenjena'], acelga: ['Acelga', 'Swiss chard', 'Acelga'], aipo: ['Aipo', 'Celery', 'Apio'],
  alhoPoro: ['Alho-poró', 'Leeks', 'Puerro'], brocolis: ['Brócolis', 'Broccoli', 'Brócoli'], couveFlor: ['Couve-flor', 'Cauliflower', 'Coliflor'], rabanete: ['Rabanete', 'Radishes', 'Rábano'], vagem: ['Vagem', 'Green beans', 'Judías verdes'], alface: ['Alface', 'Lettuce', 'Lechuga'], alfaceRomana: ['Alface-romana', 'Romaine lettuce', 'Lechuga romana'],
  pepino: ['Pepino', 'Cucumber', 'Pepino'], pimentao: ['Pimentão', 'Bell pepper', 'Pimiento'], alho: ['Alho', 'Garlic', 'Ajo'], banana: ['Banana', 'Bananas', 'Banana'], laranja: ['Laranja', 'Oranges', 'Naranja'], tangerina: ['Tangerina', 'Tangerines', 'Mandarina'], limao: ['Limão', 'Lemons', 'Limón'], maca: ['Maçã', 'Apples', 'Manzana'], pera: ['Pera', 'Pears', 'Pera'],
  pessego: ['Pêssego', 'Peaches', 'Durazno (melocotón)'], ameixa: ['Ameixa', 'Plums', 'Ciruela'], uva: ['Uva', 'Grapes', 'Uva'], morango: ['Morango', 'Strawberries', 'Fresa'], melao: ['Melão', 'Melon', 'Melón'], melancia: ['Melancia', 'Watermelon', 'Sandía'], abacate: ['Abacate', 'Avocado', 'Aguacate'], abacaxi: ['Abacaxi', 'Pineapple', 'Piña'], manga: ['Manga', 'Mango', 'Mango'],
  caqui: ['Caqui', 'Persimmon', 'Caqui'], kiwi: ['Kiwi', 'Kiwifruit', 'Kiwi'],
};
export { PROD };
const PAIS = { ES: ['Espanha', 'Spain', 'España'], FR: ['França', 'France', 'Francia'], GB: ['Reino Unido', 'United Kingdom', 'Reino Unido'], CN: ['China', 'China', 'China'], JP: ['Japão', 'Japan', 'Japón'], KR: ['Coreia do Sul', 'South Korea', 'Corea del Sur'], ID: ['Indonésia', 'Indonesia', 'Indonesia'], IN: ['Índia', 'India', 'India'], PH: ['Filipinas', 'Philippines', 'Filipinas'] };
const REG = { BR: ['Brasil', 'Brazil', 'Brasil'], US: ['Estados Unidos', 'United States', 'Estados Unidos'], CN: ['China', 'China', 'China'], EU: ['Europa', 'Europe', 'Europa'], AS: ['Ásia', 'Asia', 'Asia'] };
const DIEESE = ['DIEESE', 'https://www.dieese.org.br/cesta/'], SEAB = ['Deral/SEAB-PR', 'https://www.agricultura.pr.gov.br/deral/precos'], FAO = ['FAO', 'https://fpma.fao.org/'], MOA = () => [L('Ministério da Agricultura da China', 'China’s Ministry of Agriculture', 'Ministerio de Agricultura de China'), 'https://xmsyj.moa.gov.cn/jcyj/'];
const FONTES = { BR: () => [DIEESE, SEAB], US: () => [['Bureau of Labor Statistics', 'https://www.bls.gov/cpi/factsheets/average-prices.htm']], CN: () => [MOA(), FAO], AS: () => [FAO, MOA()],
  EU: () => [['MAPA', 'https://www.mapa.gob.es/es/alimentacion/temas/consumo-tendencias/panel-de-consumo-alimentario/'], ['INSEE', 'https://www.insee.fr/fr/statistiques/series/103157792'], FAO] };

let ctx, d, reg, uf;
export function abrir(c, dados) {
  ctx = c; d = dados; let g = {}; try { g = JSON.parse(localStorage.getItem('clickdieta-mercado')) ?? {}; } catch { /* sem armazenamento */ }
  reg = REGIOES.includes(g.reg) && precosDe(d, g.reg) ? g.reg : 'BR'; uf = precosDe(d, 'BR', g.uf) && Object.hasOwn(ESTADOS, g.uf) ? g.uf : '';
  let box = $('#mkt');
  if (!box) {
    box = Object.assign(document.createElement('dialog'), { id: 'mkt', className: 'guide mkt' }); box.setAttribute('aria-labelledby', 'mk-t'); document.body.append(box);
    box.addEventListener('click', (e) => {
      if (e.target === box || e.target.closest('[data-close]')) return box.close();
      const b = e.target.closest('[data-reg]'); if (b) { reg = b.dataset.reg; desenhar(); $(`[data-reg="${reg}"]`).focus(); }
    });
    box.addEventListener('change', (e) => { if (e.target.id === 'mk-uf') { uf = e.target.value; desenhar(); } });
    box.addEventListener('submit', (e) => { e.preventDefault(); usar(); });
    box.addEventListener('close', () => $('#mercado')?.focus());
  }
  const titulo = L('Preços de mercado', 'Market prices', 'Precios de mercado'), regiao = L('Região', 'Region', 'Región');
  box.innerHTML = `<form novalidate><div class="g-head"><h2 id="mk-t">${titulo}</h2><button type="button" class="g-x" data-close aria-label="${L('Fechar', 'Close', 'Cerrar')}"><svg viewBox="0 0 16 16" aria-hidden="true"><path d="M4 4l8 8M12 4l-8 8"/></svg></button></div>
    <div class="g-body"><div class="seg" id="mk-r" role="group" aria-label="${regiao}">${['BR', ...REGIOES.filter((r) => precosDe(d, r))].map((r) => `<button type="button" data-reg="${r}">${L(...REG[r])}</button>`).join('')}</div>
      <div class="campos" id="mk-e"><label class="larga">${L('Estado', 'State (Brazil)', 'Estado (Brasil)')}<select id="mk-uf"><option value="" disabled${uf ? '' : ' selected'}>${L('Selecione o estado', 'Select the state', 'Seleccione el estado')}</option>${Object.entries(ESTADOS).filter(([u]) => d.states[u]).sort((a, b) => a[1].localeCompare(b[1], 'pt')).map(([u, n]) => `<option value="${u}"${u === uf ? ' selected' : ''}>${n}</option>`).join('')}</select></label></div>
      <div id="mk-l" aria-live="polite"></div></div>
    <div class="mk-pe"><button type="button" class="btn vazado" data-close>${L('Cancelar', 'Cancel', 'Cancelar')}</button><button type="submit" class="btn" id="mk-usar">${L('Usar estes preços', 'Use these prices', 'Usar estos precios')}</button></div></form>`;
  desenhar(); box.showModal(); (reg === 'BR' ? $('#mk-uf') : $(`[data-reg="${reg}"]`)).focus();
}
const lugar = () => precosDe(d, reg, uf);
const linhas = () => ctx.itens.map((it) => ({ it, f: ctx.F.get(it.n), q: preco(it.n, lugar(), ctx.F) }));
const lista = (a) => new Intl.ListFormat(loc()).format(a);
const mes = (s) => new Date(s + 'T12:00:00').toLocaleDateString(loc(), { month: 'short', year: 'numeric' });

function desenhar() {
  document.querySelectorAll('[data-reg]').forEach((b) => b.setAttribute('aria-pressed', b.dataset.reg === reg)); $('#mk-e').hidden = reg !== 'BR';
  const P = lugar(), { fmt, h, reais } = ctx; $('#mk-usar').hidden = !P; if (!P) { $('#mk-l').innerHTML = ''; return; }
  const todas = linhas(), com = todas.filter((l) => l.q), sem = todas.filter((l) => !l.q); $('#mk-usar').hidden = !com.length;
  const nota = ({ k, q }) => [`${L(...PROD[k])}: ${reais(q.kg)}/kg`, mes(q.date), q.e && L('estimativa', 'estimate', 'estimación'), q.a && (q.of?.length > 1 ? L('na China, atacado', 'in China, wholesale', 'en China, mayorista') : L('atacado', 'wholesale', 'mayorista')), q.of && (q.of.length > 2 ? L(`média de ${q.of.length} países`, `mean of ${q.of.length} countries`, `promedio de ${q.of.length} países`) : lista(q.of.map((c) => L(...PAIS[c]))))].filter(Boolean).join(', ');
  const par = (t) => `<p class="nota">${t}</p>`, est = com.some((l) => l.q.q.e);
  $('#mk-l').innerHTML = (com.length ? `<table class="tab mk-tab"><thead><tr><th scope="col">${L('Alimento', 'Food', 'Alimento')}</th><th scope="col" class="n">${L('Atual', 'Current', 'Actual')}<small>R$/kg</small></th><th scope="col" class="n">${L('Mercado', 'Market', 'Mercado')}<small>R$/kg</small></th></tr></thead><tbody>${com.map(({ it, f, q }) => `<tr><th scope="row">${h(nome(f))}<small>${nota(q)}</small></th><td class="n">${it.preco == null ? '<span class="sr">' + L('sem preço', 'no price', 'sin precio') + '</span>' : fmt(it.preco, 2)}</td><td class="n"><b>${fmt(q.v, 2)}</b></td></tr>`).join('')}</tbody></table>`
    + par(L('O mercado vende o alimento cru e inteiro. O preço ao lado de cada alimento já desconta casca, ossos e aparas e considera a água que ele ganha ou perde no cozimento.', 'The market sells the food raw and whole. The price beside each food already allows for peel, bones and trimmings, and for the water it gains or loses in cooking.', 'El mercado vende el alimento crudo y entero. El precio al lado de cada alimento ya descuenta cáscara, huesos y recortes, y considera el agua que gana o pierde en la cocción.')) : par(L('Nenhum alimento da sua lista tem cotação nesta região.', 'No food in your list has a quotation in this region.', 'Ningún alimento de su lista tiene cotización en esta región.')))
    + (sem.length && com.length ? par(`<b>${L('Sem cotação, o preço atual é mantido', 'No quotation, the current price is kept', 'Sin cotización, se mantiene el precio actual')}:</b> ${h(lista(sem.map((l) => nome(l.f))))}.`) : '')
    + (reg === 'BR' ? (est ? par(L('<b>Estimativa:</b> o produto não é pesquisado neste estado. O valor parte do preço no Paraná e da diferença de preço entre as capitais. Nos produtos em que foi possível conferir, a diferença média para o preço real foi de 14%.', '<b>Estimate:</b> the product is not surveyed in this state. The value starts from the price in Paraná and the price difference between the state capitals. For the products that could be checked, it was 14% away from the real price on average.', '<b>Estimación:</b> el producto no se encuesta en este estado. El valor parte del precio en Paraná y de la diferencia de precio entre las capitales. En los productos que se pudieron verificar, la diferencia media con el precio real fue del 14%.')) : '')
      : par(L(`Preços praticados na região, convertidos em reais (dólar a ${reais(d.world.dollar)}). Não são preços do Brasil.`, `Prices in the region itself, converted to Brazilian reais (US$ 1 = ${reais(d.world.dollar)}). They are not prices in Brazil.`, `Precios practicados en la región, convertidos a reales brasileños (US$ 1 = ${reais(d.world.dollar)}). No son precios de Brasil.`)))
    + par(`${L('Fontes', 'Sources', 'Fuentes')}: ${FONTES[reg]().map(([n, u]) => `<a href="${u}" target="_blank" rel="noopener">${n}</a>`).join(', ')}. ${L('Os preços são consultados toda semana e podem ser diferentes dos seus: confirme antes de decidir.', 'The prices are checked every week and may differ from yours: confirm them before deciding.', 'Los precios se consultan cada semana y pueden ser diferentes de los suyos: confírmelos antes de decidir.')}`);
}
function usar() {
  if (!lugar()) return;
  try { localStorage.setItem('clickdieta-mercado', JSON.stringify({ reg, uf })); } catch { /* sem armazenamento */ }
  $('#mkt').close(); ctx.aplicar(new Map(linhas().filter((l) => l.q).map((l) => [l.it.n, l.q.v])), reg === 'BR' ? ESTADOS[uf] : L(...REG[reg]));
}
