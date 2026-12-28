#!/usr/bin/env python3
"""Preços de varejo para a janela "Atualizar preços": lê as fontes públicas e grava dados/mercado.json.

Roda toda semana em .github/workflows/mercado.yml; à mão: python3 tools/mercado.py (precisa de tools/mercado-requirements.txt; no Mac, SSL_CERT_FILE com os certificados do certifi).
Os preços são do produto como é comprado, em R$ por kg. Quem passa para o alimento da TACO (casca, osso, água do cozimento) é engine/mercado.js.
Uma fonte que falha, ou um preço que parece errado, mantém o que o arquivo já tinha (com a data dele), e o programa termina com erro, para a execução aparecer como falha.

Brasil: DIEESE (13 produtos nas 27 capitais) e Deral/SEAB-PR (os demais, no Paraná). Nos outros estados, os produtos que o DIEESE não pesquisa são estimados: ver estimar().
Fora do Brasil: preço praticado lá, em R$ pelo câmbio do dia. Europa e Ásia são médias de países, cada um com o mesmo peso.
Campos de um preço: kg (R$/kg), date, e (1 = estimativa), a (1 = atacado), of (países da média).
"""
import datetime as dt, functools, html, io, json, pathlib, re, statistics, sys, urllib.parse, urllib.request
from concurrent.futures import ThreadPoolExecutor

OUT = pathlib.Path(__file__).resolve().parent.parent / 'dados' / 'mercado.json'
JUMP = .5  # uma mudança maior que esta desde a última leitura precisa ser conferida por alguém
# R$/kg: fora daqui é erro de leitura, não preço
LIMITS = {
    'arroz': (2, 45), 'farinhaTrigo': (1.5, 25), 'farinhaMilho': (2, 25), 'farinhaMandioca': (2, 35), 'fuba': (1.5, 20), 'macarrao': (3, 50), 'pao': (4, 60),
    'feijao': (3, 50), 'feijaoCarioca': (3, 30), 'feijaoPreto': (3, 30), 'graoBico': (3, 60), 'lentilha': (4, 60), 'amendoim': (6, 90), 'noz': (25, 250),
    'acucar': (1.5, 25), 'mel': (15, 150), 'cafe': (20, 250), 'sal': (.5, 15), 'manteiga': (20, 160), 'azeite': (15, 160), 'oleoSoja': (4, 30), 'oleoMilho': (6, 50), 'oleoGirassol': (4, 45),
    'leite': (2.5, 25), 'leiteDesnatado': (2.5, 25), 'leitePo': (15, 100), 'iogurte': (6, 60), 'iogurteDesnatado': (6, 60),
    'queijoFrescal': (20, 120), 'queijoPadrao': (30, 170), 'mussarela': (25, 130), 'parmesao': (50, 300), 'queijoPrato': (25, 150), 'ovo': (5, 60),
    'carne': (20, 200), 'acem': (20, 150), 'moida': (15, 150), 'alcatra': (25, 300), 'contrafile': (25, 300), 'mignon': (50, 500), 'fraldinha': (25, 300), 'costela': (12, 120),
    'porco': (8, 120), 'bisteca': (10, 130), 'lombo': (12, 140), 'pernil': (6, 90), 'presunto': (15, 220), 'linguicaPorco': (12, 120),
    'frango': (5, 60), 'peito': (7, 80), 'peitoSem': (12, 130), 'coxa': (5, 70), 'sardinha': (8, 80),
}
LIMITS |= {k: (1.5, 90) for k in ('batata tomate cebola cenoura beterraba chuchu repolho mandioca abobora abobrinha berinjela acelga aipo alhoPoro brocolis couveFlor rabanete vagem alface alfaceRomana pepino pimentao banana laranja tangerina '
                                  'limao maca pera pessego ameixa uva morango melao melancia abacate abacaxi manga caqui kiwi').split()} | {'alho': (10, 150)}
