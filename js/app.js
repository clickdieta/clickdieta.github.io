import loadHighs from '../vendor/highs.mjs';
import { NUTR, GRUPOS, lerAlimentos, resolver, semDado } from '../engine/dieta.js';
import { montar as montarItens, parecidos, MAXIMO } from '../engine/problema.js';
import { dri, rda89, RDA89 } from '../engine/exigencias.js';
import { PLANILHA, INICIAL } from '../engine/exemplos.js';
import { nota, maisSaudavel, juntar, oms, GRUPO, MENOS } from '../engine/iqd.js';
import { ULTRA, partes } from '../engine/classes.js';
import { RISCO, FAIXA_P, lerDesvios, preparar, desvio, chance } from '../engine/zscore.js';
import { PRATO, setor, montar, girar } from './prato.js';
import { L as diz, LANGS, lang, loc, en, ler, campo, nome, rotulo, categoria, minuscula, trocar, carregar } from './idioma.js';

const $ = (s, e = document) => e.querySelector(s), $$ = (s, e = document) => [...e.querySelectorAll(s)];
const h = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const formatos = {}; // criar um formato de número é lento, e as tabelas têm centenas de números: cada um fica guardado
const fmt = (v, d = 0) => (formatos[loc() + d] ??= new Intl.NumberFormat(loc(), { minimumFractionDigits: d, maximumFractionDigits: d })).format(Math.abs(v) < 0.5 * 10 ** -d ? 0 : v);
const lista = (a) => new Intl.ListFormat(loc()).format(a);
const N = (c) => rotulo(c, NUTR[c][0]), Q = (c) => rotulo(GRUPO[c] ? c : 'q_' + c, (GRUPO[c] ?? MENOS[c])[0]), fatia = (i) => rotulo('p' + i, PRATO[i][0]); // nomes no idioma da página

const PADRAO = { sexo: 'm', idade: 35, peso: 70, altura: 178, atividade: 1, fase: '', semanas: 28, imc: 1, meses: 0 };
const FAIXAS = { idade: [1, 110], peso: [5, 250], altura: [50, 230], semanas: [1, 42] };
const FAMILIA = 12; // pessoas, no máximo
const doExemplo = (l) => l.map(([n, preco, min, max]) => ({ n, preco, min, max }));
let st, F, highs, ultimo; // st: {ref 'dri'|'89', cat, p, itens, ed (limites alterados), pessoas, dias, modo, teto (R$ por dia), risco {modo, p}, dp (desvios informados), fix (gramas fixados), fam (as pessoas da família), eu (qual delas está na tela), refe (a divisão nas refeições)}
const novo = () => ({ ref: 'dri', cat: 6, p: { ...PADRAO }, itens: doExemplo(INICIAL), ed: {}, pessoas: 1, dias: 7, modo: 'barata', teto: null, risco: { ...RISCO }, dp: {}, fix: {}, fam: [], eu: 0, refe: {} });

// ---------- guardar, ler e compartilhar ----------
function validar(o) { // dados do link ou do navegador: só passa o que é número, está na faixa e existe na tabela
  const s = novo(), n = (v, a, b, d) => (typeof v === 'number' && v >= a && v <= b ? v : d), lim = (v) => (typeof v === 'number' && v >= 0 && v < 1e7 ? v : null);
  if (!o || typeof o !== 'object') return s;
  const gente = (o, s) => { // os dados de uma pessoa: os da tela e os de cada um da família
    s.ref = o?.ref === '89' ? '89' : 'dri'; s.cat = n(Math.trunc(o?.cat), 0, RDA89.length - 1, 6); s.p = { ...PADRAO }; s.ed = {}; s.fix = {};
    const p = o?.p ?? {}; for (const k in FAIXAS) s.p[k] = n(p[k], ...FAIXAS[k], s.p[k]);
    s.p.sexo = p.sexo === 'f' ? 'f' : 'm'; s.p.fase = ['g', 'l'].includes(p.fase) ? p.fase : '';
    for (const [k, m] of [['atividade', 3], ['imc', 3], ['meses', 1]]) s.p[k] = n(Math.trunc(p[k]), 0, m, s.p[k]);
    for (const c in o?.ed ?? {}) if (Object.hasOwn(NUTR, c) && Array.isArray(o.ed[c])) s.ed[c] = [lim(o.ed[c][0]), lim(o.ed[c][1])];
    for (const k in o?.fix ?? {}) if (F.has(+k) && lim(o.fix[k]) != null) s.fix[+k] = o.fix[k];
    return s;
  };
  gente(o, s);
  const vistos = new Set();
  if (Array.isArray(o.itens)) s.itens = o.itens.filter((x) => x && F.has(x.n) && !vistos.has(x.n) && vistos.add(x.n)).map((x) => ({ n: x.n, preco: lim(x.preco), min: lim(x.min), max: lim(x.max), ...(x.fora === true && { fora: true }) }));
  if (Array.isArray(o.fam)) s.fam = o.fam.slice(0, FAMILIA).map((m) => ({ nome: String(m?.nome ?? '').slice(0, 40), ...gente(m, {}) }));
  s.eu = n(Math.trunc(o.eu), 0, Math.max(0, s.fam.length - 1), 0);
  for (const k in o.refe ?? {}) { const v = o.refe[k]; if (F.has(+k) && Array.isArray(v) && v.length === 4 && v.every((q) => typeof q === 'number' && q >= 0 && q <= 1) && Math.abs(v.reduce((a, b) => a + b, 0) - 1) < 1e-6) s.refe[+k] = v; }
  s.pessoas = n(Math.trunc(o.pessoas), 1, 100000, 1); s.dias = n(Math.trunc(o.dias), 1, 3650, 7);
  if (['saude', 'teto'].includes(o.modo)) s.modo = o.modo;
  s.teto = n(o.teto, .01, 1e5, null); if (s.modo === 'teto' && s.teto == null) s.modo = 'saude';
  if (['ing', 'feed'].includes(o.risco?.modo)) s.risco.modo = o.risco.modo; s.risco.p = n(o.risco?.p, ...FAIXA_P, RISCO.p);
  for (const k in o.dp ?? {}) if (F.has(+k)) for (const c in o.dp[k] ?? {}) if (Object.hasOwn(NUTR, c) && lim(o.dp[k][c]) != null) (s.dp[+k] ??= {})[c] = o.dp[k][c];
  return s;
}
// Desfazer e refazer: cada estado guardado vira um passo. O que muda em menos de meio segundo (quem digita) é um passo só.
const volta = [], ida = []; let salvo = null, tSalvo = 0;
function guardar() {
  if (st.fam.length) { const { ref, cat, p, ed, fix } = st; st.fam[st.eu] = { nome: st.fam[st.eu].nome, ref, cat, p: { ...p }, ed: { ...ed }, fix: { ...fix } }; } // a pessoa da tela é uma da família
  const s = JSON.stringify(st), t = Date.now();
  if (salvo != null && s !== salvo) { if (t - tSalvo > 500 || !volta.length) { volta.push(salvo); if (volta.length > 80) volta.shift(); } ida.length = 0; tSalvo = t; }
  salvo = s; $('#desfazer').disabled = !volta.length; $('#refazer').disabled = !ida.length;
  try { localStorage.setItem('clickdieta', s); } catch { /* sem armazenamento: segue sem guardar */ }
}
function andar(de, para) { if (!de.length) return; para.push(salvo); st = validar(JSON.parse(de.pop())); salvo = JSON.stringify(st); tSalvo = 0; $('#aviso').classList.remove('on'); tudo(); }
$('#desfazer').onclick = () => andar(volta, ida); $('#refazer').onclick = () => andar(ida, volta);
addEventListener('keydown', (e) => { // Ctrl+Z e Ctrl+Shift+Z; dentro de um campo, quem desfaz é o próprio campo
  if (!(e.ctrlKey || e.metaKey) || e.altKey || !/^[zy]$/i.test(e.key) || !F || e.target.closest?.('input, textarea, dialog')) return;
  e.preventDefault(); if (e.shiftKey || /y/i.test(e.key)) andar(ida, volta); else andar(volta, ida);
});
function abrir() {
  try { if (location.hash.startsWith('#d=')) { const s = validar(JSON.parse(decodeURIComponent(location.hash.slice(3)))); history.replaceState(null, '', location.pathname + location.search); return s; } } catch { avisar(diz('O link está incompleto. O site abriu com a dieta inicial.', 'The link is incomplete. The site opened with the starting diet.', 'El enlace está incompleto. El sitio se abrió con la dieta inicial.')); }
  try { return validar(JSON.parse(localStorage.getItem('clickdieta'))); } catch { return novo(); }
}
let tAviso;
function avisar(t, desfazer) { // desfazer: o que o botão "Desfazer" executa
  const a = $('#aviso'); a.textContent = t; a.classList.toggle('acao', !!desfazer);
  if (desfazer) { const b = document.createElement('button'); b.type = 'button'; b.textContent = diz('Desfazer', 'Undo', 'Deshacer'); b.onclick = () => { a.classList.remove('on'); desfazer(); }; a.append(b); }
  a.classList.add('on'); clearTimeout(tAviso); tAviso = setTimeout(() => a.classList.remove('on'), desfazer ? 10000 : 3500);
}

