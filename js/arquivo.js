// Abrir e salvar em Excel. O arquivo salvo tem as tabelas para ler e editar e a aba "ClickDieta", com o resto do que o site precisa para reabrir a dieta.
import { L as diz, ler, nome, en } from './idioma.js';
import { NUTR } from '../engine/dieta.js';
import { RDA89 } from '../engine/exigencias.js';
import { open, write } from './planilha.js';
const ABA = 'ClickDieta', limpo = (s) => String(s ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/\s+/g, ' ').trim(), r2 = (v, d = 2) => (v == null ? '' : +(+v).toFixed(d));

export function salvar({ st, F, ultimo: u, N, limites }, { refeicoes, compras, familia, curva }) {
  const L = limites(), x = (n) => { const i = u.usar.findIndex((q) => q.f.n === n); return i < 0 ? null : u.r.x[i]; }, sn = (v) => (v ? diz('sim', 'yes', 'sí') : diz('não', 'no', 'no'));
  const dieta = [[diz('Número na TACO', 'TACO number', 'Número en la TACO'), diz('Alimento', 'Food', 'Alimento'), diz('Preço, R$/kg', 'Price, R$/kg', 'Precio, R$/kg'), diz('Mínimo, g/dia', 'Minimum, g/day', 'Mínimo, g/día'), diz('Máximo, g/dia', 'Maximum, g/day', 'Máximo, g/día'), diz('No cálculo', 'In the calculation', 'En el cálculo'), diz('Na dieta, g/dia', 'In the diet, g/day', 'En la dieta, g/día'), diz('Custo, R$/dia', 'Cost, R$/day', 'Costo, R$/día')],
    ...st.itens.map((it) => { const g = x(it.n); return [it.n, nome(F.get(it.n)), it.preco, it.min, it.max, sn(!it.fora), r2(g), g == null ? '' : r2((g * it.preco) / 1000, 3)]; }), ['', diz('Total', 'Total', 'Total'), '', '', '', '', r2(u.r.T.total), r2(u.r.custo, 3)]];
  const nut = [[diz('Nutriente', 'Nutrient', 'Nutriente'), diz('Unidade', 'Unit', 'Unidad'), diz('Mínimo', 'Minimum', 'Mínimo'), diz('Máximo', 'Maximum', 'Máximo'), diz('Na dieta', 'In the diet', 'En la dieta'), diz('Código', 'Code', 'Código')], ...Object.entries(NUTR).filter(([, d]) => d[3] < 5).map(([c, [, un]]) => [N(c), un, L[c]?.[0], L[c]?.[1], r2(u.r.T[c], 3), c])];
  const json = JSON.stringify(st), partes = []; for (let i = 0; i < json.length; i += 30000) partes.push([json.slice(i, i + 30000)]);
  return write([{ name: diz('Dieta', 'Diet', 'Dieta'), rows: dieta, heads: [0, dieta.length - 1] }, { name: diz('Nutrientes', 'Nutrients', 'Nutrientes'), rows: nut }, ...[refeicoes, compras, familia, curva].filter((s) => s?.rows.length > 1),
    { name: ABA, rows: [[diz('Dados para o site reabrir esta dieta. Não altere esta aba: mude os valores nas abas Dieta e Nutrientes.', 'Data for the site to open this diet again. Do not change this sheet: change the values in the sheets Diet and Nutrients.', 'Datos para que el sitio vuelva a abrir esta dieta. No cambie esta hoja: cambie los valores en las hojas Dieta y Nutrientes.')], ...partes] }]);
}

