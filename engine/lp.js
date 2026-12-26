// Entrega o problema ao HiGHS já em números. Ele também lê o texto, mas levava mais tempo lendo do que resolvendo.
// As colunas entram na ordem em que o texto cita cada variável, e os valores de cada coluna na ordem das linhas: o HiGHS
// recebe o mesmo problema e dá a mesma resposta, até a última casa. Lê só o formato que dieta.js e iqd.js escrevem; o que
// fugir dele devolve null, e o texto vai direto ao HiGHS.
const INF = Infinity, numero = /^[\d.]/;
export function lerLP(texto) {
  const L = texto.split('\n'), lugar = new Map(), cols = [], cost = [], lo = [], hi = [], linha = [], valor = [], rows = [], rowLo = [], rowHi = [];
  const col = (n) => { let j = lugar.get(n); if (j === undefined) { lugar.set(n, (j = cols.length)); cols.push(n); cost.push(0); lo.push(0); hi.push(INF); linha.push([]); valor.push([]); } return j; };
  // soma de termos a partir da posição k: devolve onde parou
  const termos = (p, k, guarda) => {
    let s = 1, c = 1;
    for (; k < p.length; k++) {
      const w = p[k]; if (!w) continue;
      if (w === '+') { s = 1; c = 1; } else if (w === '-') { s = -1; c = 1; } else if (w === '>=' || w === '<=' || w === '=') return k;
      else if (numero.test(w)) c = +w; else { guarda(col(w), s * c); s = 1; c = 1; }
    }
    return k;
  };
  if (L[2] !== 'Subject To') return null;
  let certo = true, i = 3; const z = L[1].trim().split(' '); termos(z, 1, (j, c) => { if (cost[j]) certo = false; cost[j] = c; });
  for (; i < L.length && L[i] !== 'Bounds'; i++) {
    const p = L[i].trim().split(' '), r = rows.length;
    const k = termos(p, 1, (j, c) => { const v = linha[j]; if (v[v.length - 1] === r) certo = false; if (c) { v.push(r); valor[j].push(c); } });
    const b = Number(p[k + 1]); if (k + 2 !== p.length || !Number.isFinite(b)) return null;
    rows.push(p[0].slice(0, -1)); rowLo.push(p[k] === '<=' ? -INF : b); rowHi.push(p[k] === '>=' ? INF : b);
  }
  for (i++; i < L.length && L[i] !== 'End'; i++) {
    const p = L[i].trim().split(' ');
    if (p.length === 5 && p[1] === '<=' && p[3] === '<=') { const j = col(p[2]); lo[j] = +p[0]; hi[j] = +p[4]; if (!Number.isFinite(lo[j]) || !Number.isFinite(hi[j])) return null; }
    else if (p.length === 2 && p[1] === 'free') { const j = col(p[0]); lo[j] = -INF; hi[j] = INF; }
    else if (p.length === 3 && p[1] === '>=') lo[col(p[0])] = +p[2];
    else if (p.length === 3 && p[1] === '=') { const j = col(p[0]); lo[j] = hi[j] = +p[2]; } else return null;
  }
  if (!certo) return null;
  const start = []; let n = 0; for (const v of linha) { start.push(n); n += v.length; }
  return { sense: L[0] === 'Maximize' ? -1 : 1, cost, lo, hi, rowLo, rowHi, start, index: linha.flat(), value: valor.flat(), cols, rows };
}