// ---------- pessoa ----------
const seg = (nome, ops, v) => `<div class="seg" role="group" aria-label="${nome[1]}">${ops.map(([k, t]) => `<button type="button" data-seg="${nome[0]}" data-v="${k}" aria-pressed="${String(k) === String(v)}">${t}</button>`).join('')}</div>`;
const sel = (k, t, ops, v) => `<label class="larga">${t}<select data-k="${k}">${ops.map((o, i) => `<option value="${i}"${i === v ? ' selected' : ''}>${h(o)}</option>`).join('')}</select></label>`;
const inp = (k, t, un) => `<label>${t}<span class="caixa"><input data-k="${k}" inputmode="decimal" autocomplete="off" value="${campo(st.p[k])}"><span>${un}</span></span></label>`;
function desenharPessoa() {
  const p = st.p, fem = p.sexo === 'f' && st.ref === 'dri';
  $('#pessoa').innerHTML = `<h2>${diz('Para quem', 'For whom', 'Para quién')}${st.fam.length ? `: ${h(chamar(st.eu))}` : ''}</h2>${seg(['ref', diz('Exigências', 'Requirements', 'Requerimientos')], [['dri', diz('DRI atuais', 'Current DRI', 'DRI actuales')], ['89', diz('RDA de 1989', '1989 RDA', 'RDA de 1989')]], st.ref)}` + (st.ref === '89'
    ? `<div class="campos">${sel('cat', diz('Categoria', 'Category', 'Categoría'), RDA89.map((r, i) => categoria(i, r[0])), st.cat)}</div><p class="nota">${diz('Exigências da planilha original. As DRI são as que valem hoje.', 'Requirements of the original workbook. The DRI are the ones in force today.', 'Requerimientos de la planilla original. Las DRI son las vigentes hoy.')}</p>`
    : `<div class="campos">${seg(['sexo', diz('Sexo', 'Sex', 'Sexo')], [['m', diz('Homem', 'Male', 'Hombre')], ['f', diz('Mulher', 'Female', 'Mujer')]], p.sexo)}${inp('idade', diz('Idade', 'Age', 'Edad'), diz('anos', 'years', 'años'))}${inp('peso', diz('Peso', 'Weight', 'Peso'), 'kg')}${inp('altura', diz('Altura', 'Height', 'Altura'), 'cm')}${sel('atividade', diz('Atividade física', 'Physical activity', 'Actividad física'), diz(['Inativo', 'Pouco ativo', 'Ativo', 'Muito ativo'], ['Inactive', 'Low active', 'Active', 'Very active'], ['Inactivo', 'Poco activo', 'Activo', 'Muy activo']), p.atividade)}` +
      (fem && p.idade >= 14 && p.idade <= 50 ? `<label class="larga">${diz('Gestação e amamentação', 'Pregnancy and breastfeeding', 'Embarazo y lactancia')}<select data-k="fase"><option value="">${diz('Não se aplica', 'Not applicable', 'No se aplica')}</option><option value="g"${p.fase === 'g' ? ' selected' : ''}>${diz('Gestante', 'Pregnant', 'Embarazada')}</option><option value="l"${p.fase === 'l' ? ' selected' : ''}>${diz('Amamentando', 'Breastfeeding', 'Amamantando')}</option></select></label>` +
        (p.fase === 'g' ? inp('semanas', diz('Gestação', 'Pregnancy', 'Embarazo'), diz('sem.', 'wk', 'sem.')) + sel('imc', diz('Peso antes de engravidar', 'Weight before pregnancy', 'Peso antes del embarazo'), diz(['Baixo', 'Adequado', 'Sobrepeso', 'Obesidade'], ['Underweight', 'Normal', 'Overweight', 'Obesity'], ['Bajo', 'Adecuado', 'Sobrepeso', 'Obesidad']), p.imc) : p.fase === 'l' ? sel('meses', diz('Idade do bebê', 'Age of the baby', 'Edad del bebé'), diz(['Até 6 meses', '7 a 12 meses'], ['Up to 6 months', '7 to 12 months'], ['Hasta 6 meses', '7 a 12 meses']), p.meses) : '') : '') + '</div><p class="erro" id="e-pessoa" role="alert"></p>');
}
const chamar = (i) => st.fam[i].nome.trim() || diz(`Pessoa ${i + 1}`, `Person ${i + 1}`, `Persona ${i + 1}`);
// m: a pessoa da tela (st) ou uma da família
const pessoa = (m = st) => ({ ...m.p, fase: m.p.sexo === 'f' && m.p.idade >= 14 && m.p.idade <= 50 ? m.p.fase : '' });
const referencia = (m = st) => (m.ref === '89' ? rda89(m.cat) : dri(pessoa(m)));
const limites = (m = st) => { const L = referencia(m); for (const c in m.ed) L[c] = m.ed[c]; return L; };
const quem = (a = st) => {
  if (a.ref === '89') { const c = categoria(a.cat, RDA89[a.cat][0]).replace(/ \(.*/, ''); return diz(`uma pessoa da categoria “${c}”`, `a person in the category “${c}”`, `una persona de la categoría “${c}”`); }
  const p = pessoa(a), i = campo(p.idade), n = `${i} ${p.idade === 1 ? diz('ano', '', 'año') : diz('anos', '', 'años')}`, m = p.sexo === 'm';
  if (en()) { const k = `${/^(8|11(\.|$)|18(\.|$))/.test(i) ? 'an' : 'a'} ${i}-year-old`; return p.fase === 'g' ? `${k} pregnant woman` : p.fase === 'l' ? `${k} breastfeeding woman` : p.idade < 19 ? `${k} ${m ? 'boy' : 'girl'}` : `${k} ${m ? 'man' : 'woman'}`; }
  if (lang() === 'es') return p.fase === 'g' ? `una embarazada de ${n}` : p.fase === 'l' ? `una mujer de ${n} que amamanta` : p.idade < 12 ? `${m ? 'un niño' : 'una niña'} de ${n}` : p.idade < 19 ? `${m ? 'un' : 'una'} adolescente de ${n}` : `${m ? 'un hombre' : 'una mujer'} de ${n}`;
  return p.fase === 'g' ? `uma gestante de ${n}` : p.fase === 'l' ? `uma mulher de ${n} que amamenta` : p.idade < 12 ? `${m ? 'um menino' : 'uma menina'} de ${n}` : p.idade < 19 ? `${m ? 'um' : 'uma'} adolescente de ${n}` : `${m ? 'um homem' : 'uma mulher'} de ${n}`;
};
$('#pessoa').addEventListener('submit', (e) => e.preventDefault());
$('#pessoa').addEventListener('click', (e) => {
  const b = e.target.closest('[data-seg]'); if (!b) return;
  if (b.dataset.seg === 'ref') st.ref = b.dataset.v; else st.p.sexo = b.dataset.v;
  desenharPessoa(); $(`[data-seg="${b.dataset.seg}"][data-v="${b.dataset.v}"]`).focus(); desenharNutrientes(); calcular();
});
$('#pessoa').addEventListener('input', (e) => {
  const k = e.target.dataset.k; if (!k) return;
  if (e.target.tagName === 'SELECT') {
    if (k === 'cat') st.cat = +e.target.value; else st.p[k] = k === 'fase' ? e.target.value : +e.target.value;
    if (k === 'fase') { desenharPessoa(); $('[data-k=fase]').focus(); }
  } else {
    const v = ler(e.target.value), [a, b] = FAIXAS[k], ruim = v == null || !(v >= a && v <= b);
    e.target.setAttribute('aria-invalid', ruim);
    $('#e-pessoa').textContent = ruim ? { idade: diz('Informe a idade, de 1 a 110 anos.', 'Enter the age, from 1 to 110 years.', 'Indique la edad, de 1 a 110 años.'), peso: diz('Informe o peso, de 5 a 250 kg.', 'Enter the weight, from 5 to 250 kg.', 'Indique el peso, de 5 a 250 kg.'), altura: diz('Informe a altura, de 50 a 230 cm.', 'Enter the height, from 50 to 230 cm.', 'Indique la altura, de 50 a 230 cm.'), semanas: diz('Informe a semana de gestação, de 1 a 42.', 'Enter the week of pregnancy, from 1 to 42.', 'Indique la semana de embarazo, de 1 a 42.') }[k] : '';
    if (ruim) return;
    st.p[k] = v;
  }
  desenharNutrientes(); calcular(e.target.tagName === 'SELECT' ? 0 : 90);
});
$('#pessoa').addEventListener('change', (e) => { if (e.target.dataset.k === 'idade' && st.p.sexo === 'f' && e.target.getAttribute('aria-invalid') !== 'true') desenharPessoa(); }); // mostra ou esconde a gestação

// ---------- alimentos ----------
const cel = (n, k, v, t) => `<td data-l="${t}"><input data-n="${n}" data-k="${k}" inputmode="decimal" autocomplete="off" aria-label="${t}, ${h(nome(F.get(n)))}" value="${campo(v)}"></td>`;
function desenharAlimentos() {
  const ordem = PRATO.map(() => []); st.itens.forEach((it) => ordem[setor(F.get(it.n))].push(it));
  $('#t-ali tbody').innerHTML = ordem.map((l, i) => (l.length ? `<tr class="grupo"><th scope="colgroup" colspan="4">${fatia(i)}</th><td class="n" data-g="${i}"></td><td colspan="2"></td></tr>` : '') + l.map((it) => {
    const f = F.get(it.n), sem = ['kcal', 'prot', 'lip'].filter((c) => f[c] == null);
    return `<tr data-r="${it.n}"><th scope="row">${h(nome(f))}<small data-info></small>${sem.length ? `<small class="alerta">${((l) => diz(`A TACO não informa ${l}: conta como zero.`, `TACO does not report ${l}: counted as zero.`, `La TACO no informa ${l}: cuenta como cero.`))(lista(sem.map((c) => minuscula(N(c)))))}</small>` : ''}${f.usda ? `<small>${diz('Energia, proteína, lipídeos e carboidrato: USDA.', 'Energy, protein, fat and carbohydrate: USDA.', 'Energía, proteína, lípidos y carbohidrato: USDA.')}</small>` : ''}</th>${cel(it.n, 'preco', it.preco, diz('Preço, R$/kg', 'Price, R$/kg', 'Precio, R$/kg'))}${cel(it.n, 'min', it.min, diz('Mínimo, g/dia', 'Minimum, g/day', 'Mínimo, g/día'))}${cel(it.n, 'max', it.max, diz('Máximo, g/dia', 'Maximum, g/day', 'Máximo, g/día'))}<td class="n q" data-l="${diz('Na dieta, g/dia', 'In the diet, g/day', 'En la dieta, g/día')}"></td><td class="n c" data-l="${diz('Custo, R$/dia', 'Cost, R$/day', 'Costo, R$/día')}"></td><td class="tira"><button type="button" data-mais="${it.n}" aria-haspopup="dialog" aria-label="${diz('Opções de', 'Options for', 'Opciones de')} ${h(nome(f))}"><svg viewBox="0 0 12 12" aria-hidden="true"><path class="pt" d="M6 2h0M6 6h0M6 10h0"/></svg></button><button type="button" data-tira="${it.n}" aria-label="${diz('Retirar', 'Remove', 'Retirar')} ${h(nome(f))}"><svg viewBox="0 0 12 12" aria-hidden="true"><path d="M2 2l8 8M10 2l-8 8"/></svg></button></td></tr>`;
  }).join('')).join('') || `<tr><td colspan="7" class="vazio">${diz('Nenhum alimento na lista. Use “Adicionar alimento” para começar.', 'No food in the list. Use “Add food” to start.', 'Ningún alimento en la lista. Use “Agregar alimento” para comenzar.')}</td></tr>`;
}
$('#t-ali').addEventListener('input', (e) => {
  const { n, k } = e.target.dataset; if (!k) return;
  const v = ler(e.target.value); st.itens.find((x) => x.n === +n)[k] = Number.isNaN(v) ? null : v;
  e.target.classList.toggle('ruim', Number.isNaN(v)); calcular(90);
});
$('#t-ali').addEventListener('click', (e) => {
  const b = e.target.closest('[data-tira]'); if (!b) return;
  const i = $$('[data-tira]').indexOf(b); st.itens = st.itens.filter((x) => x.n !== +b.dataset.tira); delete st.fix[b.dataset.tira];
  desenharAlimentos(); ($$('[data-tira]')[i] ?? $$('[data-tira]').at(-1) ?? $('#add')).focus(); calcular();
});
$('#ex-planilha').onclick = () => { st = { ...st, modo: 'barata', ref: '89', cat: 6, itens: doExemplo(PLANILHA), ed: {}, fix: {} }; tudo(); avisar(diz('Exemplo da planilha: homem de 25 a 50 anos, com os preços de 2014.', 'Workbook example: man, 25 to 50 years, with the prices of 2014.', 'Ejemplo de la planilla: hombre de 25 a 50 años, con los precios de 2014.')); };
$('#ex-inicial').onclick = () => { st = { ...st, ref: 'dri', itens: doExemplo(INICIAL), ed: {}, fix: {} }; tudo(); };

// ---------- ajustes rápidos: o menu de cada alimento ----------
const menu = $('#menu'); let doMenu;
$('#t-ali').addEventListener('click', (e) => {
  const s = e.target.closest('[data-solta]'), b = e.target.closest('[data-mais]');
  if (s) { ajustar(s.dataset.solta, +s.dataset.n); $(`[data-mais="${s.dataset.n}"]`)?.focus(); return; }
  if (!b || !F) return; const n = doMenu = +b.dataset.mais, it = st.itens.find((x) => x.n === n), i = ultimo?.usar.findIndex((u) => u.f.n === n) ?? -1, g = i < 0 ? null : Math.round((ultimo.r.x[i] ?? 0) * 10) / 10;
  const op = (k, t) => `<button type="button" data-op="${k}">${t}</button>`;
  menu.setAttribute('aria-label', b.getAttribute('aria-label'));
  menu.innerHTML = (st.fix[n] != null ? op('soltar', diz('Soltar a quantidade', 'Release the amount', 'Liberar la cantidad')) : g != null && !it.fora ? op('fixar', diz(`Fixar em ${fmt(g, g % 1 ? 1 : 0)} g por dia`, `Lock at ${fmt(g, g % 1 ? 1 : 0)} g per day`, `Fijar en ${fmt(g, g % 1 ? 1 : 0)} g por día`)) : '') +
    (it.fora ? op('incluir', diz('Incluir no cálculo', 'Include in the calculation', 'Incluir en el cálculo')) : op('fora', diz('Deixar fora do cálculo', 'Leave out of the calculation', 'Dejar fuera del cálculo'))) +
    op('trocar', diz('Trocar por um parecido', 'Replace with a similar food', 'Cambiar por uno parecido')) + op('curva', diz('Ver a curva de preço', 'See the price curve', 'Ver la curva de precio'));
  menu.showPopover(); const q = b.getBoundingClientRect(), m = menu.getBoundingClientRect(); // embaixo do botão ou, sem espaço, em cima
  menu.style.left = `${Math.max(8, Math.min(q.right - m.width, innerWidth - m.width - 8))}px`; menu.style.top = `${q.bottom + m.height + 12 > innerHeight ? Math.max(8, q.top - m.height - 4) : q.bottom + 4}px`; $('button', menu).focus();
});
menu.addEventListener('keydown', (e) => { const l = $$('button', menu), d = { ArrowDown: 1, ArrowUp: -1 }[e.key]; if (d) { e.preventDefault(); l[(l.indexOf(document.activeElement) + d + l.length) % l.length].focus(); } });
addEventListener('scroll', () => { if (menu.matches(':popover-open')) menu.hidePopover(); }, { passive: true });
menu.addEventListener('click', (e) => { const b = e.target.closest('[data-op]'); if (!b) return; menu.hidePopover(); ajustar(b.dataset.op, doMenu); if (!['trocar', 'curva'].includes(b.dataset.op)) $(`[data-mais="${doMenu}"]`)?.focus(); });
function ajustar(op, n) {
  const it = st.itens.find((x) => x.n === n); if (!it) return;
  if (op === 'fixar') { const i = ultimo.usar.findIndex((u) => u.f.n === n); st.fix[n] = Math.round(ultimo.r.x[i] * 10) / 10; }
  else if (op === 'soltar') delete st.fix[n];
  else if (op === 'fora') { it.fora = true; delete st.fix[n]; } else if (op === 'incluir') delete it.fora;
  else if (op === 'trocar') { abrirTroca(n); return; } else if (op === 'curva') { ferramentas?.curvaDe(n); return; }
  calcular();
}
$('#soltar').onclick = () => soltarTudo();
function soltarTudo() { st.fix = {}; calcular(); $('#arredondar').focus({ preventScroll: true }); }
const troca = $('#troca'); let doTroca;
function abrirTroca(n) {
  doTroca = n; const a = F.get(n), v = (f) => `${fmt(f.kcal)} kcal, ${fmt(f.prot ?? 0, 1)} g ${diz('de proteína', 'of protein', 'de proteína')}`, l = parecidos(F, n, (f) => st.itens.some((x) => x.n === f.n) || (modo() !== 'barata' && ULTRA.has(f.n)));
  $('#tr-n').textContent = diz(`Alimentos do mesmo grupo, do mais parecido ao menos parecido com “${nome(a)}” (${v(a)}). Valores por 100 g. O preço e os limites são mantidos: depois da troca, confira o preço.`, `Foods of the same group, from the most to the least similar to “${nome(a)}” (${v(a)}). Values per 100 g. The price and the limits are kept: after the change, check the price.`, `Alimentos del mismo grupo, del más parecido al menos parecido a “${nome(a)}” (${v(a)}). Valores por 100 g. El precio y los límites se mantienen: después del cambio, revise el precio.`);
  $('#tr-lista').innerHTML = l.map((f) => `<li><button type="button" data-n="${f.n}"><span>${h(nome(f))}</span><small>${v(f)}</small><b>${diz('Trocar', 'Replace', 'Cambiar')}</b></button></li>`).join('') || `<li class="nota">${diz('Não há outro alimento deste grupo na tabela.', 'There is no other food of this group in the table.', 'No hay otro alimento de este grupo en la tabla.')}</li>`;
  $('#tr-lista').scrollTop = 0; troca.showModal();
}
$('#tr-fechar').onclick = () => troca.close(); troca.addEventListener('click', (e) => { if (e.target === troca) troca.close(); });
$('#tr-lista').addEventListener('click', (e) => {
  const b = e.target.closest('[data-n]'); if (!b) return; const n = +b.dataset.n, de = nome(F.get(doTroca)); troca.close();
  st.itens = st.itens.map((x) => { if (x.n !== doTroca) return x; const { fora, ...y } = x; return { ...y, n }; }); delete st.fix[doTroca]; desenharAlimentos(); calcular();
  const i = $(`input[data-n="${n}"][data-k="preco"]`); i.scrollIntoView({ block: 'center' }); i.focus(); i.select(); avisar(diz(`“${de}” foi trocado. Confira o preço do novo alimento.`, `“${de}” was replaced. Check the price of the new food.`, `“${de}” fue cambiado. Revise el precio del nuevo alimento.`));
});
$('#arredondar').onclick = async (e) => {
  const b = e.currentTarget; if (!ultimo || !ferramentas || b.ariaBusy === 'true') return;
  if (!ultimo.r.ok || ultimo.r.caro) { avisar(diz('Para arredondar, a dieta precisa atender a todos os limites.', 'To round the amounts, the diet must meet all the limits.', 'Para redondear, la dieta debe cumplir todos los límites.')); return; }
  b.ariaBusy = 'true'; const s = JSON.stringify(st);
  try {
    const r = await ferramentas.arredondar(); if (JSON.stringify(st) !== s) return;
    if (!r) { avisar(diz('Não há porções práticas que atendam a todos os limites. Aumente o máximo de algum alimento e tente de novo.', 'No practical portions meet all the limits. Raise the maximum of a food and try again.', 'No hay porciones prácticas que cumplan todos los límites. Aumente el máximo de algún alimento e inténtelo de nuevo.')); return; }
    st.fix = Object.fromEntries(Object.entries(r.fix).map(([n, g]) => [+n, g])); calcular();
    const a = reais(r.antes.custo), d = reais(r.depois.custo); avisar(diz(`Quantidades arredondadas e fixadas. Custo por dia: de ${a} para ${d}.`, `Amounts rounded and locked. Cost per day: from ${a} to ${d}.`, `Cantidades redondeadas y fijadas. Costo por día: de ${a} a ${d}.`), () => $('#desfazer').click());
  } catch (err) { console.error(err); avisar(diz('Não foi possível arredondar. Tente novamente.', 'The amounts could not be rounded. Try again.', 'No fue posible redondear. Inténtelo de nuevo.')); } finally { b.ariaBusy = null; }
};

// ---------- nutrientes ----------
const abertos = [true, true, true, false, false];
const comDados = (c) => c !== 'agua' && c !== 'cinzas'; // na tabela só como informação
function desenharNutrientes() {
  const t = $('#t-nut'), L = limites(); $$('tbody', t).forEach((b) => b.remove());
  $('#n-nut').textContent = st.ref === '89' ? diz('Mínimos da RDA de 1989 (planilha original). Clique em um valor para alterar.', 'Minimums of the 1989 RDA (original workbook). Click a value to change it.', 'Mínimos de la RDA de 1989 (planilla original). Haga clic en un valor para cambiarlo.') : diz('Mínimos e máximos das DRI para esta pessoa. Clique em um valor para alterar.', 'DRI minimums and maximums for this person. Click a value to change it.', 'Mínimos y máximos de las DRI para esta persona. Haga clic en un valor para cambiarlo.');
  $('#n-nut').textContent += diz(' “Sem dado” conta os alimentos da dieta sem esse valor na TACO, que entram como zero.', ' “No data” counts the foods in the diet without that value in TACO, which enter as zero.', ' “Sin dato” cuenta los alimentos de la dieta sin ese valor en la TACO, que entran como cero.');
  $('#restaurar').hidden = !Object.keys(st.ed).length;
  GRUPOS.forEach((g, i) => {
    t.insertAdjacentHTML('beforeend', `<tbody><tr class="grupo"><th scope="colgroup" colspan="5"><button type="button" data-abre="${i}" aria-expanded="${abertos[i]}"><svg viewBox="0 0 12 12" aria-hidden="true"><path d="M4 2l4 4-4 4"/></svg>${rotulo('g' + i, g)}</button></th></tr></tbody><tbody data-corpo="${i}"${abertos[i] ? '' : ' hidden'}>` +
      Object.entries(NUTR).filter(([, d]) => d[3] === i).map(([c, [, un]]) => { const nm = N(c), [a, b] = L[c] ?? [null, null], q = (k, v, t2) => `<td data-l="${t2}"><input data-c="${c}" data-m="${k}" inputmode="decimal" autocomplete="off" aria-label="${t2}, ${nm}" value="${campo(v)}"${st.ed[c] ? ' class="ed"' : ''}></td>`;
        return `<tr data-c="${c}"><th scope="row">${nm}<small>${un}</small></th>${comDados(c) ? q(0, a, diz('Mínimo', 'Minimum', 'Mínimo')) + q(1, b, diz('Máximo', 'Maximum', 'Máximo')) : '<td></td><td></td>'}<td class="n v" data-l="${diz('Na dieta', 'In the diet', 'En la dieta')}"></td><td class="rel"></td></tr>`; }).join('') + '</tbody>');
  });
}
$('#t-nut').addEventListener('click', (e) => { const b = e.target.closest('[data-abre]'); if (!b) return; const i = +b.dataset.abre; abertos[i] = !abertos[i]; b.setAttribute('aria-expanded', abertos[i]); $(`[data-corpo="${i}"]`).hidden = !abertos[i]; });
$('#t-nut').addEventListener('input', (e) => {
  const { c, m } = e.target.dataset; if (!c) return;
  const v = ler(e.target.value); e.target.classList.toggle('ruim', Number.isNaN(v)); if (Number.isNaN(v)) return;
  st.ed[c] ??= [...(referencia()[c] ?? [null, null])]; st.ed[c][m] = v; $(`tr[data-c="${c}"]`).querySelectorAll('input').forEach((x) => x.classList.add('ed'));
  $('#restaurar').hidden = false; calcular(90);
});
$('#restaurar').onclick = () => { st.ed = {}; desenharNutrientes(); calcular(); $('#h-nut').scrollIntoView({ block: 'nearest' }); };

// ---------- cálculo ----------
let espera;
function calcular(e = 0) { guardar(); clearTimeout(espera); espera = setTimeout(rodar, e); } // e: quem está digitando espera um pouco; um clique, não
// O motor inteiro tem 4 MB. O highs-lite.wasm, que o index.html já começou a baixar, é o mesmo arquivo só com as funções que estas dietas
// usam, sem mudar nenhuma: a resposta é a mesma, até a última casa. Se uma conta precisar de outra função, ele para com erro, e rodar() a refaz com o inteiro.
async function ligar(inteiro) {
  if (!inteiro) try {
    const m = await WebAssembly.compileStreaming(window.motor);
    highs = await new Promise((ok, erro) => { loadHighs({ instantiateWasm: (i, pronto) => { WebAssembly.instantiate(m, i).then(pronto, erro); } }).then(ok, erro); });
    return;
  } catch (err) { console.warn(err); }
  highs = await loadHighs({ locateFile: () => new URL('../vendor/highs.wasm', import.meta.url).href });
}
const max = (it) => it.max ?? MAXIMO;
const IDADE89 = [2, 5, 8]; // as categorias de criança da RDA de 1989; as demais já estão na faixa da OMS para maiores de 10 anos
const idade = (m = st) => (m.ref === '89' ? IDADE89[m.cat] ?? 30 : m.p.idade);
const modo = () => (idade() < 2 ? 'barata' : st.modo); // o índice e os limites da OMS não valem antes dos 2 anos
let D, vez = 0; // D: os desvios padrão, baixados só quando usados
const desvios = async () => (D ??= lerDesvios(await import('../engine/desvios.js')));
const semResposta = () => responder(diz('Não foi possível concluir o cálculo', 'The calculation could not be completed', 'No fue posible concluir el cálculo'), diz('Recarregue a página para tentar de novo. Seus dados estão guardados neste navegador.', 'Reload the page to try again. Your data are kept in this browser.', 'Recargue la página para intentarlo de nuevo. Sus datos están guardados en este navegador.'));
async function rodar() {
  if (!highs) return;
  const eu = ++vez; mostrarRisco();
  if (st.risco.modo !== 'none' && !D) { try { await desvios(); } catch (err) { console.error(err); semResposta(); return; } if (eu !== vez) return; }
  const L = limites(), trocado = st.itens.filter((it) => (it.min ?? 0) > max(it)), trocadoN = Object.keys(L).filter((c) => L[c][0] != null && L[c][1] != null && L[c][0] > L[c][1]);
  $$('#t-ali tr[data-r]').forEach((r) => r.classList.toggle('trocado', trocado.some((x) => x.n === +r.dataset.r)));
  $$('#t-nut tr[data-c]').forEach((r) => r.classList.toggle('trocado', trocadoN.includes(r.dataset.c)));
  if (trocado.length || trocadoN.length) { const q = lista([...trocado.map((x) => nome(F.get(x.n))), ...trocadoN.map(N)]); responder(diz('Há um limite invertido', 'One limit is reversed', 'Hay un límite invertido'), diz(`O mínimo está maior que o máximo em: ${q}. Corrija para refazer o cálculo.`, `The minimum is higher than the maximum in: ${q}. Correct it to run the calculation again.`, `El mínimo es mayor que el máximo en: ${q}. Corríjalo para rehacer el cálculo.`)); return; }
  const usar = montarItens(F, st.itens, st.fix), usarS = montarItens(F, st.itens, st.fix, true), LS = juntar(L, idade()), m = modo(), comRisco = (i) => preparar(i, st.risco, D, st.dp);
  const contas = () => {
    const c = { barata: resolver(highs, usar, L, comRisco(usar)) };
    if (idade() >= 2 && usar.length) {
      c.saude = maisSaudavel(highs, usarS, LS, F, null, comRisco(usarS));
      if (m === 'teto' && st.teto == null && c.saude.ok) { st.teto = Math.max(Math.ceil(c.saude.piso * 10) / 10, Math.round(c.saude.piso + c.saude.custo) / 2); guardar(); } // valor de partida: no meio entre o mínimo e a mais saudável
      if (st.teto != null) c.teto = maisSaudavel(highs, usarS, LS, F, st.teto, comRisco(usarS));
    }
    return c;
  };
  let c;
  try { c = contas(); } catch { try { await ligar(true); c = contas(); } catch (err) { console.error(err); semResposta(); return; } }
  const saude = m !== 'barata' && !!c[m]; // sem alimentos não há o que comparar
  ultimo = { r: c[saude ? m : 'barata'], usar: saude ? usarS : usar, L: saude ? LS : L, saude, c, m: saude ? m : 'barata' }; mostrar(); comparar(); ferramentas?.atualizar();
}
const responder = (t, s, extra = '') => { $('#resposta').innerHTML = `<h1>${t}</h1><p class="sob">${h(s)}</p>${extra}`; };
const reais = (v) => `R$\u00a0${fmt(v, 2)}`;
function mostrar() {
  const { r, usar, L, saude } = ultimo, q100 = nota(usar, r.x, F), pos = new Map(usar.map((u, i) => [u.f.n, i])), semPreco = st.itens.filter((x) => x.preco == null && !x.fora).length, nFix = usar.filter((u) => st.fix[u.f.n] != null).length;
  const usados = r.x.filter((v) => v >= .5).length, T = r.T;
  // resposta
  const aviso = (semPreco ? `<p class="aten">${diz(semPreco === 1 ? '1 alimento está sem preço e ficou fora do cálculo.' : `${semPreco} alimentos estão sem preço e ficaram fora do cálculo.`, semPreco === 1 ? '1 food has no price and was left out of the calculation.' : `${semPreco} foods have no price and were left out of the calculation.`, semPreco === 1 ? '1 alimento está sin precio y quedó fuera del cálculo.' : `${semPreco} alimentos están sin precio y quedaron fuera del cálculo.`)}</p>` : '') + (nFix ? `<p class="aten">${diz(nFix === 1 ? '1 quantidade está fixada.' : `${nFix} quantidades estão fixadas.`, nFix === 1 ? '1 amount is locked.' : `${nFix} amounts are locked.`, nFix === 1 ? '1 cantidad está fijada.' : `${nFix} cantidades están fijadas.`)} <button type="button" class="link" data-soltar>${nFix === 1 ? diz('Soltar', 'Release', 'Liberar') : diz('Soltar todas', 'Release all', 'Liberar todas')}</button></p>` : '');
  const original = r.ok && st.risco.modo === 'none' && st.ref === '89' && st.cat === 6 && !Object.keys(st.ed).length && JSON.stringify(st.itens) === JSON.stringify(doExemplo(PLANILHA)) ? `<p class="aten">${diz('Na planilha em Excel, este exemplo custa R$ 7,92. A diferença vem do leite desnatado: lá, a energia e a proteína dele contam como zero.', 'In the Excel workbook, this example costs R$ 7.92. The difference comes from the nonfat milk: there, its energy and protein count as zero.', 'En la planilla de Excel, este ejemplo cuesta R$ 7,92. La diferencia viene de la leche descremada: allí, su energía y su proteína cuentan como cero.')}</p>` : '';
  const pc = fmtP(st.risco.p), margem = st.risco.modo === 'none' ? '' : `<p class="aten">${r.ok ? diz(`Com margem de segurança: ${pc}% de probabilidade ou mais de atender ao mínimo de cada nutriente com margem.`, `With a safety margin: a probability of ${pc}% or more of meeting the minimum of each nutrient with a margin.`, `Con margen de seguridad: ${pc}% de probabilidad o más de cumplir el mínimo de cada nutriente con margen.`) : diz(`A margem de segurança a ${pc}% de probabilidade aumenta o teor necessário. Uma probabilidade menor pode tornar a dieta possível.`, `The safety margin at a probability of ${pc}% raises the content needed. A lower probability may make the diet possible.`, `El margen de seguridad al ${pc}% de probabilidad aumenta el contenido necesario. Una probabilidad menor puede hacer posible la dieta.`)}</p>`;
  const g_ = fmt(T.total), kc = fmt(T.kcal), pr = fmt(T.prot), nt = pontos(q100.total), rs = reais(r.custo);
  if (!usar.length) responder(diz('Comece pelos alimentos', 'Start with the foods', 'Comience por los alimentos'), diz('Adicione alimentos à lista e informe o preço de cada um. A dieta é calculada na hora.', 'Add foods to the list and enter the price of each one. The diet is calculated right away.', 'Agregue alimentos a la lista e indique el precio de cada uno. La dieta se calcula al instante.'), aviso);
  else if (r.caro) { const te = reais(st.teto), mi = reais(minimo(r)); responder(diz(`${te} por dia não são suficientes`, `${te} per day is not enough`, `${te} por día no son suficientes`), diz(`Com estes alimentos e preços, a dieta que atende às exigências e aos limites da OMS custa no mínimo ${mi} por dia. Ela aparece abaixo, com nota ${nt} de 100.`, `With these foods and prices, the diet that meets the requirements and the WHO limits costs at least ${mi} per day. It is shown below, with a score of ${nt} out of 100.`, `Con estos alimentos y precios, la dieta que cumple los requerimientos y los límites de la OMS cuesta como mínimo ${mi} por día. Aparece abajo, con nota ${nt} de 100.`), `<button type="button" class="btn" data-teto="${minimo(r)}">${diz(`Usar ${mi} por dia`, `Use ${mi} per day`, `Usar ${mi} por día`)}</button>${margem}${aviso}`); }
  else if (r.ok && saude) { const te = st.modo === 'teto' && reais(st.teto); responder(diz(`A dieta mais saudável${te ? ` até ${te}` : ''} tem nota ${nt} de 100 e sai por ${rs} por dia`, `The healthiest diet${te ? ` within ${te}` : ''} scores ${nt} out of 100 and costs ${rs} per day`, `La dieta más saludable${te ? ` hasta ${te}` : ''} tiene nota ${nt} de 100 y cuesta ${rs} por día`), diz(`Com ${g_} g de ${usados} ${usados === 1 ? 'alimento' : 'alimentos'}, atende a todas as exigências de ${quem()} e aos limites da OMS: ${kc} kcal e ${pr} g de proteína.`, `With ${g_} g of ${usados} ${usados === 1 ? 'food' : 'foods'}, it meets all the requirements of ${quem()} and the WHO limits: ${kc} kcal and ${pr} g of protein.`, `Con ${g_} g de ${usados} ${usados === 1 ? 'alimento' : 'alimentos'}, cumple todos los requerimientos de ${quem()} y los límites de la OMS: ${kc} kcal y ${pr} g de proteína.`), margem + ultraUsados(usar, r) + menor(q100, usar) + aviso); }
  else if (r.ok) responder(diz(`A dieta de menor custo sai por ${rs} por dia`, `The least-cost diet comes to ${rs} per day`, `La dieta de menor costo cuesta ${rs} por día`), diz(`Com ${g_} g de ${usados} ${usados === 1 ? 'alimento' : 'alimentos'}, atende a todas as exigências de ${quem()}: ${kc} kcal e ${pr} g de proteína.`, `With ${g_} g of ${usados} ${usados === 1 ? 'food' : 'foods'}, it meets all the requirements of ${quem()}: ${kc} kcal and ${pr} g of protein.`, `Con ${g_} g de ${usados} ${usados === 1 ? 'alimento' : 'alimentos'}, cumple todos los requerimientos de ${quem()}: ${kc} kcal y ${pr} g de proteína.`), margem + original + aviso);
  else {
    const f = r.faltas.map(({ c, s, v, tem }) => { const [, un, d] = NUTR[c], dd = Math.max(d, Math.abs(v - tem) < 1 ? 2 : 0), x = `${fmt(tem, dd)} ${un}`, y = fmt(v, d); return { c, s, t: `${N(c)}: ${s > 0 ? diz(`chega a ${x}, e o mínimo é ${y}`, `reaches ${x}, and the minimum is ${y}`, `llega a ${x}, y el mínimo es ${y}`) : diz(`soma ${x}, e o máximo é ${y}`, `adds up to ${x}, and the maximum is ${y}`, `suma ${x}, y el máximo es ${y}`)}` }; });
    const rico = f.find((x) => x.s > 0 && !['total', 'pprot', 'pcarb', 'plip', 'alcool', 'fv'].includes(x.c)), rn = rico && minuscula(N(rico.c));
    responder(saude && ultimo.c.barata.ok ? diz('Estes alimentos não atendem aos limites da opção saudável', 'These foods do not meet the limits of the healthy option', 'Estos alimentos no cumplen los límites de la opción saludable') : diz('Estes alimentos não atendem a todos os limites', 'These foods do not meet all the limits', 'Estos alimentos no cumplen todos los límites'), diz(`Abaixo está a combinação mais próxima possível, por ${rs} por dia.`, `Below is the closest possible combination, for ${rs} per day.`, `Abajo está la combinación más cercana posible, por ${rs} por día.`), `<ul class="faltas">${f.slice(0, 5).map((x) => `<li>${h(x.t)}.</li>`).join('')}${f.length > 5 ? `<li>${diz(`E mais ${f.length - 5}, na tabela de nutrientes.`, `And ${f.length - 5} more, in the nutrient table.`, `Y ${f.length - 5} más, en la tabla de nutrientes.`)}</li>` : ''}</ul>${f.some((x) => x.c === 'fv') ? `<button type="button" class="btn" data-rico="q:vegetais">${diz('Ver verduras e legumes', 'See vegetables', 'Ver verduras y hortalizas')}</button> <button type="button" class="btn" data-rico="q:inteiras">${diz('Ver frutas', 'See fruits', 'Ver frutas')}</button>` : rico ? `<button type="button" class="btn" data-rico="${rico.c}">${diz(`Ver alimentos ricos em ${rn}`, `See foods rich in ${rn}`, `Ver alimentos ricos en ${rn}`)}</button>` : ''}${margem}${aviso}`);
  }
  $('#agora').textContent = !usar.length ? '' : r.ok ? (saude ? diz(`${rs} por dia, nota ${nt} de 100`, `${rs} per day, score ${nt} out of 100`, `${rs} por día, nota ${nt} de 100`) : diz(`${rs} por dia, exigências atendidas`, `${rs} per day, requirements met`, `${rs} por día, requerimientos cumplidos`)) : diz(`${rs} por dia, com limites não atendidos`, `${rs} per day, with limits not met`, `${rs} por día, con límites no cumplidos`);
  // prato
  const g = PRATO.map(() => 0); r.x.forEach((v, i) => { g[setor(usar[i].f)] += v; });
  const tot = g.reduce((a, b) => a + b, 0);
  girar(g.map((v) => (tot ? v / tot : .2)));
  $('#legenda').innerHTML = PRATO.map(([, foto], i) => `<li><img src="img/${foto}-mini.jpg" alt="" width="36" height="36"><span>${fatia(i)}</span><b>${tot ? fmt((100 * g[i]) / tot) : 0}%</b></li>`).join('');
  $$('#t-ali [data-g]').forEach((td) => { td.textContent = fmt(g[td.dataset.g]); });
  $('#soltar').hidden = !nFix;
  // alimentos
  $$('#t-ali tr[data-r]').forEach((tr) => {
    const n = +tr.dataset.r, i = pos.get(n), it = st.itens.find((x) => x.n === n), info = $('[data-info]', tr), x = r.x[i] ?? 0, zero = x < .05;
    tr.classList.toggle('fora', i == null || zero); tr.classList.toggle('desligado', !!it.fora); tr.classList.toggle('fixo', st.fix[n] != null && !it.fora);
    $('.q', tr).textContent = i == null ? '' : fmt(x, x > 0 && x < 10 ? 1 : 0); $('.c', tr).textContent = i == null ? '' : fmt((x * it.preco) / 1000, 2);
    const g = st.fix[n], bt = (k, t) => ` <button type="button" class="link" data-solta="${k}" data-n="${n}">${t}</button>`;
    if (it.fora) { info.innerHTML = diz('Fora do cálculo.', 'Left out of the calculation.', 'Fuera del cálculo.') + bt('incluir', diz('Incluir', 'Include', 'Incluir')); return; }
    if (g != null && i != null) { info.innerHTML = diz(`Fixado em ${fmt(g, g % 1 ? 1 : 0)} g.`, `Locked at ${fmt(g, g % 1 ? 1 : 0)} g.`, `Fijado en ${fmt(g, g % 1 ? 1 : 0)} g.`) + bt('soltar', diz('Soltar', 'Release', 'Liberar')); return; }
    info.textContent = i == null ? diz('Informe o preço para entrar no cálculo.', 'Enter the price to include it in the calculation.', 'Indique el precio para entrar en el cálculo.') : !r.ok ? '' : saude && zero && ULTRA.has(n) ? diz('Ultraprocessado: evitado nesta opção.', 'Ultra-processed: avoided in this option.', 'Ultraprocesado: evitado en esta opción.') : zero && r.entra?.[i] != null ? (r.entra[i] > .01 && r.entra[i] < it.preco ? diz(`Entra na dieta se custar até ${reais(r.entra[i])} por kg.`, `Enters the diet at up to ${reais(r.entra[i])} per kg.`, `Entra en la dieta si cuesta hasta ${reais(r.entra[i])} por kg.`) : r.entra[i] <= .01 ? diz('Não entra na dieta, mesmo sem custo.', 'Does not enter the diet, even at no cost.', 'No entra en la dieta, ni siquiera sin costo.') : '') : usar[i].max > 0 && x > usar[i].max - .01 && usar[i].max > (it.min ?? 0) ? diz('No máximo permitido.', 'At the maximum allowed.', 'En el máximo permitido.') : '';
  });
  // nutrientes
  const falta = new Map(r.faltas.map((q) => [q.c, q.s]));
  $$('#t-nut tr[data-c]').forEach((tr) => {
    const c = tr.dataset.c, [, , d] = NUTR[c], v = T[c] ?? 0, [a, b] = L[c] ?? [], s = falta.get(c), ind = usar.filter((u, i) => r.x[i] >= .5 && semDado(u.f, c)), sem = ind.reduce((q, u) => q + r.x[pos.get(u.f.n)], 0) > .05 * T.total ? ind : [];
    const mg = r.M?.[c]; // o teor com a margem: é ele que precisa atingir o mínimo
    $('.v', tr).innerHTML = fmt(v, d) + (mg == null ? '' : `<small>${fmt(mg, d)} ${diz('com a margem', 'with the margin', 'con el margen')}</small>`); tr.classList.toggle('falta', !!s);
    const pct = a ? (100 * (mg ?? v)) / a : null, noLim = b != null && v > b * (1 - 1e-6);
    $('.rel', tr).innerHTML = (pct == null ? '' : `<span class="barra" style="--p:${Math.min(1, pct / 250).toFixed(3)}" aria-hidden="true"></span><span>${fmt(pct)}%</span>`) + (s ? `<em>${s > 0 ? diz('abaixo do mínimo', 'below the minimum', 'por debajo del mínimo') : diz('acima do máximo', 'above the maximum', 'por encima del máximo')}</em>` : noLim && b > 0 ? `<i>${diz('no máximo', 'at the maximum', 'en el máximo')}</i>` : '') + (sem.length && (a != null || b != null) ? `<i title="${h(lista(sem.map((u) => nome(u.f))))}">${sem.length} ${diz('sem dado', 'no data', 'sin dato')}<span class="sr">: ${h(lista(sem.map((u) => nome(u.f))))}</span></i>` : '');
  });
  mostrarObjetivo(); mostrarQualidade(q100);
  // custo dos limites: só na opção de menor custo
  $('.custo').hidden = saude;
  const pesa = (r.pesa ?? []).filter((q) => q.v >= .005).slice(0, 6), topo = pesa[0]?.v;
  $('#pesa').innerHTML = pesa.length ? `<table class="tab"><tbody>${pesa.map((q) => `<tr><th scope="row">${N(q.c)}<small>${q.s > 0 ? diz('mínimo', 'minimum', 'mínimo') : diz('máximo', 'maximum', 'máximo')}</small></th><td class="rel"><span class="barra lisa" style="--p:${(q.v / topo).toFixed(3)}" aria-hidden="true"></span></td><td class="n">${reais(q.v)}</td></tr>`).join('')}</tbody></table>` : `<p class="nota">${r.ok ? diz('Nenhuma exigência pesa no custo: ele depende só dos mínimos de cada alimento.', 'No requirement affects the cost: it depends only on the minimum of each food.', 'Ningún requerimiento pesa en el costo: depende solo de los mínimos de cada alimento.') : diz('Disponível quando a dieta atende a todos os limites.', 'Available when the diet meets all the limits.', 'Disponible cuando la dieta cumple todos los límites.')}</p>`;
  mostrarFicha();
}
// ---------- forma de cálculo ----------
const fmtP = (p) => fmt(p, Number.isInteger(p) ? 0 : 1), FORMAS = ['none', 'ing', 'feed'], forma = (k) => $(`[data-t="r_${k}"]`).textContent;
function mostrarRisco() {
  const { modo: k, p } = st.risco; $$('#risco [name=risco]').forEach((i) => { i.checked = i.value === k; }); $('#prob').hidden = k === 'none';
  if (document.activeElement !== $('#p-num')) { $('#p-num').value = campo(p); $('#p-num').removeAttribute('aria-invalid'); $('#e-prob').textContent = ''; }
  $$('#prob [data-p]').forEach((b) => b.setAttribute('aria-pressed', +b.dataset.p === p));
}
$('#risco').addEventListener('change', (e) => { if (e.target.name !== 'risco') return; st.risco.modo = e.target.value; calcular(); });
$('#risco').addEventListener('click', (e) => { const b = e.target.closest('[data-p]'); if (b) { st.risco.p = +b.dataset.p; calcular(); } });
$('#p-num').addEventListener('input', (e) => {
  const v = ler(e.target.value), ruim = !(v >= FAIXA_P[0] && v <= FAIXA_P[1]);
  e.target.setAttribute('aria-invalid', ruim); $('#e-prob').textContent = ruim ? diz('Informe a probabilidade, de 50 a 99%.', 'Enter the probability, from 50 to 99%.', 'Indique la probabilidad, de 50 a 99%.') : ''; if (ruim) return;
  st.risco.p = v; calcular(90);
});
$('#p-num').addEventListener('blur', mostrarRisco);

// a comparação só é calculada quando o quadro aparece na tela
let naTela = false, esperaC;
new IntersectionObserver(([e]) => { naTela = e.isIntersecting; if (naTela) comparar(); }, { rootMargin: '300px' }).observe($('#margem'));
function comparar() { clearTimeout(esperaC); $('#compara').setAttribute('aria-busy', !ultimo?.formas); if (naTela && ultimo && !ultimo.formas) esperaC = setTimeout(fazerComparacao, 150); }
async function fazerComparacao() {
  const u = ultimo, { usar, L, m } = u; if (!usar.length) { $('#n-comp').textContent = diz('Disponível quando houver uma dieta calculada.', 'Available when there is a calculated diet.', 'Disponible cuando haya una dieta calculada.'); $('#compara').innerHTML = ''; $('#d-qtd').hidden = true; u.formas = {}; $('#compara').removeAttribute('aria-busy'); mostrarDesvios(); return; }
  try {
    await desvios(); if (u !== ultimo) return;
    const R = (k) => preparar(usar, { ...st.risco, modo: k }, D, st.dp), medir = R('feed'), conta = (k) => (k === st.risco.modo ? u.r : m === 'barata' ? resolver(highs, usar, L, R(k)) : maisSaudavel(highs, usar, L, F, m === 'teto' ? st.teto : null, R(k)));
    const f = {}; for (const k of FORMAS) { const r = conta(k), ok = r.ok && !r.caro; f[k] = { r, ok, nota: nota(usar, r.x, F).total, pior: ok ? chance(medir, usar, L, r.x) : null }; }
    u.formas = f; $('#compara').removeAttribute('aria-busy');
  } catch (err) { console.error(err); $('#compara').innerHTML = `<p class="nota">${diz('Não foi possível fazer a comparação. Recarregue a página para tentar de novo.', 'The comparison could not be made. Reload the page to try again.', 'No fue posible hacer la comparación. Recargue la página para intentarlo de nuevo.')}</p>`; return; }
  mostrarComparacao(); mostrarDesvios();
}
function mostrarComparacao() {
  const { formas: f, usar, m } = ultimo, base = f.none, pc = fmtP(st.risco.p);
  $('#n-comp').textContent = diz(`Mesmos alimentos, preços, exigências e objetivo. Probabilidade utilizada nas opções com Z-score: ${pc}%.`, `Same foods, prices, requirements and goal. Probability used in the Z-score options: ${pc}%.`, `Mismos alimentos, precios, requerimientos y objetivo. Probabilidad utilizada en las opciones con Z-score: ${pc}%.`);
  const t = { custo: diz('Custo, R$/dia', 'Cost, R$/day', 'Costo, R$/día'), dif: diz('Diferença', 'Difference', 'Diferencia'), nota: diz('Nota', 'Score', 'Nota'), pior: diz('Menor probabilidade', 'Lowest probability', 'Menor probabilidad') };
  const prob = (p) => (p > .9995 ? `> ${fmt(99.9, 1)}%` : p < .001 ? `< ${fmt(.1, 1)}%` : `${fmt(100 * p, p > .99 ? 1 : 0)}%`);
  $('#compara').innerHTML = `<table class="tab" id="t-comp"><thead><tr><th scope="col">${diz('Forma de cálculo', 'Calculation method', 'Forma de cálculo')}</th><th scope="col" class="n">${t.custo}</th><th scope="col" class="n">${t.dif}</th>${m === 'barata' ? '' : `<th scope="col" class="n">${t.nota}</th>`}<th scope="col">${t.pior}</th><th scope="col"><span class="sr">${diz('Escolha', 'Choice', 'Elección')}</span></th></tr></thead><tbody>${FORMAS.map((k) => { const { r, ok, nota: q, pior } = f[k], d = r.custo - base.r.custo;
    return `<tr data-f="${k}"${k === st.risco.modo ? ' class="atual"' : ''}><th scope="row">${forma(k)}</th>${ok ? `<td class="n" data-l="${t.custo}">${fmt(r.custo, 2)}</td><td class="n" data-l="${t.dif}">${k === 'none' || !base.ok ? '' : `${d > .004 ? '+' : ''}${fmt(d, 2)}<small>${d > .004 ? '+' : ''}${fmt((100 * d) / base.r.custo, 1)}%</small>`}</td>${m === 'barata' ? '' : `<td class="n" data-l="${t.nota}">${pontos(q)}</td>`}<td data-l="${t.pior}">${pior ? `${prob(pior.p)}<small>${N(pior.c)}</small>` : ''}</td>` : `<td class="nao" colspan="${m === 'barata' ? 3 : 4}">${r.caro ? diz('O valor por dia não é suficiente', 'The amount per day is not enough', 'El valor por día no es suficiente') : diz('Estes alimentos não atendem a todos os limites', 'These foods do not meet all the limits', 'Estos alimentos no cumplen todos los límites')}</td>`}<td class="esc">${k === st.risco.modo ? `<b>${diz('Em uso', 'In use', 'En uso')}</b>` : `<button type="button" class="btn vazado" data-forma="${k}" aria-label="${diz('Usar', 'Use', 'Usar')}: ${forma(k)}">${diz('Usar', 'Use', 'Usar')}</button>`}</td></tr>`; }).join('')}</tbody></table><p class="nota">${diz('Menor probabilidade: a chance de a dieta atender ao mínimo do nutriente mais próximo do limite, entre os que têm margem. Considera que os alimentos variam de forma independente e segundo a distribuição normal, e vale para cada nutriente separadamente.', 'Lowest probability: the chance that the diet meets the minimum of the nutrient closest to its limit, among those with a margin. It assumes that the foods vary independently and follow the normal distribution, and it applies to each nutrient separately.', 'Menor probabilidad: la posibilidad de que la dieta cumpla el mínimo del nutriente más próximo al límite, entre los que tienen margen. Considera que los alimentos varían de forma independiente y según la distribución normal, y vale para cada nutriente por separado.')}</p>`;
  const l = usar.map((u, i) => [u, FORMAS.map((k) => (f[k].ok ? f[k].r.x[i] : null))]).filter(([, x]) => x.some((v) => v >= .05)).sort((a, b) => Math.max(...b[1]) - Math.max(...a[1]));
  $('#d-qtd').hidden = !l.length;
  $('#qtd').innerHTML = `<table class="tab"><caption>${diz('Gramas por dia', 'Grams per day', 'Gramos por día')}</caption><thead><tr><th scope="col">${diz('Alimento', 'Food', 'Alimento')}</th>${FORMAS.map((k) => `<th scope="col" class="n">${forma(k)}</th>`).join('')}</tr></thead><tbody>${l.map(([u, x]) => `<tr><th scope="row">${h(nome(u.f))}</th>${x.map((v) => `<td class="n">${v == null ? '' : fmt(v, v > 0 && v < 10 ? 1 : 0)}</td>`).join('')}</tr>`).join('')}</tbody></table>`;
}
$('#compara').addEventListener('click', (e) => { const b = e.target.closest('[data-forma]'); if (b) { st.risco.modo = b.dataset.forma; $('#margem').tabIndex = -1; $('#margem').focus({ preventScroll: true }); calcular(); } });

// os desvios padrão de um alimento da lista: os da tabela ou os informados
function mostrarDesvios() {
  if (!D || !$('#d-dp').open || $('#dp').contains(document.activeElement)) return; // não troca a tabela enquanto a pessoa digita nela
  const s = $('#dp-ali'), n = st.itens.some((x) => x.n === +s.value) ? +s.value : st.itens[0]?.n; s.innerHTML = st.itens.map((x) => `<option value="${x.n}"${x.n === n ? ' selected' : ''}>${h(nome(F.get(x.n)))}</option>`).join('');
  const f = F.get(n), L = limites(); if (!f) { $('#dp').innerHTML = ''; return; }
  const cs = D.nuts.filter((c) => L[c]?.[0] > 0), O = { '': 'USDA', b: diz('Brasil', 'Brazil', 'Brasil'), g: diz('Mediana do grupo', 'Group median', 'Mediana del grupo') }, dps = diz('Desvio padrão', 'Standard deviation', 'Desviación estándar');
  $('#dp').innerHTML = `<table class="tab" id="t-dp"><thead><tr><th scope="col">${diz('Nutriente', 'Nutrient', 'Nutriente')}</th><th scope="col" class="n">${diz('Média', 'Mean', 'Media')}</th><th scope="col">${dps}</th><th scope="col">${diz('Fonte', 'Source', 'Fuente')}</th></tr></thead><tbody>${cs.map((c) => { const [, un, d] = NUTR[c], seu = st.dp[n]?.[c], s_ = desvio(D, st.dp, f, c);
    return `<tr data-c="${c}"><th scope="row">${N(c)}<small>${un}</small></th><td class="n">${f[c] == null ? diz('sem dado', 'no data', 'sin dato') : fmt(f[c], f[c] ? d + (f[c] < 1 ? 1 : 0) : 0)}</td><td>${f[c] > 0 ? `<input inputmode="decimal" autocomplete="off" aria-label="${dps}, ${N(c)}" value="${campo(+s_.toPrecision(3))}"${seu == null ? '' : ' class="ed"'}>` : ''}</td><td>${f[c] > 0 ? fonteDp(n, c, O, s_ / f[c]) : ''}</td></tr>`; }).join('')}</tbody></table>`;
}
const fonteDp = (n, c, O, cv) => `${st.dp[n]?.[c] != null ? diz('Informado', 'Entered', 'Informado') : O[D.get(n)?.[c]?.[1] ?? 'g']}<small>CV ${fmt(100 * cv, 0)}%</small>`;
$('#d-dp').addEventListener('toggle', () => { if ($('#d-dp').open) desvios().then(mostrarDesvios, (err) => console.error(err)); });
$('#dp-ali').addEventListener('change', mostrarDesvios);
$('#dp').addEventListener('input', (e) => {
  const c = e.target.closest('[data-c]').dataset.c, n = +$('#dp-ali').value, v = ler(e.target.value), alto = v > F.get(n)[c], ruim = alto || Number.isNaN(v) || v < 0;
  e.target.classList.toggle('ruim', ruim); e.target.setAttribute('aria-invalid', ruim); $('#e-dp').textContent = alto ? diz('O desvio padrão precisa ser menor que a média.', 'The standard deviation must be smaller than the mean.', 'La desviación estándar debe ser menor que la media.') : ''; if (ruim) return;
  if (v == null) { delete st.dp[n]?.[c]; if (st.dp[n] && !Object.keys(st.dp[n]).length) delete st.dp[n]; } else (st.dp[n] ??= {})[c] = v;
  calcular(300);
});
$('#dp').addEventListener('focusout', (e) => { if (!$('#dp').contains(e.relatedTarget)) setTimeout(() => { $('#e-dp').textContent = ''; mostrarDesvios(); }); });

// ---------- objetivo e qualidade ----------
const minimo = (r) => Math.ceil(r.piso * 100 - 1e-6) / 100; // em centavos, para cima: o valor mostrado sempre basta
const pontos = (v) => fmt(Math.floor(v + .02)); // arredonda para baixo: 100 só quando todos os componentes estão completos
const ultraUsados = (usar, r) => { const l = usar.filter((u, i) => ULTRA.has(u.f.n) && r.x[i] >= .5 && u.min < r.x[i] - .5).map((u) => `${fmt(r.x[usar.indexOf(u)])} g ${diz('de', 'of', 'de')} “${h(nome(u.f))}”`); return l.length ? `<p class="aten">${diz('Sem ultraprocessados, estes alimentos não atendem a todas as exigências. A dieta usa a menor quantidade que mantém a nota alta', 'Without ultra-processed foods, these foods do not meet all the requirements. The diet uses the smallest amount that keeps the score high', 'Sin ultraprocesados, estos alimentos no cumplen todos los requerimientos. La dieta usa la menor cantidad que mantiene alta la nota')}: ${lista(l)}.</p>` : ''; };
// a dieta de menor custo não segue os limites da OMS nem evita ultraprocessados: às vezes a nota dela é maior
function menor(q, usar) {
  const b = ultimo.c.barata; if (!b.ok || nota(usar, b.x, F).total < q.total + .5) return '';
  const o = oms(idade()), m = [b.T.ultra > .01 * b.T.kcal && ((x) => diz(`tem ${x}% da energia de ultraprocessados`, `gets ${x}% of its energy from ultra-processed foods`, `tiene ${x}% de la energía de ultraprocesados`))(fmt((100 * b.T.ultra) / b.T.kcal)), b.T.fv < o.fv[0] - .5 && ((x) => diz(`tem só ${x} g de frutas, verduras e legumes`, `has only ${x} g of fruits and vegetables`, `tiene solo ${x} g de frutas, verduras y hortalizas`))(fmt(b.T.fv)), b.T.psat > 10.05 && diz('passa de 10% da energia em gordura saturada', 'exceeds 10% of energy from saturated fat', 'pasa del 10% de la energía en grasa saturada')].filter(Boolean);
  return `<p class="aten">${diz('A dieta de menor custo tem nota maior', 'The least-cost diet has a higher score', 'La dieta de menor costo tiene una nota mayor')}${m.length ? `${diz(', mas', ', but', ', pero')} ${lista(m)}` : ''}.</p>`;
}
function mostrarObjetivo() {
  const { c, usar } = ultimo, novinho = idade() < 2, m = modo();
  $$('#objetivo [name=modo]').forEach((i) => { i.checked = i.value === m; i.disabled = novinho && i.value !== 'barata'; });
  $('#teto').disabled = novinho; if (document.activeElement !== $('#teto')) { $('#teto').value = st.teto == null ? '' : fmt(st.teto, 2); $('#teto').removeAttribute('aria-invalid'); $('#e-teto').textContent = ''; }
  $$('#objetivo [data-modo]').forEach((s) => {
    const k = s.dataset.modo, r = c[k];
    s.textContent = novinho && k !== 'barata' ? diz('A partir de 2 anos de idade', 'From 2 years of age', 'A partir de los 2 años de edad') : !usar.length ? '' : !r ? diz('Informe o valor', 'Enter the amount', 'Indique el valor') : !r.ok ? diz('Limites não atendidos', 'Limits not met', 'Límites no cumplidos') : r.caro ? `${diz('O mínimo é', 'The minimum is', 'El mínimo es')} ${reais(minimo(r))}` : `${reais(r.custo)} ${diz('por dia, nota', 'per day, score', 'por día, nota')} ${pontos(nota(ultimo.usar, r.x, F).total)}`;
  });
}
function mostrarQualidade(q) {
  const { r, L, usar } = ultimo; if (!usar.length || !(r.T.kcal > 0)) { $('#iqd').innerHTML = `<p class="nota">${diz('Disponível quando houver uma dieta calculada.', 'Available when there is a calculated diet.', 'Disponible cuando haya una dieta calculada.')}</p>`; return; }
  const linha = (nm, det, { p, max: m }) => `<tr><th scope="row">${nm}${det ? `<small>${det}</small>` : ''}</th><td class="rel"><span class="barra lisa" style="--p:${(p / m).toFixed(3)}" aria-hidden="true"></span></td><td class="n">${fmt(Math.floor(p * 10 + .05) / 10, p > m - .005 ? 0 : 1)} ${diz('de', 'of', 'de')} ${m}</td></tr>`;
  const v = { sat: 1, sodio: 2, gordaa: 1 }, o = oms(idade()), T = r.T, ok = (b) => (b ? `<b class="sim">${diz('Atendido.', 'Met.', 'Cumplido.')}</b>` : `<b class="nao">${diz('Não atendido.', 'Not met.', 'No cumplido.')}</b>`);
  const falta = Object.entries(q.itens).map(([c, i]) => [Q(c), i.max - i.p, c]).sort((a, b) => b[1] - a[1])[0];
  $('#iqd').innerHTML = `<p class="total"><strong>${pontos(q.total)}</strong> ${diz('de', 'out of', 'de')} 100${falta[1] >= .5 ? `<span>${diz('Onde faltam mais pontos', 'Where most points are missing', 'Donde faltan más puntos')}: ${minuscula(falta[0])}.${GRUPO[falta[2]] ? ` <button type="button" class="link" data-rico="q:${falta[2]}">${diz('Ver alimentos deste grupo', 'See foods in this group', 'Ver alimentos de este grupo')}</button>` : ''}</span>` : ''}</p><table class="tab"><thead><tr><th scope="col">${diz('Componente', 'Component', 'Componente')}</th><th scope="col"><span class="sr">${diz('Proporção', 'Proportion', 'Proporción')}</span></th><th scope="col" class="n">${diz('Pontos', 'Points', 'Puntos')}</th></tr></thead><tbody>` +
    Object.keys(GRUPO).map((c) => linha(Q(c), '', q.itens[c])).join('') + Object.entries(MENOS).map(([c, [, , un]]) => linha(Q(c), `${fmt(q.itens[c].v, v[c])}${un[0] === '%' ? diz(un, '% of energy', '% de la energía') : diz(` ${un}`, ' g per 1,000 kcal', ' g por 1000 kcal')}; ${diz('quanto menos, melhor', 'the less, the better', 'cuanto menos, mejor')}`, q.itens[c])).join('') + '</tbody></table>' +
    (idade() >= 2 ? `<ul class="oms">${((fv, sat, ul) => diz(
      `<li>Frutas, verduras e legumes: ${fv} g. A OMS recomenda ao menos ${o.fv[0]} g. ${ok(T.fv >= o.fv[0] - .5)}</li><li>Gordura saturada: ${sat}% da energia. A OMS recomenda até 10%. ${ok(T.psat <= 10.05)}</li><li>Ultraprocessados: ${ul}% da energia. O Guia Alimentar recomenda evitar.</li>`,
      `<li>Fruits and vegetables: ${fv} g. WHO recommends at least ${o.fv[0]} g. ${ok(T.fv >= o.fv[0] - .5)}</li><li>Saturated fat: ${sat}% of energy. WHO recommends up to 10%. ${ok(T.psat <= 10.05)}</li><li>Ultra-processed foods: ${ul}% of energy. The Brazilian Dietary Guidelines recommend avoiding them.</li>`,
      `<li>Frutas, verduras y hortalizas: ${fv} g. La OMS recomienda al menos ${o.fv[0]} g. ${ok(T.fv >= o.fv[0] - .5)}</li><li>Grasa saturada: ${sat}% de la energía. La OMS recomienda hasta el 10%. ${ok(T.psat <= 10.05)}</li><li>Ultraprocesados: ${ul}% de la energía. La Guía Alimentaria de Brasil recomienda evitarlos.</li>`))(fmt(T.fv), fmt(T.psat, 1), fmt((100 * T.ultra) / T.kcal, T.ultra > .01 ? 1 : 0))}</ul>` : '');
}
$('#objetivo').addEventListener('change', (e) => { if (e.target.name !== 'modo') return; st.modo = e.target.value; calcular(); });
$('#teto').addEventListener('input', (e) => {
  const v = ler(e.target.value), ruim = !(v >= .01 && v <= 1e5); // vazio ou inválido: mantém o último valor
  e.target.setAttribute('aria-invalid', ruim); $('#e-teto').textContent = ruim ? diz('Informe o valor máximo por dia, em reais.', 'Enter the maximum per day, in Brazilian reais.', 'Indique el valor máximo por día, en reales.') : ''; if (ruim) return;
  st.teto = v; st.modo = 'teto'; calcular(90);
});
$('#teto').addEventListener('blur', () => { if (ultimo) mostrarObjetivo(); });
$('#resposta').addEventListener('click', (e) => { if (e.target.closest('[data-soltar]')) { soltarTudo(); return; } const b = e.target.closest('[data-teto]'); if (b) { st.teto = +b.dataset.teto; calcular(); $('#resposta').focus(); } });
function mostrarFicha() {
  const { r, usar } = ultimo, m = st.pessoas * st.dias, l = usar.map((u, i) => ({ u, x: r.x[i] ?? 0 })).filter((q) => q.x >= .05).sort((a, b) => b.x - a.x);
  $('#t-fic caption').textContent = ((p, d) => diz(`Totais para ${p} ${st.pessoas === 1 ? 'pessoa' : 'pessoas'} e ${d} ${st.dias === 1 ? 'dia' : 'dias'}.`, `Totals for ${p} ${st.pessoas === 1 ? 'person' : 'people'} and ${d} ${st.dias === 1 ? 'day' : 'days'}.`, `Totales para ${p} ${st.pessoas === 1 ? 'persona' : 'personas'} y ${d} ${st.dias === 1 ? 'día' : 'días'}.`))(fmt(st.pessoas), fmt(st.dias));
  $('#t-fic tbody').innerHTML = l.map(({ u, x }) => `<tr><th scope="row">${h(nome(u.f))}</th><td class="n">${fmt(x, x < 10 ? 1 : 0)}</td><td class="n">${fmt((x * m) / 1000, 2)}</td><td class="n">${fmt((x * m * u.preco) / 1000, 2)}</td></tr>`).join('');
  $('#t-fic tfoot').innerHTML = l.length ? `<tr><th scope="row">Total${r.ok ? '' : diz(' (não atende a todos os limites)', ' (does not meet all the limits)', ' (no cumple todos los límites)')}</th><td class="n">${fmt(r.T.total)}</td><td class="n">${fmt((r.T.total * m) / 1000, 2)}</td><td class="n">${fmt(r.custo * m, 2)}</td></tr>` : '';
}
for (const k of ['pessoas', 'dias']) $('#' + k).addEventListener('input', (e) => { const v = ler(e.target.value), ok = Number.isInteger(v) && v >= 1 && v <= (k === 'dias' ? 3650 : 1e5); e.target.setAttribute('aria-invalid', !ok); if (ok) { st[k] = v; guardar(); if (ultimo) { mostrarFicha(); ferramentas?.atualizar(); } } });

// ---------- busca de alimentos ----------
const dlg = $('#busca'), limpo = (s) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
function abrirBusca(c = '') { $('#b-ord').value = c; $('#b-q').value = ''; listar(); dlg.showModal(); if (!c) $('#b-q').focus(); }
function listar() {
  const q = limpo($('#b-q').value).split(/[\s,]+/).filter(Boolean), c = $('#b-ord').value;
  let l = [...F.values()].filter((f) => { const s = limpo(lang() === 'pt' ? f.nome : `${nome(f)} ${f.nome}`); return q.every((w) => s.includes(w)); });
  const g = c.startsWith('q:') && c.slice(2), noGrupo = (f) => { const p = partes(f, F); return !ULTRA.has(f.n) && (p[g] > 0 || (g === 'escuros' && p.feijao > 0) || (g === 'carnes' && p.feijao > 0)); };
  if (g) l = l.filter(noGrupo); else if (c) l = l.filter((f) => f[c] > 0).sort((a, b) => b[c] - a[c]);
  $('#b-n').textContent = ((n, m) => (!n ? diz('Nenhum alimento encontrado. Tente um nome mais curto, como “feijão”.', 'No food found. Try a shorter name, such as “beans”.', 'Ningún alimento encontrado. Pruebe un nombre más corto, como “frijol”.') : diz(`${n} ${n === 1 ? 'alimento' : 'alimentos'}${m ? ', os 60 primeiros abaixo' : ''}. Valores por 100 g.`, `${n} ${n === 1 ? 'food' : 'foods'}${m ? ', the first 60 below' : ''}. Values per 100 g.`, `${n} ${n === 1 ? 'alimento' : 'alimentos'}${m ? ', los 60 primeros abajo' : ''}. Valores por 100 g.`)))(l.length, l.length > 60);
  $('#b-lista').innerHTML = l.slice(0, 60).map((f) => { const tem = st.itens.some((x) => x.n === f.n); return `<li><button type="button" data-n="${f.n}" aria-pressed="${tem}"><span>${h(nome(f))}</span><small>${f.kcal == null ? diz('energia não informada', 'energy not reported', 'energía no informada') : `${fmt(f.kcal)} kcal${f.usda ? ' (USDA)' : ''}`}${c && !g && c !== 'kcal' ? `, ${fmt(f[c], NUTR[c][2])} ${NUTR[c][1]}` : ''}</small><b>${tem ? diz('Na lista', 'In the list', 'En la lista') : diz('Adicionar', 'Add', 'Agregar')}</b></button></li>`; }).join('');
}
const ordens = () => { $('#b-ord').innerHTML = `<option value="">${diz('Ordem da tabela', 'Order of the table', 'Orden de la tabla')}</option><optgroup label="${diz('Grupos da nota (sem ultraprocessados)', 'Score groups (no ultra-processed foods)', 'Grupos de la nota (sin ultraprocesados)')}">${Object.keys(GRUPO).map((k) => `<option value="q:${k}">${Q(k)}</option>`).join('')}</optgroup>` + GRUPOS.slice(0, 4).map((g, i) => `<optgroup label="${rotulo('g' + i, g)}">${Object.entries(NUTR).filter(([c, d]) => d[3] === i && !['total', 'pprot', 'pcarb', 'plip', 'alcool', 'kj', 'agua', 'cinzas'].includes(c)).map(([c]) => `<option value="${c}">${N(c)}</option>`).join('')}</optgroup>`).join(''); };
let primeiroNovo;
$('#add').onclick = () => abrirBusca();
for (const q of ['#resposta', '#iqd']) $(q).addEventListener('click', (e) => { const b = e.target.closest('[data-rico]'); if (b) abrirBusca(b.dataset.rico); });
$('#b-q').oninput = $('#b-ord').onchange = listar;
$('#b-fechar').onclick = () => dlg.close();
dlg.addEventListener('click', (e) => { if (e.target === dlg) dlg.close(); });
$('#b-lista').addEventListener('click', (e) => {
  const b = e.target.closest('[data-n]'); if (!b) return;
  const n = +b.dataset.n, tem = st.itens.some((x) => x.n === n);
  if (tem) { st.itens = st.itens.filter((x) => x.n !== n); delete st.fix[n]; } else { st.itens.push({ n, preco: null, min: 0, max: 200 }); primeiroNovo ??= n; }
  b.setAttribute('aria-pressed', !tem); $('b', b).textContent = tem ? diz('Adicionar', 'Add', 'Agregar') : diz('Na lista', 'In the list', 'En la lista');
  desenharAlimentos(); calcular();
});
dlg.addEventListener('close', () => { const i = primeiroNovo && $(`input[data-n="${primeiroNovo}"][data-k="preco"]`); primeiroNovo = undefined; if (i) { i.scrollIntoView({ block: 'center' }); i.focus(); } });

// ---------- topo ----------
$('#link').onclick = async () => {
  const u = `${location.origin}${location.pathname}${lang() === 'pt' ? '' : `?lang=${lang()}`}#d=${encodeURIComponent(JSON.stringify(st))}`;
  try { await navigator.clipboard.writeText(u); avisar(diz('Link copiado. Ele abre com esta dieta.', 'Link copied. It opens with this diet.', 'Enlace copiado. Se abre con esta dieta.')); } catch { history.replaceState(null, '', u); avisar(diz('Copie o link na barra de endereço.', 'Copy the link from the address bar.', 'Copie el enlace en la barra de direcciones.')); }
};
$('#imprimir').onclick = () => print();
new IntersectionObserver(([e]) => { $('#agora').hidden = e.isIntersecting; }, { rootMargin: '-64px 0px 0px' }).observe($('#resposta'));

// "Como usar": o passo a passo, carregado quando pedido
$('#howto')?.addEventListener('click', () => import('./guide.js').then((g) => g.open(lang())));

// "Atualizar preços": a janela é carregada quando pedida
$('#mercado')?.addEventListener('click', async (e) => {
  const b = e.currentTarget; if (!F || b.ariaBusy === 'true') return; b.ariaBusy = 'true';
  try { (await import('./precos.js')).abrir({ F, itens: st.itens, fmt, reais, h, aplicar }, await (await import('../engine/mercado.js')).carregar()); }
  catch (err) { console.error(err); avisar(diz('Não foi possível consultar os preços. Tente novamente mais tarde.', 'The prices could not be read. Try again later.', 'No fue posible consultar los precios. Intente nuevamente más tarde.')); }
  finally { b.ariaBusy = null; }
});
function aplicar(novos, onde) { // novos: Map do número do alimento ao preço por kg
  const antes = new Map(st.itens.map((it) => [it.n, it.preco])), por = (m) => { st.itens = st.itens.map((it) => (m.has(it.n) ? { ...it, preco: m.get(it.n) } : it)); desenharAlimentos(); calcular(); };
  por(novos); avisar(`${diz('Preços de mercado aplicados', 'Market prices applied', 'Precios de mercado aplicados')}: ${onde}.`, () => por(new Map([...antes].filter(([n]) => novos.has(n)))));
}

// idioma: português é o padrão; a escolha fica no navegador, e ?lang=en ou ?lang=es no endereço vale mais
let pedido = new URLSearchParams(location.search).get('lang');
if (!LANGS.includes(pedido)) { try { pedido = localStorage.getItem('clickdieta-lang'); } catch { /* sem armazenamento */ } }
$$('[data-lang]').forEach((b) => { b.onclick = async () => {
  const l = b.dataset.lang; if (l === lang() || !F) return;
  try { await carregar(l); } catch (err) { console.error(err); avisar(diz('Não foi possível trocar o idioma. Tente novamente mais tarde.', 'The language could not be changed. Try again later.', 'No fue posible cambiar el idioma. Intente nuevamente más tarde.')); return; }
  try { localStorage.setItem('clickdieta-lang', l); } catch { /* sem armazenamento */ }
  const u = new URL(location.href); if (u.searchParams.has('lang')) { u.searchParams.set('lang', l); history.replaceState(null, '', u); }
  $('#aviso').classList.remove('on'); trocar(l); tudo();
}; });

// ---------- curvas, refeições, família e dietas salvas (js/ferramentas.js): chegam depois da primeira dieta ----------
let ferramentas;
const problema = (m = st) => ({ itens: st.itens, L: limites(m), idade: idade(m), modo: st.modo, teto: st.teto, risco: st.risco, dp: st.dp, fix: m.fix });
const abrirEstado = (o, t) => { const antes = salvo; st = validar(o); tudo(); avisar(t, () => { st = validar(JSON.parse(antes)); tudo(); }); scrollTo({ top: 0, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' }); };
const carregarFerramentas = () => import('./ferramentas.js').then((m) => { ferramentas = m.iniciar({ get st() { return st; }, get ultimo() { return ultimo; }, F, PADRAO, FAMILIA, fmt, reais, h, N, pontos, quem, chamar, pessoa, idade, modo, limites, referencia, problema, guardar, calcular, tudo, avisar, abrirEstado, desenharPessoa, desenharNutrientes }); if (ultimo) ferramentas.atualizar(); }).catch((err) => { console.error(err); $('#ferramentas').hidden = true; $$('#atalhos [data-aba]').forEach((a) => { a.hidden = true; }); });

function tudo() { for (const k of ['#desfazer', '#refazer']) $(k).title = $(k).getAttribute('aria-label'); $('#pessoas').value = st.pessoas; $('#dias').value = st.dias; ordens(); $('#acess') && ($('#acess').href = `acessibilidade.html${lang() === 'pt' ? '' : `#${lang()}`}`); desenharPessoa(); desenharAlimentos(); desenharNutrientes(); calcular(); }
montar($('#prato'));
if (LANGS.includes(pedido) && pedido !== 'pt') trocar(pedido);
try {
  const [json] = await Promise.all([fetch(new URL('../engine/alimentos.json', import.meta.url)).then((r) => { if (!r.ok) throw new Error(r.status); return r.json(); }), ligar(), carregar(lang()).catch((err) => { console.error(err); trocar('pt'); })]);
  F = lerAlimentos(json); st = abrir(); salvo = null; tudo(); (window.requestIdleCallback ?? setTimeout)(carregarFerramentas);
} catch (err) { console.error(err); responder(diz('Não foi possível abrir o programa', 'The program could not be opened', 'No fue posible abrir el programa'), diz('Verifique a conexão com a internet e recarregue a página.', 'Check the internet connection and reload the page.', 'Verifique la conexión a internet y recargue la página.')); }