LIMITS |= {k: (.6, 90) for k in ('batata', 'cebola', 'tomate')}  # na Índia, muito baratas na safra
MESES = 'JAN FEV MAR ABR MAI JUN JUL AGO SET OUT NOV DEZ'.split()
VALE = 130  # dias: um preço mais velho que isso não é usado
LB, KG_L = .453592, {'leite': 1.03, 'oleo': .92}  # kg de uma libra; kg de um litro
OVO = 12 * .0575  # kg da dúzia de ovos grandes, 55 a 60 g cada, com casca
fim_do_mes = lambda y, m: (dt.date(y + m // 12, m % 12 + 1, 1) - dt.timedelta(days=1)).isoformat()


def get(url, body=None, kind=None, timeout=60):
    data = body if body is None or isinstance(body, bytes) else json.dumps(body).encode()
    head = {'User-Agent': 'Mozilla/5.0 (compatible; market price reader)', **({'Content-Type': kind or 'application/json'} if body else {})}
    with urllib.request.urlopen(urllib.request.Request(url, data, head), timeout=timeout) as r:
        return r.read()


# ---------- Brasil ----------
CAPITAIS = {
    'Rio Branco': 'AC', 'Maceió': 'AL', 'Macapá': 'AP', 'Manaus': 'AM', 'Salvador': 'BA', 'Fortaleza': 'CE', 'Brasília': 'DF', 'Vitória': 'ES', 'Goiânia': 'GO', 'São Luís': 'MA', 'Cuiabá': 'MT', 'Campo Grande': 'MS',
    'Belo Horizonte': 'MG', 'Belém': 'PA', 'João Pessoa': 'PB', 'Curitiba': 'PR', 'Recife': 'PE', 'Teresina': 'PI', 'Rio de Janeiro': 'RJ', 'Natal': 'RN', 'Porto Alegre': 'RS', 'Porto Velho': 'RO', 'Boa Vista': 'RR',
    'Florianópolis': 'SC', 'São Paulo': 'SP', 'Aracaju': 'SE', 'Palmas': 'TO',
}
FEIJAO_PRETO = {'PR', 'SC', 'RS', 'RJ', 'ES'}  # nos demais, carioca
MANDIOCA = set('AC AP AM PA RO RR TO AL BA CE MA PB PE PI RN SE'.split())  # farinha de mandioca; nos demais, de trigo
# Unidades da Pesquisa Nacional da Cesta Básica: por kg, menos o leite (litro), o óleo (900 ml) e a banana (dúzia: 1,2 kg da prata e 1,8 kg da nanica, aqui a média).
UNIDADE = {'leite': KG_L['leite'], 'oleoSoja': .9 * KG_L['oleo'], 'banana': 1.5}
DIEESE = {'Carne': 'carne', 'Leite': 'leite', 'Feijão': 'feijao', 'Arroz': 'arroz', 'Farinha': 'farinha', 'Batata': 'batata', 'Tomate': 'tomate', 'Pão': 'pao', 'Café': 'cafe', 'Banana': 'banana', 'Açúcar': 'acucar', 'Óleo': 'oleoSoja', 'Manteiga': 'manteiga'}


def dieese(today):
    """{estado: {produto: R$/kg}} do último mês publicado."""
    for back in (1, 2, 3):
        y, m = divmod(today.year * 12 + today.month - 1 - back, 12)
        body = urllib.parse.urlencode({'farinha': 'true', 'data': f'{m + 1:02d}{y}', 'tipoDado': 4, 'cidades': 0, 'produtos': 0}).encode()
        page = get('https://www.dieese.org.br/cesta/data', body, 'application/x-www-form-urlencoded').decode('utf-8', 'replace')
        rows = [[re.sub(r'\s+', ' ', html.unescape(re.sub(r'<[^>]+>', '', c))).strip() for c in re.findall(r'<t[hd][^>]*>(.*?)</t[hd]>', r, re.S)] for r in re.findall(r'<tr[^>]*>(.*?)</tr>', page, re.S)]
        head = next((r for r in rows if 'Carne' in r and 'Tomate' in r), None)
        out = {}
        for r in rows if head else []:
            if (uf := CAPITAIS.get(r[0] if r else '')) and len(r) == len(head):
                for name, cell in zip(head[1:], r[1:]):
                    if name in DIEESE and re.fullmatch(r'[\d.]+,\d+', cell) and (v := float(cell.replace('.', '').replace(',', '.'))) > 0:
                        k = DIEESE[name]
                        k = {'feijao': 'feijaoPreto' if uf in FEIJAO_PRETO else 'feijaoCarioca', 'farinha': 'farinhaMandioca' if uf in MANDIOCA else 'farinhaTrigo'}.get(k, k)
                        out.setdefault(uf, {})[k] = v / UNIDADE.get(k, 1)
        if len(out) >= 20:
            return out, fim_do_mes(y, m + 1)
    raise ValueError('DIEESE: nenhum mês publicado')


# nome na planilha do Paraná: produto, unidade, kg da unidade
PARANA = {
    'Arroz agulhinha branco tipo 1': ('arroz', '5 kg', 5), 'Café moído torrado': ('cafe', '500 gramas', .5), 'Far mandioca torrada': ('farinhaMandioca', 'kg', 1), 'Far milho amarela': ('farinhaMilho', 'kg', 1),
    'Farinha Trigo Especial': ('farinhaTrigo', 'kg', 1), 'Feijao cores': ('feijaoCarioca', 'kg', 1), 'Feijao preto': ('feijaoPreto', 'kg', 1), 'Fuba amarelo especial': ('fuba', 'kg', 1), 'Mandioca consumo raiz': ('mandioca', 'kg', 1),
    'Oleo refinado de milho': ('oleoMilho', '900 ml', .9 * KG_L['oleo']), 'Oleo refinado de soja': ('oleoSoja', '900 ml', .9 * KG_L['oleo']), 'Pão francês': ('pao', 'kg', 1),
    'Alface Lisa/Crespa': ('alface', 'unidade', .3),  # um pé: cerca de 300 g como é vendido
    'Alho importado': ('alho', '100 g', .1), 'Batata lisa': ('batata', 'kg', 1), 'Beterraba': ('beterraba', 'kg', 1), 'Cebola': ('cebola', 'kg', 1), 'Cenoura': ('cenoura', 'kg', 1), 'Chuchu': ('chuchu', 'kg', 1),
    'Pepino aodai - salada': ('pepino', 'kg', 1), 'Pimentao': ('pimentao', 'kg', 1), 'Repolho': ('repolho', 'kg', 1), 'Tomate': ('tomate', 'kg', 1), 'Abacate': ('abacate', 'kg', 1), 'Ameixa Vermelha': ('ameixa', 'kg', 1),
    'Banana nanica/caturra': ('banana', 'kg', 1), 'Caqui': ('caqui', 'kg', 1), 'Laranja pera': ('laranja', 'kg', 1), 'Maca nacional': ('maca', 'kg', 1), 'Moranguinho': ('morango', '250 gramas', .25), 'Pessego': ('pessego', 'kg', 1),
    'Tangerina': ('tangerina', 'kg', 1), 'Uva fina de mesa': ('uva', '500 gramas', .5), 'Car bov acem (s/osso)': ('acem', 'kg', 1), 'Car bov alcatra (s/osso)': ('alcatra', 'kg', 1), 'Car bov costela (c/osso)': ('costela', 'kg', 1),
    'Car bov coxao mole': ('carne', 'kg', 1), 'Car bov mignon (s/osso)': ('mignon', 'kg', 1), 'Car bov moida 2a.': ('moida', 'kg', 1), 'Car suina lombo (s/osso)': ('lombo', 'kg', 1), 'Car suina pernil (c/osso)': ('pernil', 'kg', 1),
    'Frango resfriado': ('frango', 'kg', 1), 'Frango coxa e sobre-coxa com osso e pele': ('coxa', 'kg', 1), 'Frango peito com osso e pele': ('peito', 'kg', 1), 'Leite em Pó - pacote': ('leitePo', '400 g', .4),
    'Leite longa vida': ('leite', 'l', KG_L['leite']), 'Manteiga extra': ('manteiga', '200 g', .2), 'Ovo tipo grande': ('ovo', 'dz', OVO), 'Queijo minas frescal': ('queijoFrescal', 'kg', 1), 'Queijo minas prens': ('queijoPadrao', 'kg', 1),
    'Queijo muçarela': ('mussarela', 'kg', 1), 'Queijo parmesao': ('parmesao', 'kg', 1), 'Queijo prato': ('queijoPrato', 'kg', 1),
}


def parana(today):
    """Deral/SEAB-PR, preços médios mensais no varejo: {produto: {kg, date}}, no mês mais novo que tiver preço (frutas fora de época ficam sem)."""
    import xlrd
    sh = xlrd.open_workbook(file_contents=get('https://www.agricultura.pr.gov.br/system/files/publico/Precos/pmvv.xls')).sheet_by_index(0)
    rows = [sh.row_values(r) for r in range(sh.nrows)]
    head = next([str(c).strip() for c in r] for r in rows if 'Unid.' in r)
    when = {i: fim_do_mes(2000 + int(m[2]), MESES.index(m[1]) + 1) for i, c in enumerate(head) if (m := re.fullmatch(r'([A-Z]{3})/(\d\d)', c)) and m[1] in MESES}
    out, vistos = {}, set()
    for r in rows:
        name, unit = re.sub(r'\s+', ' ', str(r[1])).strip(), str(r[head.index('Unid.')]).strip().lower()
        if name in PARANA and unit == PARANA[name][1]:
            vistos.add(name)
            i = next((i for i in sorted(when, key=when.get, reverse=True) if isinstance(r[i], float) and r[i] > 0), None)
            if i is not None and (today - dt.date.fromisoformat(when[i])).days <= VALE:
                out[PARANA[name][0]] = {'kg': r[i] / PARANA[name][2], 'date': when[i]}
    if missing := PARANA.keys() - vistos:
        raise ValueError(f'Paraná: não encontrados: {missing}')
    return out


def nivel(a, b, fora=()):
    """Quanto o estado a é mais caro que b: a média (geométrica) das razões dos produtos que o DIEESE pesquisa nos dois. A carne fica fora: tem diferença própria."""
    r = [a[k] / b[k] for k in a if k in b and k != 'carne' and k not in fora]
    return statistics.geometric_mean(r)


BOVINA = {'acem', 'alcatra', 'costela', 'mignon', 'moida'}


def estimar(uf, capitais, pr):
    """Os produtos que o DIEESE não pesquisa: preço do Paraná vezes a diferença de preço entre as capitais. Cortes bovinos: a diferença da carne; os demais: a raiz de nivel().
    Conferido com os preços de novembro de 2026, tirando um produto do DIEESE por vez e estimando-o pelos outros, nos 26 estados: erro médio de 14% (com nivel() inteiro ou o preço
    do Paraná como está, 15%). Açúcar e tomate são os piores, com cerca de 20%."""
    a, b = capitais[uf], capitais['PR']
    n, carne = nivel(a, b) ** .5, a['carne'] / b['carne']
    return {k: {'kg': p['kg'] * (carne if k in BOVINA else n), 'date': p['date'], 'e': 1} for k, p in pr.items() if k not in a}


def brasil(today, before, problems):
    # cada fonte por si: sem o DIEESE ficam os preços anteriores; sem o Paraná, atualizam-se só os produtos do DIEESE
    capitais, when = dieese(today)
    try:
        pr = parana(today)
    except Exception as e:
        problems.append(f'Paraná: {type(e).__name__}: {e}; ficaram os preços anteriores')
        pr = {}
    out = {}
    for uf in sorted(CAPITAIS.values()):
        if uf not in capitais or 'carne' not in capitais[uf]:
            problems.append(f'{uf}: fora da pesquisa do DIEESE; ficaram os preços anteriores')
            continue
        news = {k: {'kg': v, 'date': when} for k, v in capitais[uf].items()}
        news |= {k: p for k, p in pr.items() if k not in news} if uf == 'PR' else estimar(uf, capitais, pr) if pr else {}
        out[uf] = novos(uf, news, before.get(uf, {}), today, problems)
    return out


# ---------- fora do Brasil: preço no país, na moeda dele, por kg ----------
US = {  # Bureau of Labor Statistics, Average Price Data: série, produto, kg da unidade
    '701312': ('arroz', LB), '701111': ('farinhaTrigo', LB), '701322': ('macarrao', LB), '702111': ('pao', LB), '703112': ('moida', LB), '703213': ('acem', LB), '703511': ('carne', LB), '703613': ('alcatra', LB),
    'FD3101': ('bisteca', LB), '704312': ('presunto', LB), '706111': ('frango', LB), 'FF1101': ('peitoSem', LB), '706212': ('coxa', LB), '708111': ('ovo', 24 * LB / 16),  # dúzia de ovos grandes: 24 onças
    '709112': ('leite', 3.785 * KG_L['leite']), 'FJ4101': ('iogurte', LB / 2), 'FS1101': ('manteiga', LB), '711211': ('banana', LB), '711311': ('laranja', LB), '711412': ('limao', LB), '711415': ('morango', 12 * LB / 16),
    '712112': ('batata', LB), 'FL2101': ('alfaceRomana', LB), '712311': ('tomate', LB), '714233': ('feijao', LB), '715211': ('acucar', LB), '717311': ('cafe', LB),
}


def usa(today):
    ids, out = list(US), {}
    for part in (ids[:20], ids[20:]):  # até 25 séries por pedido
        d = json.loads(get('https://api.bls.gov/publicAPI/v1/timeseries/data/', {'seriesid': ['APU0000' + i for i in part], 'startyear': str(today.year - 1), 'endyear': str(today.year)}))
        if d['status'] != 'REQUEST_SUCCEEDED':
            raise ValueError(f"BLS: {d['message']}")
        for s in d['Results']['series']:
            key, kg = US[s['seriesID'][7:]]
            v = max(((int(x['year']), int(x['period'][1:]), float(x['value'])) for x in s['data'] if re.fullmatch(r'M(0\d|1[0-2])', x['period']) and re.fullmatch(r'[\d.]+', x['value'])), default=None)
            if v:
                out[key] = dict(kg=v[2] / kg, cur='USD', date=fim_do_mes(*v[:2]))
    return out


def china():
    """Ministério da Agricultura da China: pesquisa semanal em feiras de 500 condados, yuan por kg."""
    base = 'https://xmsyj.moa.gov.cn/jcyj/'
    link = re.search(r'href="([^"]+)"[^>]*title=[\'"][^\'"]*畜产品和饲料集贸市场价格情况', get(base).decode('utf-8'))[1]
    text = re.sub(r'<[^>]+>|\s+', '', get(urllib.parse.urljoin(base, link)).decode('utf-8'))
    y, m = map(int, re.search(r't(\d{4})(\d\d)\d\d_', link).groups())
    mo, d = map(int, re.search(r'采集日为(\d+)月(\d+)日', text).groups())
    date = dt.date(y - (mo > m), mo, d).isoformat()
    return {k: dict(kg=float(re.search(name + r'平均价格([\d.]+)元/公斤', text)[1]), cur='CNY', date=date) for k, name in (('porco', '全国猪肉'), ('ovo', '全国鸡蛋'), ('frango', '全国鸡肉'), ('carne', '全国牛肉'))}


ESPANHA = {  # painel de consumo dos domicílios (MAPA): nome, produto, kg da unidade. Um nome repetido vale na primeira vez: a do produto fresco.
    'T.HUEVOS KGS': ('ovo', 1), 'CARNE VACUNO': ('carne', 1), 'POLLO ENTERO': ('frango', 1), 'POLLO FILETES': ('peitoSem', 1), 'CARNE CERDO': ('porco', 1), 'SALCHICHAS FRESCAS': ('linguicaPorco', 1), 'JAMON COCIDO': ('presunto', 1),
    'SARDINAS FRESCAS': ('sardinha', 1), 'LECHE ENTERA': ('leite', KG_L['leite']), 'LECHE DESNATADA': ('leiteDesnatado', KG_L['leite']), 'YOGUR NATURAL': ('iogurte', 1), 'YOGUR DESNATADO': ('iogurteDesnatado', 1),
    'MANTEQ.ENV.NORMAL': ('manteiga', 1), 'QUESO FRESCO': ('queijoFrescal', 1), 'PAN FRESCO NORMAL': ('pao', 1), 'HARINAS Y SEMOLAS': ('farinhaTrigo', 1), 'LARGO': ('arroz', 1), 'PASTA ALIM.SECA': ('macarrao', 1), 'AZUCAR': ('acucar', 1),
    'LEGUMBRES SECAS': ('feijao', 1), 'LENTEJAS SECAS': ('lentilha', 1), 'A.O VIRGEN EXTRA': ('azeite', KG_L['oleo']), 'ACEITE DE GIRASOL': ('oleoGirassol', KG_L['oleo']), 'ACEITE DE MAIZ': ('oleoMilho', KG_L['oleo']),
    'PATATAS FRESCAS': ('batata', 1), 'TOMATES': ('tomate', 1), 'CEBOLLAS': ('cebola', 1), 'AJOS': ('alho', 1), 'COLES': ('repolho', 1), 'PEPINOS': ('pepino', 1), 'PIMIENTOS': ('pimentao', 1), 'LECHUGA/ESC./ENDIVIA': ('alface', 1),
    'ACELGA': ('acelga', 1), 'BERENJENAS': ('berinjela', 1), 'ZANAHORIAS': ('cenoura', 1), 'CALABACINES': ('abobrinha', 1), 'BROCOLI': ('brocolis', 1), 'APIO': ('aipo', 1), 'COLIFLOR': ('couveFlor', 1), 'PUERRO': ('alhoPoro', 1),
    'CALABAZA': ('abobora', 1), 'RABANOS/RABANITOS': ('rabanete', 1), 'JUDIAS VERDES': ('vagem', 1), 'NARANJAS': ('laranja', 1), 'MANDARINAS': ('tangerina', 1), 'LIMONES': ('limao', 1), 'PLATANOS': ('banana', 1), 'MANZANAS': ('maca', 1),
    'PERAS': ('pera', 1), 'MELOCOTONES': ('pessego', 1), 'FRESAS/FRESON': ('morango', 1), 'MELON': ('melao', 1), 'SANDIA': ('melancia', 1), 'CIRUELAS': ('ameixa', 1), 'UVAS': ('uva', 1), 'KIWI': ('kiwi', 1), 'AGUACATE': ('abacate', 1),
    'PIÑA': ('abacaxi', 1), 'MANGO': ('manga', 1), 'CAQUI': ('caqui', 1), 'MIEL': ('mel', 1), 'CACAHUETE SIN CASC.': ('amendoim', 1), 'NUECES SIN CASCARA': ('noz', 1), 'CAFE G. O M.NATURAL': ('cafe', 1), 'SAL': ('sal', 1),
}


def espanha():
    import openpyxl
    page = 'https://www.mapa.gob.es/es/alimentacion/temas/consumo-tendencias/panel-de-consumo-alimentario/series-anuales/'
    links = re.findall(r'href="([^"]*/(20\d\d)[a-z]{3}-datos-mensuales-panel-consumo-hogares-ccaa[^"]*\.xlsx)"', get(page).decode('utf-8', 'replace'))
    link = max(links, key=lambda x: x[1])[0]  # o arquivo do ano mais novo
    book = openpyxl.load_workbook(io.BytesIO(get(urllib.parse.urljoin(page, html.unescape(link)), timeout=120)), read_only=True)
    es = 'enero febrero marzo abril mayo junio julio agosto septiembre octubre noviembre diciembre'.split()
    mes, year = book.sheetnames[-1].lower().split()
    date, out = fim_do_mes(int(year), es.index(mes) + 1), {}
    for r in book.worksheets[-1].iter_rows(max_col=5, values_only=True):
        if (name := str(r[0] or '').strip()) in ESPANHA and isinstance(r[4], (int, float)) and r[4] > 0:
            key, kg = ESPANHA[name]
            out.setdefault(key, dict(kg=r[4] / kg, cur='EUR', date=date))
    if len(out) < 40:
        raise ValueError(f'MAPA: só {len(out)} produtos')
    return out


FRANCA = {  # INSEE, preços médios ao consumidor, por kg: série, produto
    '000641429': 'tomate', '000442423': 'pao', '000641369': 'pera', '000641428': 'alhoPoro', '000442434': 'alcatra', '000442433': 'contrafile', '000442432': 'mignon', '000442436': 'fraldinha', '000641427': 'cebola', '000442450': 'bisteca',
    '000442448': 'lombo', '000641422': 'cenoura', '000641359': 'vagem', '010596274': 'pimentao', '000641434': 'limao', '000641367': 'maca', '000849397': 'presunto', '000641360': 'batata', '000641432': 'banana', '000641425': 'abobrinha',
    '000641365': 'laranja', '000641435': 'tangerina',
}


def franca():
    t, out = get('https://bdm.insee.fr/series/sdmx/data/IPC-PM-2015?lastNObservations=1').decode('utf-8'), {}
    for tag, y, m, v in re.findall(r'<Series ([^>]*)>\s*<Obs TIME_PERIOD="(\d{4})-(\d\d)" OBS_VALUE="([\d.]+)"', t):
        i = re.search(r'IDBANK="(\d+)"', tag)[1]
        if i in FRANCA and 'SERIE_ARRETEE="TRUE"' not in tag.upper():
            if '1 kg' not in tag:
                raise ValueError(f'INSEE {i}: a unidade mudou')
            out[FRANCA[i]] = dict(kg=float(v), cur='EUR', date=fim_do_mes(int(y), int(m)))
    if len(out) < 12:
        raise ValueError(f'INSEE: só {list(out)}')
    return out


FAO = {  # FAO, Food Price Monitoring and Analysis: país, produto, kg da unidade, moeda
    '138b324c-2477-4daa-8842-1031ace58339': ('GB', 'banana', 1, 'GBP'), '16cbc4f6-c682-4079-afc1-8e8066e363d8': ('GB', 'farinhaTrigo', 1.5, 'GBP'), '9e95815d-eafd-4087-984c-c6774f1f24c5': ('GB', 'leite', 1.136 * KG_L['leite'], 'GBP'),
    '27806adb-263d-4ad3-a6a9-cb264418aa0e': ('CN', 'arroz', 1000, 'CNY'), '57f2a53b-014c-480a-af21-d14000ed40c4': ('CN', 'farinhaTrigo', 1000, 'CNY'),  # atacado
    '6d75df6b-51b5-4050-9395-4792482566a7': ('ID', 'frango', 1, 'IDR'), '7819292a-caeb-4e2b-8d8a-2fbf4eeadd02': ('ID', 'farinhaTrigo', 1, 'IDR'), 'ac746283-b11b-40c6-98de-d51dd9d3aacd': ('ID', 'acucar', 1, 'IDR'),
    'c5158ab2-4b64-4eae-a639-2a1bfad06b18': ('ID', 'ovo', 1, 'IDR'), 'e8830e09-cde2-46ae-8fd7-916a1982b0e1': ('ID', 'arroz', 1, 'IDR'),
    '1b31c7ac-682d-4726-a0d4-eeebd681c426': ('IN', 'acucar', 1, 'INR'), '29686f1d-c421-4ddd-99b4-ef96f169a5db': ('IN', 'graoBico', 1, 'INR'), '43ac28e5-2717-4173-8d19-13b90ff5dbe6': ('IN', 'leite', KG_L['leite'], 'INR'),
    '4b785aed-9c9b-42cb-8f09-e748401c5326': ('IN', 'batata', 1, 'INR'), '5c8bca69-bf64-4b16-9444-bebbeac26609': ('IN', 'cebola', 1, 'INR'), '977ade59-caaa-428f-8ef8-22e7b895b38f': ('IN', 'arroz', 1, 'INR'),
    'c40fcf83-4dcd-4ef2-823b-a7dbd34caa21': ('IN', 'farinhaTrigo', 1, 'INR'), '6ef80d32-c948-4132-9a7b-f8dc61cc6a5d': ('JP', 'repolho', 1, 'JPY'), '60c947ca-cf9b-4ac6-8984-1d2ce9b73716': ('JP', 'batata', 1, 'JPY'),
    '2b7452ea-013b-43d4-8185-a9392da6304b': ('JP', 'leite', KG_L['leite'], 'JPY'), '78a3c8e6-1bd4-4967-b04e-5646d8186d70': ('JP', 'arroz', 5, 'JPY'), 'd5508bfd-a89f-4fa2-9fac-ed8a66c49eee': ('JP', 'farinhaTrigo', 1, 'JPY'),
    'f6fddbc6-98e1-4624-844e-20dd4ac01d2f': ('JP', 'acucar', 1, 'JPY'), 'a904ce0d-da4d-45fe-a0ce-f7381120e076': ('PH', 'arroz', 1, 'PHP'), 'c2cf60d2-3c2f-4050-9224-49f66951f8b1': ('PH', 'porco', 1, 'PHP'),
    'e36b5527-257a-43fd-a63d-39f0ce738dcd': ('KR', 'arroz', 20, 'KRW'),
}


def fao():
    """{país: {produto: preço}}. O site recusa muitos pedidos ao mesmo tempo: quatro por vez."""
    def one(uuid):
        country, key, kg, cur = FAO[uuid]
        x = max((p for p in json.loads(get(f'https://fpma.fao.org/giews/v4/global/price_module/api/v1/FpmaSeriePrice/{uuid}/'))['datapoints'] if p['price_value']), key=lambda p: (p['date'], p['periodicity'] == 'weekly'))
        date = fim_do_mes(*map(int, x['date'].split('-')[:2])) if x['periodicity'] == 'monthly' else x['date']
        return country, key, dict(kg=x['price_value'] / kg, cur=cur, date=date, **({'a': 1} if country == 'CN' else {}))
    out, errors = {}, []
    with ThreadPoolExecutor(4) as pool:
        for uuid, job in [(u, pool.submit(one, u)) for u in FAO]:
            try:
                country, key, p = job.result()
                out.setdefault(country, {})[key] = p
            except Exception as e:
                errors.append(f'FAO {FAO[uuid][:2]}: {type(e).__name__}: {e}')
    return out, errors


def cambio():
    fx = json.loads(get('https://api.frankfurter.dev/v1/latest?base=USD&symbols=BRL,CNY,EUR,GBP,JPY,IDR,INR,KRW,PHP'))
    brl = {'USD': fx['rates']['BRL'], **{c: fx['rates']['BRL'] / r for c, r in fx['rates'].items() if c != 'BRL'}}
    if not (3 < brl['USD'] < 10 and .4 < brl['CNY'] < 1.6 and 3 < brl['EUR'] < 12):
        raise ValueError(f'câmbio: {fx}')
    return brl, fx['date']


PAISES = {'US': ['US'], 'CN': ['CN'], 'EU': ['ES', 'FR', 'GB'], 'AS': ['CN', 'JP', 'KR', 'ID', 'IN', 'PH']}


def mundo(today, before, problems):
    brl, when = cambio()
    done = {}
    with ThreadPoolExecutor() as pool:
        jobs = {'US': pool.submit(usa, today), 'CN': pool.submit(china), 'ES': pool.submit(espanha), 'FR': pool.submit(franca), 'FAO': pool.submit(fao)}
    for name, job in jobs.items():
        try:
            if name == 'FAO':
                news, errors = job.result()
                problems += errors
                for c, p in news.items():
                    done[c] = {**p, **done.get(c, {})}
            else:
                done[name] = {**done.get(name, {}), **job.result()}
        except Exception as e:
            problems.append(f'{name}: {type(e).__name__}: {e}; ficaram os preços anteriores')
    # em cada país: os preços na moeda dele, conferidos em reais contra os anteriores
    paises = {}
    for c in sorted({x for l in PAISES.values() for x in l}):
        old = {k: {**p, 'kg': p['kg'] * brl[p['cur']]} for k, p in before.get('paises', {}).get(c, {}).items()}
        ok = novos(c, {k: {**p, 'kg': p['kg'] * brl[p['cur']]} for k, p in done.get(c, {}).items()}, old, today, problems)
        paises[c] = {k: {**p, 'kg': float(f"{p['kg'] / brl[p['cur']]:.5g}")} for k, p in ok.items()}
    regions = {}
    for r, list_ in PAISES.items():
        out = {}
        for k in LIMITS:
            of = {c: paises[c][k] for c in list_ if k in paises[c]}
            if of:
                out[k] = {'kg': round(sum(p['kg'] * brl[p['cur']] for p in of.values()) / len(of), 2), 'date': min(p['date'] for p in of.values()), **({'of': list(of)} if len(list_) > 1 else {}), **({'a': 1} if any('a' in p for p in of.values()) else {})}
        regions[r] = out
    return {'dollar': round(brl['USD'], 2), 'fx': when, 'regions': regions, 'paises': paises}


def novos(where, news, old, today, problems):
    out = dict(old)
    for k, p in news.items():
        q, (lo, hi), why = old.get(k), LIMITS[k], None
        if not lo <= p['kg'] <= hi:
            why = f"{p['kg']:.2f} R$/kg está fora de {lo} a {hi}"
        elif p['date'] > (today + dt.timedelta(days=31)).isoformat():  # o mês corrente é datado pelo último dia
            why = f"data {p['date']} no futuro"
        elif q and p['date'] < q['date'] and 'e' not in q:
            why = f"data {p['date']} mais velha que a anterior, {q['date']}"
        # depois de muito tempo os preços podem mesmo ter mudado: só se compara leitura recente
        elif q and (dt.date.fromisoformat(p['date']) - dt.date.fromisoformat(q['date'])).days <= 45 and abs(p['kg'] / q['kg'] - 1) > JUMP:
            why = f"passou de {q['kg']:.2f} para {p['kg']:.2f} R$/kg"
        if why:
            problems.append(f'{where} {k}: {why}; ficou o preço anterior' if q else f'{where} {k}: {why}; ficou sem preço')
        else:
            out[k] = {**p, 'kg': round(p['kg'], 2)}
    return {k: p for k, p in out.items() if (today - dt.date.fromisoformat(p['date'])).days <= VALE}


def main():
    today, problems = dt.date.today(), []
    file = json.loads(OUT.read_text('utf-8')) if OUT.exists() else {}
    states, world = file.get('states', {}), file.get('world', {})
    with ThreadPoolExecutor() as pool:
        br, wd = pool.submit(brasil, today, states, problems), pool.submit(mundo, today, world, problems)
    for name, job in (('Brasil', br), ('mundo', wd)):
        try:
            if name == 'Brasil':
                states = {**states, **job.result()}
            else:
                world = job.result()
        except Exception as e:
            problems.append(f'{name}: {type(e).__name__}: {e}; ficaram os preços anteriores')
    OUT.parent.mkdir(exist_ok=True)
    line = lambda d: '{\n' + ',\n'.join(f'  {json.dumps(k)}: {json.dumps(v, ensure_ascii=False, separators=(",", ":"))}' for k, v in d.items()) + '\n }'
    OUT.write_text(f'{{\n "checked": "{today.isoformat()}",\n "states": {line(states)},\n "world": {line(world)}\n}}\n', 'utf-8')
    json.loads(OUT.read_text('utf-8'))
    for name, prices in [*states.items(), *world.get('regions', {}).items()]:
        print(name, len(prices), ', '.join(f"{k} {p['kg']}{'e' if 'e' in p else ''}{'/' + '+'.join(p['of']) if 'of' in p else ''}" for k, p in prices.items()) if name in ('PR', 'SP', 'US', 'CN', 'EU', 'AS') else '')
    for p in problems:
        print(f'::error::{p}')
    return 1 if problems else 0


if __name__ == '__main__':
    sys.exit(main())
