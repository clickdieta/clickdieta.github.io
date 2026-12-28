// Português, inglês e espanhol. Os textos do app.js ficam no próprio app.js, em diz(português, inglês, espanhol). Aqui estão os textos fixos
// da página (o português está no index.html), os nomes dos nutrientes, grupos e categorias, e o que muda nos números.
// Os nomes dos 597 alimentos em inglês e espanhol estão em engine/nomes-en.json e nomes-es.json, na ordem da TACO, e são baixados só quando usados.
export const LANGS = ['pt', 'en', 'es'];
let i = 0;
export const lang = () => LANGS[i], loc = () => ['pt-BR', 'en-US', 'es'][i], en = () => i === 1;
export const L = (...t) => t[i];

const nomes = {};
export async function carregar(l) { // antes de trocar(l): só troca de idioma quem já tem os nomes
  if (l === 'pt' || nomes[l]) return;
  const r = await fetch(new URL(`../engine/nomes-${l}.json`, import.meta.url)); if (!r.ok) throw new Error(r.status);
  nomes[l] = await r.json();
}
export const nome = (f) => (i ? nomes[LANGS[i]][f.n - 1] : f.nome);
const minuscula = (s) => s[0].toLowerCase() + s.slice(1); // no meio da frase: "Vitamina A (RAE)" fica "vitamina A (RAE)"
export { minuscula };

// ---------- números ----------
// Em inglês o ponto é o decimal e a vírgula separa os milhares ("2,850" é 2850); em português e espanhol, como sempre foi.
const MILHARES = /^[1-9]\d{0,2}(,\d{3})+$/;
export function ler(s) {
  let t = String(s).trim(); if (!t) return null;
  if (en()) t = MILHARES.test(t) || (t.includes('.') && t.indexOf(',') < t.indexOf('.')) ? t.replace(/,/g, '') : t.replace(',', '.');
  else if (t.includes(',')) t = t.replace(/\./g, '').replace(',', '.');
  const v = +t; return Number.isFinite(v) && v >= 0 ? v : NaN;
}
export const campo = (v) => (v == null ? '' : en() ? String(v) : String(v).replace('.', ',')); // valor dentro de um campo, sem separador de milhar

