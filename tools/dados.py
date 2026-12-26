"""Grava engine/alimentos.json a partir do arquivo oficial da TACO, 4a edicao (NEPA/Unicamp, 2011).
Uso: python3 -I tools/dados.py Taco-4a-Edicao.xlsx
Valores por 100 g. Tr (traco) e NA (nao se aplica) viram 0; em branco ou * (sem analise) vira null."""
import json, sys, os, openpyxl
w = openpyxl.load_workbook(sys.argv[1], data_only=True)
CMV = ['agua','kcal','kj','prot','lip','col','carb','fibra','cinzas','ca','mg',None,'mn','p','fe','na','k','cu','zn','retinol','re','rae','b1','b2','b6','b3','c']
AG = ['sat','mono','poli','c12','c14','c16','c18','c20','c22','c24',None,'c14_1','c16_1','c18_1','c20_1','la','ala','c20_4','epa','c22_5','dha','t18_1','t18_2']
AA = ['trp','thr','ile','leu','lys','met','cys','phe','tyr',None,'val','arg','his','ala_','asp','glu','gly','pro','ser']  # g na TACO, mg aqui
NOMES = {472: 'Cana, aguardente', 474: 'Cerveja, pilsen', 540: 'Feijoada'}  # chamadas de rodape no arquivo oficial
estranhos = set()
def num(v):
    if isinstance(v, (int, float)): return max(0, float(f'{v:.8g}'))  # carboidrato por diferenca pode sair negativo
    s = str(v or '').strip()
    if s in ('Tr', 'NA'): return 0
    if s in ('', '*'): return None
    estranhos.add(s); return float(s.strip(',').replace(',', '.'))
foods, grupos, g = {}, [], None
for sh, cols, f in (('CMVCol taco3', CMV, 1), ('AGtaco3', AG, 1), ('Aminoácidos TACO3', AA, 1000)):
    for r in w[sh].iter_rows(min_row=4, values_only=True):
        n = str(r[0] or '').strip()
        if not n.isdigit():
            if sh == 'CMVCol taco3' and n and n != 'Alimento' and 'mero' not in n: g = n
            continue
        n = int(n)
        if sh == 'CMVCol taco3' and g not in grupos: grupos.append(g)
        if sh == 'CMVCol taco3': foods[n] = {'n': n, 'nome': NOMES.get(n, ' '.join(r[1].split())), 'g': grupos.index(g)}
        for i, c in enumerate(cols):
            if c:
                v = num(r[2 + i]); foods[n][c] = None if v is None else round(v * f, 7)
chaves = [c for c in CMV + AG + AA if c]
out = {'grupos': grupos, 'chaves': chaves, 'alimentos': [[a['n'], a['nome'], a['g'], *[a.get(c) for c in chaves]] for a in foods.values()]}
p = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'engine', 'alimentos.json')
json.dump(out, open(p, 'w', encoding='utf8'), ensure_ascii=False, separators=(',', ':'))
print(len(foods), 'alimentos;', len(chaves), 'componentes; textos convertidos:', estranhos)
