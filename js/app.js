import loadHighs from '../vendor/highs.mjs';
import { NUTR, GRUPOS, lerAlimentos, resolver, semDado, porGrama } from '../engine/dieta.js';
import { dri, rda89, RDA89 } from '../engine/exigencias.js';
import { PLANILHA, INICIAL } from '../engine/exemplos.js';
import { nota, maisSaudavel, juntar, oms, GRUPO, MENOS, MAXPADRAO } from '../engine/iqd.js';
import { ULTRA, partes } from '../engine/classes.js';
import { PRATO, setor, montar, girar } from './prato.js';

const $ = (s, e = document) => e.querySelector(s), $$ = (s, e = document) => [...e.querySelectorAll(s)];
const h = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const fmt = (v, d = 0) => (Math.abs(v) < 0.5 * 10 ** -d ? 0 : v).toLocaleString('pt-BR', { minimumFractionDigits: d, maximumFractionDigits: d });
const campo = (v) => (v == null ? '' : String(v).replace('.', ',')); // valor dentro de um campo, sem separador de milhar
const ler = (s) => { const t = String(s).trim(); if (!t) return null; const v = +(t.includes(',') ? t.replace(/\./g, '').replace(',', '.') : t); return Number.isFinite(v) && v >= 0 ? v : NaN; };
const lista = (a) => new Intl.ListFormat('pt-BR').format(a);

const PADRAO = { sexo: 'm', idade: 35, peso: 70, altura: 178, atividade: 1, fase: '', semanas: 28, imc: 1, meses: 0 };
const FAIXAS = { idade: [1, 110], peso: [5, 250], altura: [50, 230], semanas: [1, 42] };
const doExemplo = (l) => l.map(([n, preco, min, max]) => ({ n, preco, min, max }));
let st, F, highs, ultimo; // st: {ref 'dri'|'89', cat, p, itens, ed (limites alterados), pessoas, dias, modo, teto (R$ por dia)}
const novo = () => ({ ref: 'dri', cat: 6, p: { ...PADRAO }, itens: doExemplo(INICIAL), ed: {}, pessoas: 1, dias: 7, modo: 'barata', teto: null });

// ---------- guardar, ler e compartilhar ----------
function validar(o) { // dados do link ou do navegador: só passa o que é número, está na faixa e existe na tabela
  const s = novo(), n = (v, a, b, d) => (typeof v === 'number' && v >= a && v <= b ? v : d), lim = (v) => (typeof v === 'number' && v >= 0 && v < 1e7 ? v : null);
  if (!o || typeof o !== 'object') return s;
  if (o.ref === '89') s.ref = '89';
  s.cat = n(Math.trunc(o.cat), 0, RDA89.length - 1, 6);
  const p = o.p ?? {};
  for (const k in FAIXAS) s.p[k] = n(p[k], ...FAIXAS[k], s.p[k]);
  s.p.sexo = p.sexo === 'f' ? 'f' : 'm'; s.p.fase = ['g', 'l'].includes(p.fase) ? p.fase : '';
  for (const [k, m] of [['atividade', 3], ['imc', 3], ['meses', 1]]) s.p[k] = n(Math.trunc(p[k]), 0, m, s.p[k]);
  const vistos = new Set();
  if (Array.isArray(o.itens)) s.itens = o.itens.filter((x) => x && F.has(x.n) && !vistos.has(x.n) && vistos.add(x.n)).map((x) => ({ n: x.n, preco: lim(x.preco), min: lim(x.min), max: lim(x.max) }));
  for (const c in o.ed ?? {}) if (Object.hasOwn(NUTR, c) && Array.isArray(o.ed[c])) s.ed[c] = [lim(o.ed[c][0]), lim(o.ed[c][1])];
  s.pessoas = n(Math.trunc(o.pessoas), 1, 100000, 1); s.dias = n(Math.trunc(o.dias), 1, 3650, 7);
  if (['saude', 'teto'].includes(o.modo)) s.modo = o.modo;
  s.teto = n(o.teto, .01, 1e5, null); if (s.modo === 'teto' && s.teto == null) s.modo = 'saude';
  return s;
}
const guardar = () => { try { localStorage.setItem('clickdieta', JSON.stringify(st)); } catch { /* sem armazenamento: segue sem guardar */ } };
function abrir() {
  try { if (location.hash.startsWith('#d=')) { const s = validar(JSON.parse(decodeURIComponent(location.hash.slice(3)))); history.replaceState(null, '', location.pathname); return s; } } catch { avisar('O link está incompleto. O site abriu com a dieta inicial.'); }
  try { return validar(JSON.parse(localStorage.getItem('clickdieta'))); } catch { return novo(); }
}
let tAviso;
function avisar(t) { const a = $('#aviso'); a.textContent = t; a.classList.add('on'); clearTimeout(tAviso); tAviso = setTimeout(() => a.classList.remove('on'), 3500); }