// ---------- nomes do cálculo ----------
const NUTR = { // [inglês, espanhol]
  total: ['Total intake', 'Consumo total'], kcal: ['Energy', 'Energía'], kj: ['Energy', 'Energía'], prot: ['Protein', 'Proteína'], pprot: ['Energy from protein', 'Proteína en la energía'], carb: ['Carbohydrate', 'Carbohidrato'], pcarb: ['Energy from carbohydrate', 'Carbohidrato en la energía'],
  lip: ['Fat', 'Lípidos'], plip: ['Energy from fat', 'Lípidos en la energía'], fibra: ['Dietary fiber', 'Fibra alimentaria'], col: ['Cholesterol', 'Colesterol'], alcool: ['Alcoholic beverages', 'Bebidas alcohólicas'], agua: ['Moisture', 'Humedad'], cinzas: ['Ash', 'Cenizas'],
  ca: ['Calcium', 'Calcio'], fe: ['Iron', 'Hierro'], mg: ['Magnesium', 'Magnesio'], p: ['Phosphorus', 'Fósforo'], k: ['Potassium', 'Potasio'], na: ['Sodium', 'Sodio'], zn: ['Zinc', 'Zinc'], cu: ['Copper', 'Cobre'], mn: ['Manganese', 'Manganeso'],
  rae: ['Vitamin A (RAE)', 'Vitamina A (RAE)'], retinol: ['Retinol', 'Retinol'], re: ['Vitamin A (RE)', 'Vitamina A (RE)'], c: ['Vitamin C', 'Vitamina C'], b1: ['Thiamin (B1)', 'Tiamina (B1)'], b2: ['Riboflavin (B2)', 'Riboflavina (B2)'], b3: ['Niacin (B3)', 'Niacina (B3)'], b6: ['Pyridoxine (B6)', 'Piridoxina (B6)'],
  sat: ['Saturated', 'Saturados'], mono: ['Monounsaturated', 'Monoinsaturados'], poli: ['Polyunsaturated', 'Poliinsaturados'], la: ['Linoleic, 18:2 n-6', 'Linoleico, 18:2 n-6'], ala: ['Linolenic, 18:3 n-3', 'Linolénico, 18:3 n-3'],
  trp: ['Tryptophan', 'Triptófano'], thr: ['Threonine', 'Treonina'], ile: ['Isoleucine', 'Isoleucina'], leu: ['Leucine', 'Leucina'], lys: ['Lysine', 'Lisina'], met: ['Methionine', 'Metionina'], cys: ['Cystine', 'Cistina'], phe: ['Phenylalanine', 'Fenilalanina'], tyr: ['Tyrosine', 'Tirosina'], val: ['Valine', 'Valina'],
  arg: ['Arginine', 'Arginina'], his: ['Histidine', 'Histidina'], ala_: ['Alanine', 'Alanina'], asp: ['Aspartic acid', 'Ácido aspártico'], glu: ['Glutamic acid', 'Ácido glutámico'], gly: ['Glycine', 'Glicina'], pro: ['Proline', 'Prolina'], ser: ['Serine', 'Serina'],
  fv: ['Fruits and vegetables', 'Frutas, verduras y hortalizas'], psat: ['Energy from saturated fat', 'Grasa saturada en la energía'], ultra: ['Energy from ultra-processed foods', 'Energía de ultraprocesados'],
  // grupos dos nutrientes
  g0: ['Energy and macronutrients', 'Energía y macronutrientes'], g1: ['Minerals', 'Minerales'], g2: ['Vitamins', 'Vitaminas'], g3: ['Fatty acids', 'Ácidos grasos'], g4: ['Amino acids', 'Aminoácidos'],
  // componentes do IQD-R
  frutas: ['Total fruit', 'Frutas totales'], inteiras: ['Whole fruit (no juice)', 'Frutas enteras (sin jugo)'], vegetais: ['Vegetables', 'Verduras y hortalizas'], escuros: ['Dark green, orange and beans', 'Verde oscuro, anaranjadas y frijoles'], cereais: ['Grains, roots and tubers', 'Cereales, raíces y tubérculos'],
  integrais: ['Whole grains', 'Cereales integrales'], leite: ['Milk and dairy', 'Leche y derivados'], carnes: ['Meat, eggs and beans', 'Carnes, huevos y frijoles'], oleos: ['Oils, nuts and fish fat', 'Aceites, frutos secos y grasa de pescado'],
  q_sat: ['Saturated fat', 'Grasa saturada'], q_sodio: ['Sodium', 'Sodio'], q_gordaa: ['Solid fat, alcohol and added sugar', 'Grasa sólida, alcohol y azúcar'],
  // fatias do prato
  p0: ['Grains, breads and pasta', 'Cereales, panes y pastas'], p1: ['Fruits and vegetables', 'Frutas y hortalizas'], p2: ['Meat, eggs and beans', 'Carnes, huevos y frijoles'], p3: ['Milk and dairy', 'Leche y derivados'], p4: ['Oils, sweets and others', 'Aceites, dulces y otros'],
};
export const rotulo = (chave, pt) => (i ? NUTR[chave]?.[i - 1] ?? pt : pt); // "14:0", "EPA, 20:5" são iguais nos três