const PRECO = /pre[cç]o|price|precio/i, CUSTO = /^(custo|cost|costo)( (por|per|\/) ?kg)?$/i; // “Custo”, sozinho, é o preço por kg na planilha original
const num = (v) => (typeof v === 'number' ? (v >= 0 ? v : null) : (() => { const q = ler(v ?? ''); return Number.isNaN(q) ? null : q; })());
// a planilha original diz a categoria da RDA de 1989 em uma célula: “Categoria: Homem Idade (anos) 25 - 50 ...”
function categoria(R, o) {
  const t = R.slice(0, 8).flat().map(limpo).find((v) => /^categoria/.test(v) && /\(anos\)/.test(v)), m = /^categoria:? (\p{L}{3})\p{L}* idade \(anos\) (\d+)?/u.exec(t ?? ''); if (!m) return;
  const cat = m[1] === 'gra' ? 15 : m[1] === 'nut' ? 16 : RDA89.findIndex((r) => limpo(r[0]).startsWith(m[1]) && r[0].includes(`, ${m[2]} `)); if (cat >= 0) Object.assign(o, { ref: '89', cat, ed: {}, modo: 'barata', risco: null });
}
// Devolve { o: estado para validar, sem: nomes que não estão na TACO } ou lança Error('nada') quando não há lista de alimentos no arquivo.
export async function abrir(file, { F, st, limites }) {
  const abas = await open(file, (s, ponto) => { const t = String(s).trim(); if (!/^-?[\d.,]+$/.test(t)) return NaN; return ponto && !en() ? +t : ler(t) ?? NaN; }), dados = abas.find((a) => a.name === ABA);
  const porNome = new Map([...F.values()].flatMap((f) => [[limpo(f.nome), f.n], [limpo(nome(f)), f.n]]));
  let o = { ...st, fix: {}, fam: [], eu: 0 }, meu = false;
  if (dados) { const l = await dados.rows(); try { o = JSON.parse(l.slice(1).map((r) => r[0]).join('')); meu = true; } catch { /* a aba foi alterada: lê só as tabelas */ } }
  const outras = abas.filter((a) => a !== dados).slice(0, 12), itens = [], sem = [], vistos = new Set(); let achou = false;
  for (const a of outras) { // a primeira aba com uma coluna de alimentos e uma de preços preenchida
    itens.length = sem.length = 0; vistos.clear();
    const R = await a.rows(), c = R.slice(0, 40).findIndex((r) => r.some((v) => /alimento|food|ingrediente|produto/i.test(v)) && r.some((v) => PRECO.test(v) || CUSTO.test(String(v).trim()))); if (c < 0) continue;
    const col = (re) => R[c].findIndex((v) => re.test(v)), C = { n: col(/taco|n[uú]mero|c[oó]digo|number|code/i), nome: col(/alimento|food|ingrediente|produto/i), preco: col(PRECO) < 0 ? R[c].findIndex((v) => CUSTO.test(String(v).trim())) : col(PRECO), min: col(/m[ií]n/i), max: col(/m[aá]x/i), usa: col(/no c[aá]lculo|in the calculation|en el c[aá]lculo/i) };
    for (const r of R.slice(c + 1)) {
      const id = typeof r[C.n] === 'number' && F.has(r[C.n]) ? r[C.n] : porNome.get(limpo(r[C.nome])), t = String(r[C.nome] ?? '').trim(); if (!id) { if (/\p{L}/u.test(t) && !/^total/i.test(t) && num(r[C.preco]) != null) sem.push(t); continue; }
      if (vistos.has(id)) continue; vistos.add(id); const antes = o.itens?.find((q) => q.n === id);
      itens.push({ n: id, preco: num(r[C.preco]), min: C.min < 0 ? antes?.min ?? 0 : num(r[C.min]), max: C.max < 0 ? antes?.max ?? null : num(r[C.max]), ...(C.usa >= 0 && /^n/i.test(r[C.usa] ?? '') && { fora: true }) });
    }
    if (itens.filter((q) => q.preco != null).length > itens.length / 2) { achou = true; if (!meu) categoria(R, o); break; }
  }
  if (!achou) itens.length = sem.length = 0; if (!achou && !meu) throw Error('nada'); if (achou) { for (const n in o.fix ?? {}) { const v = itens.find((q) => q.n === +n); if (!v || v.fora) delete o.fix[n]; } o.itens = itens; }
  if (meu) for (const a of outras) { // limites alterados na aba de nutrientes
    const R = await a.rows(); if (R[0]?.length < 6 || !R.slice(1).some((r) => Object.hasOwn(NUTR, r[5]))) continue;
    const L = limites(o); for (const r of R.slice(1)) { const c = r[5]; if (!Object.hasOwn(NUTR, c)) continue; const v = [num(r[2]), num(r[3])], q = L[c] ?? [null, null]; if (v[0] !== (q[0] ?? null) || v[1] !== (q[1] ?? null)) (o.ed ??= {})[c] = v; }
    if (o.fam?.length) o.fam[o.eu] = { ...o.fam[o.eu], ed: { ...o.ed } }; break;
  }
  return { o, sem, n: itens.length || o.itens.length };
}