// ---------- pessoa ----------
const seg = (nome, ops, v) => `<div class="seg" role="group" aria-label="${nome[1]}">${ops.map(([k, t]) => `<button type="button" data-seg="${nome[0]}" data-v="${k}" aria-pressed="${String(k) === String(v)}">${t}</button>`).join('')}</div>`;
const sel = (k, t, ops, v) => `<label class="larga">${t}<select data-k="${k}">${ops.map((o, i) => `<option value="${i}"${i === v ? ' selected' : ''}>${h(o)}</option>`).join('')}</select></label>`;
const inp = (k, t, un) => `<label>${t}<span class="caixa"><input data-k="${k}" inputmode="decimal" autocomplete="off" value="${campo(st.p[k])}"><span>${un}</span></span></label>`;
function desenharPessoa() {
  const p = st.p, fem = p.sexo === 'f' && st.ref === 'dri';
  $('#pessoa').innerHTML = `<h2>Para quem</h2>${seg(['ref', 'Exigências'], [['dri', 'DRI atuais'], ['89', 'RDA de 1989']], st.ref)}` + (st.ref === '89'
    ? `<div class="campos">${sel('cat', 'Categoria', RDA89.map((r) => r[0]), st.cat)}</div><p class="nota">Exigências da planilha original. As DRI são as que valem hoje.</p>`
    : `<div class="campos">${seg(['sexo', 'Sexo'], [['m', 'Homem'], ['f', 'Mulher']], p.sexo)}${inp('idade', 'Idade', 'anos')}${inp('peso', 'Peso', 'kg')}${inp('altura', 'Altura', 'cm')}${sel('atividade', 'Atividade física', ['Inativo', 'Pouco ativo', 'Ativo', 'Muito ativo'], p.atividade)}` +
      (fem && p.idade >= 14 && p.idade <= 50 ? `<label class="larga">Gestação e amamentação<select data-k="fase"><option value="">Não se aplica</option><option value="g"${p.fase === 'g' ? ' selected' : ''}>Gestante</option><option value="l"${p.fase === 'l' ? ' selected' : ''}>Amamentando</option></select></label>` +
        (p.fase === 'g' ? inp('semanas', 'Gestação', 'sem.') + sel('imc', 'Peso antes de engravidar', ['Baixo', 'Adequado', 'Sobrepeso', 'Obesidade'], p.imc) : p.fase === 'l' ? sel('meses', 'Idade do bebê', ['Até 6 meses', '7 a 12 meses'], p.meses) : '') : '') + '</div><p class="erro" id="e-pessoa" role="alert"></p>');
}
const pessoa = () => ({ ...st.p, fase: st.p.sexo === 'f' && st.p.idade >= 14 && st.p.idade <= 50 ? st.p.fase : '' });
const referencia = () => (st.ref === '89' ? rda89(st.cat) : dri(pessoa()));
const limites = () => { const L = referencia(); for (const c in st.ed) L[c] = st.ed[c]; return L; };
const quem = () => {
  if (st.ref === '89') return `uma pessoa da categoria “${RDA89[st.cat][0].replace(/ \(.*/, '')}”`;
  const p = pessoa(), n = `${campo(p.idade)} ${p.idade === 1 ? 'ano' : 'anos'}`, m = p.sexo === 'm';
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
    $('#e-pessoa').textContent = ruim ? { idade: 'Informe a idade, de 1 a 110 anos.', peso: 'Informe o peso, de 5 a 250 kg.', altura: 'Informe a altura, de 50 a 230 cm.', semanas: 'Informe a semana de gestação, de 1 a 42.' }[k] : '';
    if (ruim) return;
    st.p[k] = v;
  }
  desenharNutrientes(); calcular(e.target.tagName === 'SELECT' ? 0 : 90);
});
$('#pessoa').addEventListener('change', (e) => { if (e.target.dataset.k === 'idade' && st.p.sexo === 'f' && e.target.getAttribute('aria-invalid') !== 'true') desenharPessoa(); }); // mostra ou esconde a gestação