const RDA = [
  ['Children, 1 to 3 years (13 kg)', 'Niños, 1 a 3 años (13 kg)'], ['Children, 4 to 6 years (20 kg)', 'Niños, 4 a 6 años (20 kg)'], ['Children, 7 to 10 years (28 kg)', 'Niños, 7 a 10 años (28 kg)'],
  ...[['Men', 'Hombres', 70, [[11, 14, 45], [15, 18, 66], [19, 24], [25, 50], [51, 75], [76]]], ['Women', 'Mujeres', 55, [[11, 14, 46], [15, 18], [19, 24], [25, 50], [51, 75], [76]]]].flatMap(([e, s, kg, l]) => l.map(([a, b, k = kg]) => (b ? [`${e}, ${a} to ${b} years (${k} kg)`, `${s}, ${a} a ${b} años (${k} kg)`] : [`${e}, ${a} years or older (${k} kg)`, `${s}, ${a} años o más (${k} kg)`]))),
  ['Pregnant women', 'Embarazadas'], ['Breastfeeding women', 'Mujeres en período de lactancia'],
];
export const categoria = (n, pt) => (i ? RDA[n][i - 1] : pt);

// ---------- textos fixos da página: data-t (conteúdo) e data-a (aria-label) ----------
const taco = 'https://nepa.unicamp.br/publicacoes/tabela-taco-excel/', a = (u, t) => `<a href="${u}">${t}</a>`;
export const PAG = {
  titulo: ['ClickDieta: least-cost or healthiest diet, with 597 Brazilian foods', 'ClickDieta: dieta de menor costo o más saludable, con 597 alimentos de Brasil'],
  descricao: ['Work out the cheapest diet, the healthiest one or the healthiest within a budget that meets the nutrient requirements (DRI) for age, sex, weight and activity, with the 597 foods of the Brazilian TACO table.', 'Formule la dieta más barata, la más saludable o la más saludable dentro de un presupuesto, según los requerimientos nutricionales (DRI) por edad, sexo, peso y actividad, con los 597 alimentos de la tabla brasileña TACO.'],
  pular: ['Skip to the result', 'Ir al resultado'], sub: ['Practical Program for Diet Formulation', 'Programa Práctico para Formulación de Dietas'], idioma: ['Language', 'Idioma'],
  usar: ['How to use', 'Cómo usar'], link: ['Copy link', 'Copiar enlace'], imprimir: ['Print', 'Imprimir'],
  objetivo: ['Goal of the diet', 'Objetivo de la dieta'], barata: ['Lowest cost', 'Menor costo'], saude: ['Healthiest', 'Más saludable'], teto: ['Healthiest within a budget', 'Más saludable hasta un valor'], ate: ['Up to R$', 'Hasta R$'], pordia: ['per day', 'por día'], a_teto: ['Maximum per day, in Brazilian reais', 'Valor máximo por día, en reales'],
  a_prato: ['Share of each food group in the weight of the diet', 'Participación de cada grupo de alimentos en el peso de la dieta'],
  alimentos: ['Foods', 'Alimentos'], adicionar: ['Add food', 'Agregar alimento'], mercado: ['Update prices', 'Actualizar precios'],
  n_ali: ['Enter the price per kg of the food as it appears in the list (cooked, raw, grilled) and the limits in grams per day. The cost is the amount in the diet times the price entered. The starting prices are only an example: replace them with your own, or use “Update prices”. Prices are in Brazilian reais (R$).', 'Indique el precio por kg del alimento como aparece en la lista (cocido, crudo, a la plancha) y los límites en gramos por día. El costo es la cantidad en la dieta por el precio indicado. Los precios iniciales son solo un ejemplo: cámbielos por los de su región o use “Actualizar precios”. Los precios están en reales brasileños (R$).'],
  c_ali: ['Food', 'Alimento'], c_preco: ['Price<small>R$/kg</small>', 'Precio<small>R$/kg</small>'], c_min: ['Minimum<small>g/day</small>', 'Mínimo<small>g/día</small>'], c_max: ['Maximum<small>g/day</small>', 'Máximo<small>g/día</small>'], c_dieta: ['In the diet<small>g/day</small>', 'En la dieta<small>g/día</small>'], c_custo: ['Cost<small>R$/day</small>', 'Costo<small>R$/día</small>'], c_tirar: ['Remove', 'Retirar'],
  exemplo: ['Open the example from the original workbook', 'Abrir el ejemplo de la planilla original'], inicial: ['Back to the starting list', 'Volver a la lista inicial'],
  nutrientes: ['Nutrients', 'Nutrientes'], restaurar: ['Restore the reference values', 'Restaurar los valores de referencia'], c_nut: ['Nutrient', 'Nutriente'], c_nmin: ['Min.', 'Mínimo'], c_nmax: ['Max.', 'Máximo'], c_na: ['In the diet', 'En la dieta'], c_rel: ['Relative to the minimum', 'En relación con el mínimo'],
  qualidade: ['Quality of the diet', 'Calidad de la dieta'], n_qua: ['Brazilian Healthy Eating Index Revised (IQD-R), from 0 to 100 points. It rates the diet in general and does not consider diseases.', 'Índice de Calidad de la Dieta Revisado de Brasil (IQD-R), de 0 a 100 puntos. Evalúa la dieta de modo general y no considera enfermedades.'],
  encarece: ['What makes the diet more expensive', 'Qué encarece la dieta'], n_enc: ['Savings per day if each limit is relaxed by 1%. Limits not shown here do not change the cost.', 'Ahorro por día si cada límite se afloja en un 1%. Los límites que no aparecen aquí no alteran el costo.'],
  ficha: ['Diet sheet', 'Ficha de la dieta'], pessoas: ['People', 'Personas'], dias: ['Days', 'Días'], f_g: ['g per person per day', 'g por persona por día'], f_kg: ['Total, kg', 'Total, kg'], f_rs: ['Cost, R$', 'Costo, R$'],
  antes: ['Before applying the diet', 'Antes de aplicar la dieta'], antesd: ['ClickDieta is a calculation tool for teaching and technical support. It does not replace an assessment by a dietitian, especially for pregnant women, children and people with diseases. It does not cover children under 1 year of age, whose diet depends on breast milk or formula.', 'ClickDieta es una herramienta de cálculo para enseñanza y apoyo técnico. No sustituye la evaluación de un nutricionista, en especial para embarazadas, niños y personas con enfermedades. No atiende a menores de 1 año, cuya alimentación depende de la leche materna o de fórmula.'],
  sobre: ['About the program', 'Sobre el programa'], sobred: ['ClickDieta, by Prof. Manoel Garcia Neto (Unesp, Araçatuba, Brazil), version 2.0 in Excel, of May 2014, developed from WUFFDA, by Gene Pesti (University of Georgia).', 'ClickDieta, del Prof. Manoel Garcia Neto (Unesp, Araçatuba, Brasil), versión 2.0 en Excel, de mayo de 2014, desarrollada a partir de WUFFDA, de Gene Pesti (University of Georgia).'],
  autor: [`By the same author: ${a('https://ppfr-racoes.github.io/?lang=en', 'PPFR, feed formulation')}; ${a('https://ppo-otimizacao.github.io/?lang=en', 'PPO, optimization')}; ${a('https://ppm-modelagem.github.io/?lang=en', 'PPM, modeling')}; ${a('https://ppfm-growth.github.io/?lang=en', 'PPFM, growth forces')}.`, `Del mismo autor: ${a('https://ppfr-racoes.github.io/?lang=es', 'PPFR, formulación de alimentos para animales')}; ${a('https://ppo-otimizacao.github.io/?lang=es', 'PPO, optimización')}; ${a('https://ppm-modelagem.github.io/?lang=es', 'PPM, modelado')}; ${a('https://ppfm-growth.github.io/?lang=es', 'PPFM, fuerzas del crecimiento')}.`],
  citar: ['How to cite', 'Cómo citar'], fontes: ['Sources', 'Fuentes'],
  f_taco: [`Foods: NEPA, Unicamp. ${a(taco, 'Tabela Brasileira de Composição de Alimentos, TACO')} (Brazilian Food Composition Table). 4th ed., revised and enlarged. Campinas, 2011. The names in English were translated for this site.`, `Alimentos: NEPA, Unicamp. ${a(taco, 'Tabela Brasileira de Composição de Alimentos, TACO')} (Tabla Brasileña de Composición de Alimentos). 4.ª ed. revisada y ampliada. Campinas, 2011. Los nombres en español fueron traducidos para este sitio.`],
  f_usda: [`Energy, protein, fat, carbohydrate and moisture of whole milk and UHT nonfat milk, which TACO does not report: U.S. Department of Agriculture, ${a('https://fdc.nal.usda.gov/', 'FoodData Central')}, SR Legacy, 2018.`, `Energía, proteína, lípidos, carbohidrato y humedad de la leche entera y de la leche descremada UHT, que la TACO no informa: U.S. Department of Agriculture, ${a('https://fdc.nal.usda.gov/', 'FoodData Central')}, SR Legacy, 2018.`],
  f_iqd: [`Diet quality: Previdelli AN et al. ${a('https://www.scielo.br/j/rsp/a/Kc8cb4x6fjvJQLCfqm6yWbn/?lang=en', 'A revised version of the Healthy Eating Index for the Brazilian population')}. Rev Saúde Pública, 2011. Servings: Brazilian Ministry of Health. ${a('https://bvsms.saude.gov.br/bvs/publicacoes/guia_alimentar_populacao_brasileira_2008.pdf', 'Guia Alimentar para a População Brasileira')}, 2006. Limits for fruits, vegetables and saturated fat: World Health Organization. ${a('https://www.who.int/news-room/fact-sheets/detail/healthy-diet', 'Healthy diet')}, 2026.`, `Calidad de la dieta: Previdelli AN et al. ${a('https://www.scielo.br/j/rsp/a/Kc8cb4x6fjvJQLCfqm6yWbn/?lang=pt', 'Índice de Qualidade da Dieta Revisado para população brasileira')}. Rev Saúde Pública, 2011. Porciones: Ministerio de Salud de Brasil. ${a('https://bvsms.saude.gov.br/bvs/publicacoes/guia_alimentar_populacao_brasileira_2008.pdf', 'Guia Alimentar para a População Brasileira')}, 2006. Límites de frutas, verduras y grasa saturada: Organización Mundial de la Salud. ${a('https://www.who.int/es/news-room/fact-sheets/detail/healthy-diet', 'Alimentación sana')}, 2026.`],
  f_acucar: [`TACO does not report added sugar or the degree of processing. Sugar was estimated from Brazilian labels in ${a('https://br.openfoodfacts.org/', 'Open Food Facts')} (${a('https://opendatacommons.org/licenses/odbl/1-0/', 'ODbL')} license, data from December 25, 2026) and, where there were none, from equivalent USDA foods (SR Legacy, 2018). Ultra-processed foods were identified by the type of food, with the criteria of the ${a('https://bvsms.saude.gov.br/bvs/publicacoes/guia_alimentar_populacao_brasileira_2ed.pdf', '2014 Brazilian Dietary Guidelines')}. The classification was made for this site.`, `La TACO no informa el azúcar añadido ni el grado de procesamiento. El azúcar se estimó con etiquetas brasileñas de ${a('https://br.openfoodfacts.org/', 'Open Food Facts')} (licencia ${a('https://opendatacommons.org/licenses/odbl/1-0/', 'ODbL')}, datos del 25 de diciembre de 2026) y, a falta de ellas, con alimentos equivalentes del USDA (SR Legacy, 2018). Los ultraprocesados se identificaron por el tipo de alimento, con los criterios de la ${a('https://bvsms.saude.gov.br/bvs/publicacoes/guia_alimentar_populacao_brasileira_2ed.pdf', 'Guía Alimentaria de Brasil de 2014')}. La clasificación fue hecha para este sitio.`],
  f_preco: null, // preenchido abaixo, com a mesma lista de fontes nos três idiomas
  f_mais: ['Nutrient requirements and photos', 'Requerimientos nutricionales y fotos'], f_dri: [`Values checked against the ${a('https://www.canada.ca/en/health-canada/services/food-nutrition/healthy-eating/dietary-reference-intakes/tables.html', 'Health Canada tables')}.`, `Valores verificados en las ${a('https://www.canada.ca/en/health-canada/services/food-nutrition/healthy-eating/dietary-reference-intakes/tables.html', 'tablas de Health Canada')}.`], f_rda: ['Requirements of the original workbook.', 'Requerimientos de la planilla original.'], f_fotos: ['Photos: Unsplash.', 'Fotos: Unsplash.'],
  por: ['Site by', 'Sitio por'], acess: ['Accessibility', 'Accesibilidad'],
  b_t: ['Add food', 'Agregar alimento'], b_fechar: ['Done', 'Listo'], b_nome: ['Name of the food', 'Nombre del alimento'], b_ord: ['Show by nutrient or group', 'Mostrar por nutriente o grupo'],
};
const PRECO = (t) => t[0] + `Brasil: ${a('https://www.dieese.org.br/cesta/', 'DIEESE')}; ${a('https://www.agricultura.pr.gov.br/deral/precos', 'Deral/SEAB-PR')}. ${t[1]}: ${a('https://www.bls.gov/cpi/factsheets/average-prices.htm', 'BLS')}. China: ${a('https://xmsyj.moa.gov.cn/jcyj/', t[2])}; FAO. ${t[3]}: ${a('https://www.mapa.gob.es/es/alimentacion/temas/consumo-tendencias/panel-de-consumo-alimentario/', 'MAPA')} (${t[4]}); ${a('https://www.insee.fr/fr/statistiques/series/103157792', 'INSEE')} (${t[5]}); FAO. ${t[6]}: ${a('https://fpma.fao.org/', 'FAO, Food Price Monitoring and Analysis')}. ` + t[7];
PAG.f_preco = [PRECO(['Market prices. ', 'United States', 'Ministry of Agriculture', 'Europe', 'Spain', 'France', 'Asia', `Peel and bones: ${a('https://fdc.nal.usda.gov/', 'USDA')}, SR 28.`]).replace('Brasil:', 'Brazil:'), PRECO(['Precios de mercado. ', 'Estados Unidos', 'Ministerio de Agricultura', 'Europa', 'España', 'Francia', 'Asia', `Cáscara y huesos: ${a('https://fdc.nal.usda.gov/', 'USDA')}, SR 28.`])];

const original = new Map(); // o português, como está no index.html
const todos = (s) => document.querySelectorAll(s);
export function trocar(l) {
  i = Math.max(0, LANGS.indexOf(l));
  document.documentElement.lang = ['pt-BR', 'en', 'es'][i];
  const por = (el, k, ver, por_) => { const id = k + (ver === 'html' ? '' : '@'); if (!original.has(id)) original.set(id, por_()); return i ? PAG[k][i - 1] : original.get(id); };
  todos('[data-t]').forEach((el) => { el.innerHTML = por(el, el.dataset.t, 'html', () => el.innerHTML); });
  todos('[data-a]').forEach((el) => { el.setAttribute('aria-label', por(el, el.dataset.a, 'a', () => el.getAttribute('aria-label'))); });
  if (!original.has('titulo')) original.set('titulo', document.title);
  document.title = i ? PAG.titulo[i - 1] : original.get('titulo');
  const d = document.querySelector('meta[name=description]'); if (!original.has('descricao')) original.set('descricao', d.content); d.content = i ? PAG.descricao[i - 1] : original.get('descricao');
  todos('[data-lang]').forEach((b) => b.setAttribute('aria-pressed', b.dataset.lang === LANGS[i]));
}
