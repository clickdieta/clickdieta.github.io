// Em segundo plano: as contas que refazem a dieta muitas vezes (curvas, família e arredondamento), com um motor só delas. A página não trava enquanto isso.
import loadHighs from '../vendor/highs.mjs';
import { lerAlimentos } from '../engine/dieta.js';
import { lerDesvios } from '../engine/zscore.js';
import { dieta, gramas, arredondar } from '../engine/problema.js';
import { nota } from '../engine/iqd.js';
import * as curvas from '../engine/curvas.js';

const url = (p) => new URL(p, import.meta.url).href;
let F, D, highs, inteiro = false;
const ligar = async (todo) => { inteiro = todo; highs = await loadHighs({ locateFile: () => url(todo ? '../vendor/highs.wasm' : '../vendor/highs-lite.wasm?v=1') }); };
const FAZ = {
  qualidade: (P) => curvas.qualidade(highs, F, D, P),
  exigencia: (P, c) => curvas.exigencia(highs, F, D, P, c),
  preco: (P, n) => curvas.preco(highs, F, D, P, n, P.risco.modo === 'feed' ? 110 : 260),
  idade: (P, a) => curvas.idades(highs, F, D, P, a),
  arredondar: (P) => arredondar(highs, F, D, P),
  familia: (L) => L.map((P) => { const d = dieta(highs, F, D, P); return { bom: d.bom, caro: !!d.r.caro, custo: d.r.custo, nota: nota(d.usar, d.r.x, F).total, kcal: d.r.T.kcal, prot: d.r.T.prot, x: gramas(d) }; }),
};
let fila = Promise.resolve();
onmessage = ({ data: { id, tipo, P, a } }) => { fila = fila.then(async () => {
  try {
    F ??= lerAlimentos(await (await fetch(url('../engine/alimentos.json'))).json());
    if ([P].flat().some((p) => p.risco.modo !== 'none')) D ??= lerDesvios(await import('../engine/desvios.js'));
    if (tipo === 'arredondar' && !inteiro) await ligar(true); // números inteiros: só o motor completo tem
    let r; for (let vez = 0; ; vez++) { // depois de milhares de contas a memória do motor acaba: um novo refaz a conta. O segundo já é o motor inteiro
      if (!highs) await ligar(inteiro || vez > 0);
      try { r = FAZ[tipo](P, a); break; } catch (err) { highs = null; if (vez === 2) throw err; }
    }
    postMessage({ id, r });
  } catch (err) { console.error(err); postMessage({ id, erro: String(err) }); }
}); };