// ---------- alimentos ----------
const cel = (n, k, v, t) => `<td data-l="${t}"><input data-n="${n}" data-k="${k}" inputmode="decimal" autocomplete="off" aria-label="${t}, ${h(F.get(n).nome)}" value="${campo(v)}"></td>`;
function desenharAlimentos() {
  const ordem = PRATO.map(() => []); st.itens.forEach((it) => ordem[setor(F.get(it.n))].push(it));
  $('#t-ali tbody').innerHTML = ordem.map((l, i) => (l.length ? `<tr class="grupo"><th scope="colgroup" colspan="4">${PRATO[i][0]}</th><td class="n" data-g="${i}"></td><td colspan="2"></td></tr>` : '') + l.map((it) => {
    const f = F.get(it.n), sem = ['kcal', 'prot', 'lip'].filter((c) => f[c] == null);
    return `<tr data-r="${it.n}"><th scope="row">${h(f.nome)}<small data-info></small>${sem.length ? `<small class="alerta">A TACO não informa ${lista(sem.map((c) => NUTR[c][0].toLowerCase()))}: conta como zero.</small>` : ''}${f.usda ? '<small>Energia, proteína, lipídeos e carboidrato: USDA.</small>' : ''}</th>${cel(it.n, 'preco', it.preco, 'Preço, R$/kg')}${cel(it.n, 'min', it.min, 'Mínimo, g/dia')}${cel(it.n, 'max', it.max, 'Máximo, g/dia')}<td class="n q" data-l="Na dieta, g/dia"></td><td class="n c" data-l="Custo, R$/dia"></td><td class="tira"><button type="button" data-tira="${it.n}" aria-label="Retirar ${h(f.nome)}"><svg viewBox="0 0 12 12" aria-hidden="true"><path d="M2 2l8 8M10 2l-8 8"/></svg></button></td></tr>`;
  }).join('')).join('') || '<tr><td colspan="7" class="vazio">Nenhum alimento na lista. Use “Adicionar alimento” para começar.</td></tr>';
}
$('#t-ali').addEventListener('input', (e) => {
  const { n, k } = e.target.dataset; if (!k) return;
  const v = ler(e.target.value); st.itens.find((x) => x.n === +n)[k] = Number.isNaN(v) ? null : v;
  e.target.classList.toggle('ruim', Number.isNaN(v)); calcular(90);
});
$('#t-ali').addEventListener('click', (e) => {
  const b = e.target.closest('[data-tira]'); if (!b) return;
  const i = $$('[data-tira]').indexOf(b); st.itens = st.itens.filter((x) => x.n !== +b.dataset.tira);
  desenharAlimentos(); ($$('[data-tira]')[i] ?? $$('[data-tira]').at(-1) ?? $('#add')).focus(); calcular();
});
$('#ex-planilha').onclick = () => { st = { ...st, modo: 'barata', ref: '89', cat: 6, itens: doExemplo(PLANILHA), ed: {} }; tudo(); avisar('Exemplo da planilha: homem de 25 a 50 anos, com os preços de 2014.'); };
$('#ex-inicial').onclick = () => { st = { ...st, ref: 'dri', itens: doExemplo(INICIAL), ed: {} }; tudo(); };

// ---------- nutrientes ----------
const abertos = [true, true, true, false, false];
const comDados = (c) => c !== 'agua' && c !== 'cinzas'; // na tabela só como informação
function desenharNutrientes() {
  const t = $('#t-nut'), L = limites(); $$('tbody', t).forEach((b) => b.remove());
  $('#n-nut').textContent = st.ref === '89' ? 'Mínimos da RDA de 1989 (planilha original). Clique em um valor para alterar.' : 'Mínimos e máximos das DRI para esta pessoa. Clique em um valor para alterar.';
  $('#n-nut').textContent += ' “Sem dado” conta os alimentos da dieta sem esse valor na TACO, que entram como zero.';
  $('#restaurar').hidden = !Object.keys(st.ed).length;
  GRUPOS.forEach((g, i) => {
    t.insertAdjacentHTML('beforeend', `<tbody><tr class="grupo"><th scope="colgroup" colspan="5"><button type="button" data-abre="${i}" aria-expanded="${abertos[i]}"><svg viewBox="0 0 12 12" aria-hidden="true"><path d="M4 2l4 4-4 4"/></svg>${g}</button></th></tr></tbody><tbody data-corpo="${i}"${abertos[i] ? '' : ' hidden'}>` +
      Object.entries(NUTR).filter(([, d]) => d[3] === i).map(([c, [nome, un]]) => { const [a, b] = L[c] ?? [null, null], q = (k, v, t2) => `<td data-l="${t2}"><input data-c="${c}" data-m="${k}" inputmode="decimal" autocomplete="off" aria-label="${t2}, ${nome}" value="${campo(v)}"${st.ed[c] ? ' class="ed"' : ''}></td>`;
        return `<tr data-c="${c}"><th scope="row">${nome}<small>${un}</small></th>${comDados(c) ? q(0, a, 'Mínimo') + q(1, b, 'Máximo') : '<td></td><td></td>'}<td class="n v" data-l="Na dieta"></td><td class="rel"></td></tr>`; }).join('') + '</tbody>');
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
async function ligar() { highs = await loadHighs({ locateFile: () => new URL('../vendor/highs.wasm', import.meta.url).href }); }
const max = (it) => it.max ?? 1000; // sem máximo informado: 1.000 g, como na planilha
const IDADE89 = [2, 5, 8]; // as categorias de criança da RDA de 1989; as demais já estão na faixa da OMS para maiores de 10 anos
const idade = () => (st.ref === '89' ? IDADE89[st.cat] ?? 30 : st.p.idade);
const modo = () => (idade() < 2 ? 'barata' : st.modo); // o índice e os limites da OMS não valem antes dos 2 anos
async function rodar() {
  if (!highs) return;
  const L = limites(), trocado = st.itens.filter((it) => (it.min ?? 0) > max(it)), trocadoN = Object.keys(L).filter((c) => L[c][0] != null && L[c][1] != null && L[c][0] > L[c][1]);
  $$('#t-ali tr[data-r]').forEach((r) => r.classList.toggle('trocado', trocado.some((x) => x.n === +r.dataset.r)));
  $$('#t-nut tr[data-c]').forEach((r) => r.classList.toggle('trocado', trocadoN.includes(r.dataset.c)));
  if (trocado.length || trocadoN.length) { responder('Há um limite invertido', `O mínimo está maior que o máximo em: ${lista([...trocado.map((x) => F.get(x.n).nome), ...trocadoN.map((c) => NUTR[c][0])])}. Corrija para refazer o cálculo.`); return; }
  const usar = st.itens.filter((it) => it.preco != null).map((it) => ({ f: F.get(it.n), preco: it.preco, min: it.min ?? 0, max: max(it) }));
  const usarS = usar.map((u) => (st.itens.find((x) => x.n === u.f.n).max == null ? { ...u, max: Math.max(MAXPADRAO, u.min) } : u)), LS = juntar(L, idade()), m = modo();
  const contas = () => {
    const c = { barata: resolver(highs, usar, L) };
    if (idade() >= 2 && usar.length) {
      c.saude = maisSaudavel(highs, usarS, LS, F);
      if (m === 'teto' && st.teto == null && c.saude.ok) { st.teto = Math.max(Math.ceil(c.saude.piso * 10) / 10, Math.round(c.saude.piso + c.saude.custo) / 2); guardar(); } // valor de partida: no meio entre o mínimo e a mais saudável
      if (st.teto != null) c.teto = maisSaudavel(highs, usarS, LS, F, st.teto);
    }
    return c;
  };
  let c;
  try { c = contas(); } catch { try { await ligar(); c = contas(); } catch (err) { console.error(err); responder('Não foi possível concluir o cálculo', 'Recarregue a página para tentar de novo. Seus dados estão guardados neste navegador.'); return; } }
  const saude = m !== 'barata' && !!c[m]; // sem alimentos não há o que comparar
  ultimo = { r: c[saude ? m : 'barata'], usar: saude ? usarS : usar, L: saude ? LS : L, saude, c }; mostrar();
}
const responder = (t, s, extra = '') => { $('#resposta').innerHTML = `<h1>${t}</h1><p class="sob">${h(s)}</p>${extra}`; };
const reais = (v) => `R$\u00a0${fmt(v, 2)}`;
function mostrar() {
  const { r, usar, L, saude } = ultimo, q100 = nota(usar, r.x, F), pos = new Map(usar.map((u, i) => [u.f.n, i])), semPreco = st.itens.length - usar.length;
  const usados = r.x.filter((v) => v >= .5).length, T = r.T;
  // resposta
  const aviso = semPreco ? `<p class="aten">${semPreco === 1 ? '1 alimento está sem preço e ficou' : `${semPreco} alimentos estão sem preço e ficaram`} fora do cálculo.</p>` : '';
  const original = r.ok && st.ref === '89' && st.cat === 6 && !Object.keys(st.ed).length && JSON.stringify(st.itens) === JSON.stringify(doExemplo(PLANILHA)) ? '<p class="aten">Na planilha em Excel, este exemplo custa R$ 7,92. A diferença vem do leite desnatado: lá, a energia e a proteína dele contam como zero.</p>' : '';
  if (!usar.length) responder('Comece pelos alimentos', 'Adicione alimentos à lista e informe o preço de cada um. A dieta é calculada na hora.', aviso);
  else if (r.caro) responder(`${reais(st.teto)} por dia não são suficientes`, `Com estes alimentos e preços, a dieta que atende às exigências e aos limites da OMS custa no mínimo ${reais(minimo(r))} por dia. Ela aparece abaixo, com nota ${pontos(q100.total)} de 100.`, `<button type="button" class="btn" data-teto="${minimo(r)}">Usar ${reais(minimo(r))} por dia</button>${aviso}`);
  else if (r.ok && saude) responder(`A dieta mais saudável${st.modo === 'teto' ? ` até ${reais(st.teto)}` : ''} tem nota ${pontos(q100.total)} de 100 e sai por ${reais(r.custo)} por dia`, `Com ${fmt(T.total)} g de ${usados} ${usados === 1 ? 'alimento' : 'alimentos'}, atende a todas as exigências de ${quem()} e aos limites da OMS: ${fmt(T.kcal)} kcal e ${fmt(T.prot)} g de proteína.`, ultraUsados(usar, r) + menor(q100, usar) + aviso);
  else if (r.ok) responder(`A dieta de menor custo sai por ${reais(r.custo)} por dia`, `Com ${fmt(T.total)} g de ${usados} ${usados === 1 ? 'alimento' : 'alimentos'}, atende a todas as exigências de ${quem()}: ${fmt(T.kcal)} kcal e ${fmt(T.prot)} g de proteína.`, original + aviso);
  else {
    const f = r.faltas.map(({ c, s, v, tem }) => { const [nome, un, d] = NUTR[c], dd = Math.max(d, Math.abs(v - tem) < 1 ? 2 : 0); return { c, s, t: `${nome}: ${s > 0 ? 'chega a' : 'soma'} ${fmt(tem, dd)} ${un}, e o ${s > 0 ? 'mínimo' : 'máximo'} é ${fmt(v, d)}` }; });
    const rico = f.find((x) => x.s > 0 && !['total', 'pprot', 'pcarb', 'plip', 'alcool', 'fv'].includes(x.c));
    responder(saude && ultimo.c.barata.ok ? 'Estes alimentos não atendem aos limites da opção saudável' : 'Estes alimentos não atendem a todos os limites', `Abaixo está a combinação mais próxima possível, por ${reais(r.custo)} por dia.`, `<ul class="faltas">${f.slice(0, 5).map((x) => `<li>${h(x.t)}.</li>`).join('')}${f.length > 5 ? `<li>E mais ${f.length - 5}, na tabela de nutrientes.</li>` : ''}</ul>${f.some((x) => x.c === 'fv') ? '<button type="button" class="btn" data-rico="q:vegetais">Ver verduras e legumes</button> <button type="button" class="btn" data-rico="q:inteiras">Ver frutas</button>' : rico ? `<button type="button" class="btn" data-rico="${rico.c}">Ver alimentos ricos em ${NUTR[rico.c][0].toLowerCase()}</button>` : ''}${aviso}`);
  }
  $('#agora').textContent = usar.length ? (r.ok ? `${reais(r.custo)} por dia, ${saude ? `nota ${pontos(q100.total)} de 100` : 'exigências atendidas'}` : `${reais(r.custo)} por dia, com limites não atendidos`) : '';
  // prato
  const g = PRATO.map(() => 0); r.x.forEach((v, i) => { g[setor(usar[i].f)] += v; });
  const tot = g.reduce((a, b) => a + b, 0);
  girar(g.map((v) => (tot ? v / tot : .2)));
  $('#legenda').innerHTML = PRATO.map(([nome, foto], i) => `<li><img src="img/${foto}-mini.jpg" alt="" width="36" height="36"><span>${nome}</span><b>${tot ? fmt((100 * g[i]) / tot) : 0}%</b></li>`).join('');
  $$('#t-ali [data-g]').forEach((td) => { td.textContent = fmt(g[td.dataset.g]); });
  // alimentos
  $$('#t-ali tr[data-r]').forEach((tr) => {
    const n = +tr.dataset.r, i = pos.get(n), it = st.itens.find((x) => x.n === n), info = $('[data-info]', tr), x = r.x[i] ?? 0, zero = x < .05;
    tr.classList.toggle('fora', i == null || zero);
    $('.q', tr).textContent = i == null ? '' : fmt(x, x > 0 && x < 10 ? 1 : 0); $('.c', tr).textContent = i == null ? '' : fmt((x * it.preco) / 1000, 2);
    info.textContent = i == null ? 'Informe o preço para entrar no cálculo.' : !r.ok ? '' : saude && zero && ULTRA.has(n) ? 'Ultraprocessado: evitado nesta opção.' : zero && r.entra?.[i] != null ? (r.entra[i] > .01 && r.entra[i] < it.preco ? `Entra na dieta se custar até ${reais(r.entra[i])} por kg.` : r.entra[i] <= .01 ? 'Não entra na dieta, mesmo sem custo.' : '') : usar[i].max > 0 && x > usar[i].max - .01 && usar[i].max > (it.min ?? 0) ? 'No máximo permitido.' : '';
  });
  // nutrientes
  const falta = new Map(r.faltas.map((q) => [q.c, q.s]));
  $$('#t-nut tr[data-c]').forEach((tr) => {
    const c = tr.dataset.c, [, , d] = NUTR[c], v = T[c] ?? 0, [a, b] = L[c] ?? [], s = falta.get(c), ind = usar.filter((u, i) => r.x[i] >= .5 && semDado(u.f, c)), sem = ind.reduce((q, u) => q + r.x[pos.get(u.f.n)], 0) > .05 * T.total ? ind : [];
    $('.v', tr).textContent = fmt(v, d); tr.classList.toggle('falta', !!s);
    const pct = a ? (100 * v) / a : null, noLim = b != null && v > b * (1 - 1e-6);
    $('.rel', tr).innerHTML = (pct == null ? '' : `<span class="barra" style="--p:${Math.min(1, pct / 250).toFixed(3)}" aria-hidden="true"></span><span>${fmt(pct)}%</span>`) + (s ? `<em>${s > 0 ? 'abaixo do mínimo' : 'acima do máximo'}</em>` : noLim && b > 0 ? '<i>no máximo</i>' : '') + (sem.length && (a != null || b != null) ? `<i title="${h(lista(sem.map((u) => u.f.nome)))}">${sem.length} sem dado<span class="sr">: ${h(lista(sem.map((u) => u.f.nome)))}</span></i>` : '');
  });
  mostrarObjetivo(); mostrarQualidade(q100);
  // custo dos limites: só na opção de menor custo
  $('.custo').hidden = saude;
  const pesa = (r.pesa ?? []).filter((q) => q.v >= .005).slice(0, 6), topo = pesa[0]?.v;
  $('#pesa').innerHTML = pesa.length ? `<table class="tab"><tbody>${pesa.map((q) => `<tr><th scope="row">${NUTR[q.c][0]}<small>${q.s > 0 ? 'mínimo' : 'máximo'}</small></th><td class="rel"><span class="barra lisa" style="--p:${(q.v / topo).toFixed(3)}" aria-hidden="true"></span></td><td class="n">${reais(q.v)}</td></tr>`).join('')}</tbody></table>` : `<p class="nota">${r.ok ? 'Nenhuma exigência pesa no custo: ele depende só dos mínimos de cada alimento.' : 'Disponível quando a dieta atende a todos os limites.'}</p>`;
  mostrarFicha();
}
// ---------- objetivo e qualidade ----------
const minimo = (r) => Math.ceil(r.piso * 100 - 1e-6) / 100; // em centavos, para cima: o valor mostrado sempre basta
const pontos = (v) => fmt(Math.floor(v + .02)); // arredonda para baixo: 100 só quando todos os componentes estão completos
const ultraUsados = (usar, r) => { const l = usar.filter((u, i) => ULTRA.has(u.f.n) && r.x[i] >= .5 && u.min < r.x[i] - .5).map((u) => `${fmt(r.x[usar.indexOf(u)])} g de “${h(u.f.nome)}”`); return l.length ? `<p class="aten">Sem ultraprocessados, estes alimentos não atendem a todas as exigências. A dieta usa a menor quantidade que mantém a nota alta: ${lista(l)}.</p>` : ''; };
// a dieta de menor custo não segue os limites da OMS nem evita ultraprocessados: às vezes a nota dela é maior
function menor(q, usar) {
  const b = ultimo.c.barata; if (!b.ok || nota(usar, b.x, F).total < q.total + .5) return '';
  const o = oms(idade()), m = [b.T.ultra > .01 * b.T.kcal && `tem ${fmt((100 * b.T.ultra) / b.T.kcal)}% da energia de ultraprocessados`, b.T.fv < o.fv[0] - .5 && `tem só ${fmt(b.T.fv)} g de frutas, verduras e legumes`, b.T.psat > 10.05 && `passa de 10% da energia em gordura saturada`].filter(Boolean);
  return `<p class="aten">A dieta de menor custo tem nota maior${m.length ? `, mas ${lista(m)}` : ''}.</p>`;
}
function mostrarObjetivo() {
  const { c, usar } = ultimo, novinho = idade() < 2, m = modo();
  $$('#objetivo [name=modo]').forEach((i) => { i.checked = i.value === m; i.disabled = novinho && i.value !== 'barata'; });
  $('#teto').disabled = novinho; if (document.activeElement !== $('#teto')) { $('#teto').value = st.teto == null ? '' : fmt(st.teto, 2); $('#teto').removeAttribute('aria-invalid'); $('#e-teto').textContent = ''; }
  $$('#objetivo [data-modo]').forEach((s) => {
    const k = s.dataset.modo, r = c[k];
    s.textContent = novinho && k !== 'barata' ? 'A partir de 2 anos de idade' : !usar.length ? '' : !r ? 'Informe o valor' : !r.ok ? 'Limites não atendidos' : r.caro ? `O mínimo é ${reais(minimo(r))}` : `${reais(r.custo)} por dia, nota ${pontos(nota(ultimo.usar, r.x, F).total)}`;
  });
}
function mostrarQualidade(q) {
  const { r, L, usar } = ultimo; if (!usar.length || !(r.T.kcal > 0)) { $('#iqd').innerHTML = '<p class="nota">Disponível quando houver uma dieta calculada.</p>'; return; }
  const linha = (nome, det, { p, max: m }) => `<tr><th scope="row">${nome}${det ? `<small>${det}</small>` : ''}</th><td class="rel"><span class="barra lisa" style="--p:${(p / m).toFixed(3)}" aria-hidden="true"></span></td><td class="n">${fmt(Math.floor(p * 10 + .05) / 10, p > m - .005 ? 0 : 1)} de ${m}</td></tr>`;
  const v = { sat: 1, sodio: 2, gordaa: 1 }, o = oms(idade()), T = r.T, ok = (b) => (b ? '<b class="sim">Atendido.</b>' : '<b class="nao">Não atendido.</b>');
  const falta = Object.entries(q.itens).map(([c, i]) => [(GRUPO[c] ?? MENOS[c])[0], i.max - i.p, c]).sort((a, b) => b[1] - a[1])[0];
  $('#iqd').innerHTML = `<p class="total"><strong>${pontos(q.total)}</strong> de 100${falta[1] >= .5 ? `<span>Onde faltam mais pontos: ${falta[0].toLowerCase()}.${GRUPO[falta[2]] ? ` <button type="button" class="link" data-rico="q:${falta[2]}">Ver alimentos deste grupo</button>` : ''}</span>` : ''}</p><table class="tab"><thead><tr><th scope="col">Componente</th><th scope="col"><span class="sr">Proporção</span></th><th scope="col" class="n">Pontos</th></tr></thead><tbody>` +
    Object.entries(GRUPO).map(([c, [n]]) => linha(n, '', q.itens[c])).join('') + Object.entries(MENOS).map(([c, [n, , un]]) => linha(n, `${fmt(q.itens[c].v, v[c])}${un[0] === '%' ? un : ` ${un}`}; quanto menos, melhor`, q.itens[c])).join('') + '</tbody></table>' +
    (idade() >= 2 ? `<ul class="oms"><li>Frutas, verduras e legumes: ${fmt(T.fv)} g. A OMS recomenda ao menos ${o.fv[0]} g. ${ok(T.fv >= o.fv[0] - .5)}</li><li>Gordura saturada: ${fmt(T.psat, 1)}% da energia. A OMS recomenda até 10%. ${ok(T.psat <= 10.05)}</li><li>Ultraprocessados: ${fmt((100 * T.ultra) / T.kcal, T.ultra > .01 ? 1 : 0)}% da energia. O Guia Alimentar recomenda evitar.</li></ul>` : '');
}
$('#objetivo').addEventListener('change', (e) => { if (e.target.name !== 'modo') return; st.modo = e.target.value; calcular(); });
$('#teto').addEventListener('input', (e) => {
  const v = ler(e.target.value), ruim = !(v >= .01 && v <= 1e5); // vazio ou inválido: mantém o último valor
  e.target.setAttribute('aria-invalid', ruim); $('#e-teto').textContent = ruim ? 'Informe o valor máximo por dia, em reais.' : ''; if (ruim) return;
  st.teto = v; st.modo = 'teto'; calcular(90);
});
$('#teto').addEventListener('blur', () => { if (ultimo) mostrarObjetivo(); });
$('#resposta').addEventListener('click', (e) => { const b = e.target.closest('[data-teto]'); if (b) { st.teto = +b.dataset.teto; calcular(); $('#resposta').focus(); } });
function mostrarFicha() {
  const { r, usar } = ultimo, m = st.pessoas * st.dias, l = usar.map((u, i) => ({ u, x: r.x[i] ?? 0 })).filter((q) => q.x >= .05).sort((a, b) => b.x - a.x);
  $('#t-fic caption').textContent = `Totais para ${fmt(st.pessoas)} ${st.pessoas === 1 ? 'pessoa' : 'pessoas'} e ${fmt(st.dias)} ${st.dias === 1 ? 'dia' : 'dias'}.`;
  $('#t-fic tbody').innerHTML = l.map(({ u, x }) => `<tr><th scope="row">${h(u.f.nome)}</th><td class="n">${fmt(x, x < 10 ? 1 : 0)}</td><td class="n">${fmt((x * m) / 1000, 2)}</td><td class="n">${fmt((x * m * u.preco) / 1000, 2)}</td></tr>`).join('');
  $('#t-fic tfoot').innerHTML = l.length ? `<tr><th scope="row">Total${r.ok ? '' : ' (não atende a todos os limites)'}</th><td class="n">${fmt(r.T.total)}</td><td class="n">${fmt((r.T.total * m) / 1000, 2)}</td><td class="n">${fmt(r.custo * m, 2)}</td></tr>` : '';
}
for (const k of ['pessoas', 'dias']) $('#' + k).addEventListener('input', (e) => { const v = ler(e.target.value), ok = Number.isInteger(v) && v >= 1 && v <= (k === 'dias' ? 3650 : 1e5); e.target.setAttribute('aria-invalid', !ok); if (ok) { st[k] = v; guardar(); if (ultimo) mostrarFicha(); } });

// ---------- busca de alimentos ----------
const dlg = $('#busca'), limpo = (s) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
function abrirBusca(c = '') { $('#b-ord').value = c; $('#b-q').value = ''; listar(); dlg.showModal(); if (!c) $('#b-q').focus(); }
function listar() {
  const q = limpo($('#b-q').value).split(/[\s,]+/).filter(Boolean), c = $('#b-ord').value;
  let l = [...F.values()].filter((f) => { const s = limpo(f.nome); return q.every((w) => s.includes(w)); });
  const g = c.startsWith('q:') && c.slice(2), noGrupo = (f) => { const p = partes(f, F); return !ULTRA.has(f.n) && (p[g] > 0 || (g === 'escuros' && p.feijao > 0) || (g === 'carnes' && p.feijao > 0)); };
  if (g) l = l.filter(noGrupo); else if (c) l = l.filter((f) => f[c] > 0).sort((a, b) => b[c] - a[c]);
  $('#b-n').textContent = l.length ? `${l.length} ${l.length === 1 ? 'alimento' : 'alimentos'}${l.length > 60 ? ', os 60 primeiros abaixo' : ''}. Valores por 100 g.` : 'Nenhum alimento encontrado. Tente um nome mais curto, como “feijão”.';
  $('#b-lista').innerHTML = l.slice(0, 60).map((f) => { const tem = st.itens.some((x) => x.n === f.n); return `<li><button type="button" data-n="${f.n}" aria-pressed="${tem}"><span>${h(f.nome)}</span><small>${f.kcal == null ? 'energia não informada' : `${fmt(f.kcal)} kcal${f.usda ? ' (USDA)' : ''}`}${c && !g && c !== 'kcal' ? `, ${fmt(f[c], NUTR[c][2])} ${NUTR[c][1]}` : ''}</small><b>${tem ? 'Na lista' : 'Adicionar'}</b></button></li>`; }).join('');
}
$('#b-ord').innerHTML = `<option value="">Ordem da tabela</option><optgroup label="Grupos da nota (sem ultraprocessados)">${Object.entries(GRUPO).map(([k, [n]]) => `<option value="q:${k}">${n}</option>`).join('')}</optgroup>` + GRUPOS.slice(0, 4).map((g, i) => `<optgroup label="${g}">${Object.entries(NUTR).filter(([c, d]) => d[3] === i && !['total', 'pprot', 'pcarb', 'plip', 'alcool', 'kj', 'agua', 'cinzas'].includes(c)).map(([c, d]) => `<option value="${c}">${d[0]}</option>`).join('')}</optgroup>`).join('');
let primeiroNovo;
$('#add').onclick = () => abrirBusca();
for (const q of ['#resposta', '#iqd']) $(q).addEventListener('click', (e) => { const b = e.target.closest('[data-rico]'); if (b) abrirBusca(b.dataset.rico); });
$('#b-q').oninput = $('#b-ord').onchange = listar;
$('#b-fechar').onclick = () => dlg.close();
dlg.addEventListener('click', (e) => { if (e.target === dlg) dlg.close(); });
$('#b-lista').addEventListener('click', (e) => {
  const b = e.target.closest('[data-n]'); if (!b) return;
  const n = +b.dataset.n, tem = st.itens.some((x) => x.n === n);
  if (tem) st.itens = st.itens.filter((x) => x.n !== n); else { st.itens.push({ n, preco: null, min: 0, max: 200 }); primeiroNovo ??= n; }
  b.setAttribute('aria-pressed', !tem); $('b', b).textContent = tem ? 'Adicionar' : 'Na lista';
  desenharAlimentos(); calcular();
});
dlg.addEventListener('close', () => { const i = primeiroNovo && $(`input[data-n="${primeiroNovo}"][data-k="preco"]`); primeiroNovo = undefined; if (i) { i.scrollIntoView({ block: 'center' }); i.focus(); } });

// ---------- topo ----------
$('#link').onclick = async () => {
  const u = `${location.origin}${location.pathname}#d=${encodeURIComponent(JSON.stringify(st))}`;
  try { await navigator.clipboard.writeText(u); avisar('Link copiado. Ele abre com esta dieta.'); } catch { history.replaceState(null, '', u); avisar('Copie o link na barra de endereço.'); }
};
$('#imprimir').onclick = () => print();
new IntersectionObserver(([e]) => { $('#agora').hidden = e.isIntersecting; }, { rootMargin: '-64px 0px 0px' }).observe($('#resposta'));

// "Como usar": o passo a passo, carregado quando pedido
$('#howto')?.addEventListener('click', () => import('./guide.js').then(g => g.open()));

function tudo() { $('#pessoas').value = st.pessoas; $('#dias').value = st.dias; desenharPessoa(); desenharAlimentos(); desenharNutrientes(); calcular(); }
montar($('#prato'));
try {
  const [json] = await Promise.all([fetch(new URL('../engine/alimentos.json', import.meta.url)).then((r) => { if (!r.ok) throw new Error(r.status); return r.json(); }), ligar()]);
  F = lerAlimentos(json); st = abrir(); tudo();
} catch (err) { console.error(err); responder('Não foi possível abrir o programa', 'Verifique a conexão com a internet e recarregue a página.'); }
