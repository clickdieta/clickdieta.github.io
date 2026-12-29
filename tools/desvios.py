"""Desvios padrão da composição dos alimentos: escreve engine/desvios.js.

  python3 -I tools/desvios.py PASTA_SR_LEGACY PASTA_FOUNDATION_FOODS

PASTA_SR_LEGACY: SR-Leg_ASC.zip aberto (USDA, SR Legacy, 2018, CC0, https://doi.org/10.15482/USDA.ADC/1529216).
PASTA_FOUNDATION_FOODS: FoodData_Central_foundation_food_csv_2026-10-29.zip aberto (USDA FoodData Central, domínio público).

O que fica guardado é o coeficiente de variação (CV, em %); o desvio padrão é ele vezes o valor da TACO.
- SR Legacy traz o erro padrão da média: desvio = erro × raiz(n). Só entram valores analíticos com n >= 5 e, quando informados, 4 ou mais graus
  de liberdade. Fica fora o que seria impossível diante do mínimo e do máximo publicados.
- Foundation Foods traz cada amostra: desvio entre as amostras, com 5 ou mais.
- CV acima de 100% fica fora: são quantidades perto de zero, em que o CV não informa nada.
- Cada família da TACO junta os alimentos do USDA que lhe correspondem: CV combinado, ponderado pelos graus de liberdade (até 29 por alimento).
- O que a família não tem vem da mediana dos CV do grupo de alimentos. Aminoácidos usam o da proteína, e ácidos graxos, o dos lipídeos.
- Os estudos brasileiros (BR) valem mais que o USDA nos alimentos e nutrientes que cobrem.
Energia, carboidrato e sódio ficam na média no cálculo (engine/zscore.js) e não entram aqui. A TACO publica só médias. A TBCA (USP) não permite reproduzir o conteúdo e não foi usada.
"""
import collections, csv, json, math, os, re, statistics as S, sys

SR, FF = sys.argv[1:3]
AQUI = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
NBR = {'203': 'prot', '202': 'prot', '204': 'lip', '291': 'fibra', '301': 'ca', '303': 'fe', '304': 'mg', '305': 'p', '306': 'k', '309': 'zn', '312': 'cu', '315': 'mn', '320': 'rae', '319': 'retinol', '321': 'bcar', '401': 'c', '404': 'b1', '405': 'b2', '406': 'b3', '415': 'b6', '601': 'col', '606': 'sat', '645': 'mono', '646': 'poli', '618': 'la', '675': 'la', '619': 'ala', '851': 'ala', '501': 'trp', '502': 'thr', '503': 'ile', '504': 'leu', '505': 'lys', '506': 'met', '507': 'cys', '508': 'phe', '509': 'tyr', '510': 'val', '511': 'arg', '512': 'his', '513': 'ala_', '514': 'asp', '515': 'glu', '516': 'gly', '517': 'pro', '518': 'ser'}
AMINO = 'trp thr ile leu lys met cys phe tyr val arg his ala_ asp glu gly pro ser'.split()
NUTS = 'prot lip fibra ca mg p fe k cu zn mn rae retinol c b1 b2 b3 b6 la ala col sat mono poli'.split() + AMINO


def usda():
    rd = lambda n: [[c.strip('~') for c in l.rstrip('\r\n').split('^')] for l in open(os.path.join(SR, n), encoding='latin1')]
    grupo = {r[0]: r[1] for r in rd('FD_GROUP.txt')}
    out = {r[0]: {'d': r[2], 'g': grupo[r[1]], 'cv': {}} for r in rd('FOOD_DES.txt')}
    for r in rd('NUT_DATA.txt'):
        k = NBR.get(r[1])
        try: v, n, se = float(r[2]), float(r[3]), float(r[4])
        except ValueError: continue
        if not k or n < 5 or v <= 0 or se <= 0 or r[5] not in ('1', '12', '6') or (r[12] and float(r[12]) < 4): continue
        sd = se * math.sqrt(n)
        if r[10] and r[11] and sd > (float(r[11]) - float(r[10])) / 2 * math.sqrt(n / (n - 1)) * 1.02: continue
        if sd / v <= 1: out[r[0]]['cv'].setdefault(k, (sd / v, int(n)))
    R = lambda n: csv.DictReader(open(os.path.join(FF, n), encoding='utf8'))
    nome = {r['fdc_id']: r['description'] for r in R('food.csv')}
    ids = [r['fdc_id'] for r in R('foundation_food.csv')]
    nbr = {r['id']: NBR.get(r['nutrient_nbr'].split('.')[0]) for r in R('nutrient.csv')}
    prot = {i for i, r in nbr.items() if r == 'prot'}
    entrada, sub, val = collections.defaultdict(list), collections.defaultdict(list), collections.defaultdict(lambda: collections.defaultdict(list))
    for r in R('input_food.csv'): entrada[r['fdc_id']].append(r['fdc_of_input_food'])
    for r in R('sub_sample_food.csv'): sub[r['fdc_id_of_sample_food']].append(r['fdc_id'])
    for r in R('food_nutrient.csv'):
        if r['amount'] and nbr.get(r['nutrient_id']): val[r['fdc_id']][r['nutrient_id']].append(float(r['amount']))
    for i in ids:
        ac = collections.defaultdict(list)
        for s in entrada[i]:
            loc = collections.defaultdict(list)
            for x in [s] + sub[s]:
                for n, v in val[x].items(): loc[n] += v
            for n, v in loc.items(): ac[n].append(S.mean(v))
        cv = {}
        for n, v in sorted(ac.items(), key=lambda q: -len(q[1])):
            if len(v) >= 5 and S.mean(v) > 0 and 0 < S.stdev(v) <= S.mean(v): cv.setdefault(nbr[n], (S.stdev(v) / S.mean(v), len(v)))
        if cv: out['F' + i] = {'d': nome[i], 'g': 'FF', 'cv': cv}
    for x in out.values(): # vitamina A: nos vegetais, a variação é a do betacaroteno; nos animais, a do retinol
        a = x['cv'].get('rae') or x['cv'].get('retinol') or x['cv'].get('bcar'); x['cv'].pop('bcar', None)
        if a: x['cv']['rae'] = a
    return out


FOLHAS = r'^(Lettuce|Spinach(, raw|, baby|, mature)|Kale(, raw|, cooked)|Collards|Mustard greens|Turnip greens, (raw|frozen)|Beet greens|Arugula|Amaranth leaves|Broccoli, leaves|Cabbage, (bok|napa))'
PEIXE = r'^Fish, (cod|haddock|pollock|whiting|cusk|halibut|ocean perch|seatrout|pompano|mullet|swordfish|catfish|carp|tilapia|trout|bass|snapper|flatfish).*raw'
# família: números na TACO, alimentos do USDA que lhe correspondem
FAM = {
    'arrozint': ('1-2', r'^Rice, brown'), 'arroz': ('3-6', r'^Rice, white, (long|medium|short).*unenriched'), 'aveia': ('7', r'^(Oats|Cereals, oats, regular and quick, unen|Flour, oat)'),
    'biscdoce': ('8-12', r'^Cookies, (?!.*dough)'), 'biscsal': ('13', r'^Crackers, (saltines|standard)'), 'bolo': ('14-18', r'^Cake, '), 'milhoseco': ('19 21-22 28 33 42-43 62 533-534', r'^(Cornmeal|Hominy|Corn flour|Flour, corn)'),
    'milhoverde': ('20 29-30 44-45 47', r'^Corn, sweet'), 'cereal': ('23-26 36 46', r'^Cereals'), 'farinhaarroz': ('27 31', r'^Flour, rice|^Rice flour'), 'centeio': ('32', r'^(Rye|Flour, rye)'), 'rosca': ('34', r'^Bread, crumbs'),
    'trigo': ('35', r'^(Wheat flour, white|Flour, wheat, all|Flour, bread)'), 'massa': ('37-38 40 59-60', r'^(Pasta, (dry|cooked|whole)|Macaroni, (veg|cooked|dry)|Spaghetti, protein)'), 'massaovo': ('41', r'^Noodles, egg'), 'instantaneo': ('39', r'^Soup, ramen'),
    'pao': ('48-49 51', r'^(Bread|Rolls)'), 'paogluten': ('50', r'^Bread, protein'), 'paoint': ('52', r'^Bread, (whole|100% whole|wheat)'), 'paobranco': ('53-54', r'^(Bread, (french|white)|Rolls, (french|hard|hamb))'), 'torrada': ('63', r'^Crackers, (melba|rusk)'), 'pipoca': ('61', r'^Snacks, popcorn, oil'),
    'abobora': ('64-69', r'^(Squash, (winter|pie)|Pumpkin, canned, without)'), 'abobrinha': ('70-73 112-113', r'^Squash, summer'), 'folha': ('74-75 81 84-85 104-106 111 133 152-153 155-156', FOLHAS), 'aipo': ('76', r'^Celery'), 'alface': ('77-80', r'^Lettuce'), 'alho': ('82', r'^Garlic, raw'), 'cebolinha': ('83 108', r'^(Leeks|Green onion|Onions, (spring|young))'),
    'baroa': ('86-87', r'^(Parsnips|Carrots, (raw|mature|baby))'), 'batatadoce': ('88-89', r'^Sweet potato'), 'chips': ('90', r'^Snacks, potato chips'), 'batata': ('91-92 94 136', r'^Potatoes, (?!french|frozen|hash|mashed|raw, skin|baked, skin|scall|au gr|o.brien|.*skin, without|canned)'), 'batatafrita': ('93', r'^Potatoes, french'), 'berinjela': ('95-96 127', r'^Eggplant'), 'beterraba': ('97-98', r'^Beets, (raw|cooked|canned, (reg|no))'),
    'raiz': ('102-103 126 129-130 132', r'^(Yam|Sweet potato, (cooked|raw)|Taro|Flour, cassava|Cassava)'), 'mandioca': ('99 121-124 131 146', r'^(Flour, cassava|Cassava)'), 'brocolis': ('100-101', r'^Broccoli'), 'cebola': ('107', r'^Onions, (raw|red|yellow|white|sweet)'), 'cenoura': ('109-110', r'^Carrots'), 'ervaseca': ('114', r'^Spices, (coriander leaf|marjoram|parsley|basil)'),
    'couve': ('115-116', r'^(Kale|Collards)'), 'couveflor': ('117-118', r'^Cauliflower'), 'espinafre': ('119-120', r'^Spinach'), 'broto': ('125', r'^(Mung beans|Soybeans|Alfalfa|Lentils).*sprouted'), 'pepino': ('134 142', r'^Cucumber'), 'mostarda': ('135', r'^(Mustard greens|Turnip greens|Kale|Collards)'), 'nabo': ('137 148', r'^(Turnips|Radishes|Rutabaga)'), 'palmito': ('138-139', r'^(Bamboo shoots|Asparagus, canned|Hearts of palm)'),
    'pimentao': ('143-145', r'^Peppers, (sweet|bell)'), 'quiabo': ('147', r'^Okra'), 'repolho': ('149-151', r'^Cabbage, (?!bok|napa|chinese)'), 'legumes': ('154', r'^(Vegetables, mixed|Peas and carrots)'), 'tomate': ('157 161', r'^Tomato(es, (red, ripe, raw|grape|green, raw)|, roma)'), 'tomateind': ('158-160', r'^Tomato(, (sauce|paste|puree)| products, canned, (paste|puree|sauce))'), 'vagem': ('162', r'^Beans, snap'),
    'abacate': ('163', r'^Avocado'), 'abacaxi': ('164-165', r'^Pineapple'), 'ameixa': ('171-173', r'^Plums'), 'pinha': ('174 201-202 246', r'^(Sugar-apples|Pawpaw|Soursop)'), 'banana': ('175-182', r'^(Bananas|Plantains)'), 'figo': ('194-195', r'^Figs'), 'kiwi': ('207', r'^Kiwi'), 'laranja': ('208 210 212 214 216', r'^Oranges, raw'), 'sucolaranja': ('209 211 213 215 217', r'^Orange juice, (?!.*added)'), 'limao': ('218-220', r'^(Lemon|Lime|Grapefruit, raw)'),
    'maca': ('221-222', r'^Apples, (raw|red|fuji|gala|granny|honey)'), 'manga': ('228-231', r'^Mango, '), 'melancia': ('235', r'^Watermelon.*(raw)$(?<!rind only, raw)'), 'melao': ('236', r'^Melons'), 'tangerina': ('237-238 251-252', r'^(Tangerine|Mandarin)'), 'morango': ('239', r'^Strawberries'), 'pera': ('242-243', r'^Pear(s, raw|, Anjou)'), 'pessego': ('244', r'^(Peaches, yellow, raw|Nectarines)'), 'pessegocalda': ('245', r'^Peaches, canned'), 'uva': ('256-257', r'^Grapes'), 'sucouva': ('258', r'^Grape juice'),
    'oliva': ('260', r'^Oil, olive'), 'manteiga': ('261-262', r'^Butter, (stick|salted|without)'), 'margarina': ('263-266', r'^Margarine'), 'canola': ('268', r'^Oil, canola'), 'girassol': ('269', r'^Oil, sunflower'), 'oleomilho': ('270', r'^Oil, corn'), 'soja': ('272', r'^Oil, soybean'),
    'peixe': ('273-276 281-283 288-314 322', PEIXE), 'atumlata': ('277', r'^Fish, tuna, light, canned in oil'), 'atum': ('278', r'^(Fish, tuna, fresh|Tuna)'), 'bacalhau': ('279-280', r'^(Fish, cod|Cod)'), 'camarao': ('284-286', r'^Crustaceans, shrimp'), 'caranguejo': ('287', r'^Crustaceans, crab'), 'salmao': ('315-317', r'^Fish, salmon.*(raw|dry heat)'), 'sardinha': ('318 320-321', r'^Fish, (herring|mackerel, Atlantic|sardine)'), 'sardinhalata': ('319', r'^Fish, sardine'),
    'boimoida': ('326-327 330-331 415-417', r'^Beef, ground'), 'boivisc': ('332-333 365-366', r'^(Beef|Veal), variety.*(tripe|tongue|heart)'), 'boi': ('328-329 334-337 340-354 357-364 367-383', r'^Beef, (?!variety|cured|ground|grass-fed, ground|chopped|bologna|retail cuts, separable fat|.*seam fat)'), 'boifigado': ('355-356', r'^(Beef|Veal|Pork, fresh), variety.*liver'), 'charque': ('338-339 384-385', r'^Beef, cured'),
    'frango': ('391 396-399 402-414', r'^Chicken, (broiler|breast, (boneless|meat)|thigh|drumstick|wing)(?!.*(skin only|separable fat|breaded|batter))'), 'frangocaip': ('392-393', r'^Chicken, (roasting|stewing)'), 'coracao': ('394-395', r'^Chicken, heart'), 'frangofig': ('400', r'^(Chicken|Turkey|Duck|Goose).*liver'), 'linguica': ('418-423', r'^(Pork sausage|Sausage|Kielbasa|Polish)'), 'embutido': ('323 424 438-439 443', r'^(Ham|Mortadella|Salami|Bologna|Luncheon meat|Oscar Mayer)'), 'peru': ('425-426', r'^Turkey, (?!.*(skin only|liver|heart|gizzard))'),
    'porco': ('427-433 435-436', r'^Pork, (fresh, (?!variety|sep|back)|loin|chop)'), 'porcosal': ('434 437 444-445', r'^Pork, (cured|belly)'),
    'creme': ('447', r'^Cream, '), 'iogurte': ('448-449', r'^Yogurt, (Greek, )?plain'), 'iogurtefruta': ('446 450-452 460 466', r'^Yogurt, .*(strawberry|fruit|vanilla)'), 'condensado': ('453', r'^(Milk, canned, condensed|Sweetened cond)'), 'cabra': ('454', r'^Milk, goat'), 'achocolatado': ('455', r'^Milk, chocolate'), 'leitepo': ('456', r'^Milk, dry, nonfat'), 'leitedesn': ('457', r'^Milk, nonfat, fluid'), 'leite': ('458', r'^Milk, whole, 3.25'), 'leitepoint': ('459', r'^Milk, dry, whole'),
    'frescal': ('461', r'^Cheese, .*queso (fresco|blanco)'), 'mozarela': ('462-463', r'^Cheese, mozz'), 'parmesao': ('464', r'^Cheese, parmesan'), 'processado': ('465', r'^Cheese, pasteurized'), 'prato': ('467', r'^Cheese, (gouda|edam|colby|muenster|monterey|cheddar)'), 'requeijao': ('468', r'^(Cheese, cream|Cream cheese|Cheese spread)'), 'ricota': ('469', r'^Cheese, ricotta'),
    'aguacoco': ('478', r'^Beverages, [Cc]oconut water'), 'cafe': ('471', r'^Beverages, coffee, brewed'), 'ovo': ('484-485 488-490', r'^(Egg, whole|Eggs, Grade A, Large, egg whole)'), 'clara': ('486', r'^(Egg, white|Eggs, Grade A, Large, egg white)'), 'gema': ('487', r'^(Egg, yolk|Eggs, Grade A, Large, egg yolk)'),
    'cacau': ('491', r'^Cocoa'), 'mascavo': ('493 508 510', r'^(Sugars, brown|Sugar, turbinado|Molasses)'), 'chocolate': ('495-498', r'^Candies, (milk|sweet) chocolate'), 'mel': ('507', r'^Honey'), 'sal': ('517', r'^Salt, table'), 'shoyu': ('518', r'^Soy sauce'), 'azeitona': ('520-521', r'^Olives'), 'coco': ('523 590-591', r'^Nuts, coconut (meat|milk)'), 'maionese': ('524', r'^Mayonnaise'),
    'prato2': ('55-58 140-141 386-390 401 440-442 525-532 535-556', r'^(Restaurant|Ravioli|Chili|Lasagna|Spaghetti, with|Pasta with|Macaroni and|Burrito|Potato salad)'),
    'amendoim': ('557-558 579-580', r'^(Peanuts|Peanut butter)'), 'ervilha': ('559-560', r'^Peas, green'), 'feijao': ('561-562 565-574', r'^Beans, (?!snap|baked|shell|mung|fava|lima)(?!.*(canned|sprout|immature))|^Beans, Dry'), 'fradinho': ('563-564', r'^(Cowpeas|Blackeye pea)(?!.*(canned|immature|leaf))'), 'graobico': ('575', r'^Chickpeas(?!.*(canned|flour|puff))'), 'guandu': ('576', r'^Pigeon'), 'lentilha': ('577-578', r'^Lentils(?!.*sprout)'),
    'soja2': ('581 583', r'^(Soy flour|Flour, soy|Soybeans, mature seeds, raw|Soy meal)'), 'leitesoja': ('582', r'^(Soy milk|Soymilk)'), 'tofu': ('584', r'^Tofu'), 'amendoa': ('587', r'^Nuts, almonds'), 'caju': ('588', r'^Nuts, cashew'), 'para': ('589', r'^Nuts, brazil'), 'gergelim': ('593', r'^(Seeds, sesame seeds|Sesame)'), 'linhaca': ('594', r'^(Flaxseed|Seeds, flax)'), 'noz': ('597', r'^Nuts, walnuts'),
}
# grupo da TACO: grupos do USDA de onde vem a mediana
GRUPO = [r'Cereal Grains|Baked', 'Vegetables', 'Fruits', 'Fats', 'Finfish', 'Beef|Pork|Poultry', 'Dairy', 'Beverages', 'Dairy', 'Sweets', 'Spices', 'Snacks|Fats', 'Meals', 'Legumes', 'Nut and']


def sazonal(l): # várias médias (média, desvio, n): o CV do conjunto
    N = sum(n for *_, n in l); m = sum(a * n for a, _, n in l) / N
    return math.sqrt((sum((n - 1) * s * s for _, s, n in l) + sum(n * (a - m) ** 2 for a, _, n in l)) / (N - 1)) / m, N
def anova(m, l): # análise de variância: raiz do quadrado médio total
    g = sum(a for a, _ in l); return math.sqrt(sum(a * q for a, q in l) / g) / m, g + 1
# Estudos brasileiros: números na TACO, {nutriente: (CV, n)}
BR = {
    # Okada et al., Ciênc Tecnol Aliment 2007;27(3):492-497. Arroz polido cru, comércio do Estado de São Paulo.
    'okada': ('3-6', {k: (s / m, 40) for k, m, s in [('ca', 4.31, .44), ('cu', .22, .10), ('fe', .32, .08), ('k', 58, 15), ('mg', 26.1, 5.7), ('mn', 1.06, .26), ('p', 92.1, 15.2), ('zn', 1.24, .18)]}),
    # Araujo et al., J Braz Chem Soc 2008;19(5):935-942, Tabela 5 (farinhas comuns, sem as 8 enriquecidas com cálcio e fósforo e as 5 atípicas): 41 das 54 amostras, de 15 cidades.
    'araujo': ('35', {k: (s / m, 41) for k, m, s in [('ca', 170.4, 38.7), ('cu', 1.9, .4), ('fe', 30, 11.3), ('k', 1.622, .531), ('mg', .346, .065), ('mn', 8.3, 2.6), ('p', 1.179, .157), ('zn', 9.5, 2.3)]}),
    # Carloni et al., Semina 2022;43(4):1787-1804, Tabelas 1 e 2. Feijão-comum, 34 genótipos em 19 ambientes (proteína: 5).
    'carloni': ('561-562 565-574', {'fe': anova(60.3, [(19, 130), (33, 327), (18, 6967), (425, 85), (441, 55)]), 'zn': anova(29.9, [(19, 56), (33, 113), (18, 1687), (398, 17), (412, 12)]), 'prot': anova(25.5, [(5, 8.6), (33, 14.8), (4, 372.8), (132, 4.1), (165, 2.2)])}),
    # Luengo et al., Braz J Food Technol 2018;21:e2017141, Tabela 4. Couve de 16 propriedades do Distrito Federal.
    'luengo': ('115-116', {k: (s / m, 16) for k, m, s in [('k', 25.13, 7.18), ('mg', 2.73, .8), ('p', 3.38, 1.1), ('ca', 16.03, 2.38), ('fe', 89.28, 25.53), ('zn', 44.73, 18.4), ('mn', 28.28, 13.8)]}),
    # Campos et al., Ciênc Tecnol Aliment 2006;26(1):33-40, Tabela 3. Betacaroteno em hortaliças do comércio de Viçosa, MG, em três estações.
    **{'campos' + n[:3]: (n, {'rae': sazonal(l)}) for n, l in [('88-89', [(.59, .53, 12), (.39, .18, 11), (.54, .27, 7)]), ('109-110', [(57.11, 24.51, 12), (65.93, 24.47, 15), (51.51, 32.32, 15)]), ('67-68', [(21.07, 7.81, 11), (24.27, 12.87, 12), (24.13, 8.21, 12)]), ('144', [(3.76, 1.14, 12), (4.39, .8, 12), (5.27, 1.31, 15)]), ('147', [(3.57, 1.44, 9), (4.25, 1.75, 14), (3.37, 1.19, 8)]), ('157 161', [(5.83, 1.37, 15), (5.58, 1.39, 15), (6.84, 3.26, 15)]), ('162', [(3.74, .95, 14), (5.6, 2.39, 6), (4.09, 1.28, 15)])]},
}

nums = lambda t: [n for p in t.split() for a, b in [(p.split('-') * 2)[:2]] for n in range(int(a), int(b) + 1)]


def main():
    U = usda(); dados = json.load(open(os.path.join(AQUI, 'engine', 'alimentos.json'), encoding='utf8'))
    alim = {a[0]: (a[1], a[2]) for a in dados['alimentos']}
    mediana = []
    for g in GRUPO:
        v = collections.defaultdict(list)
        for x in U.values():
            if re.search(g, x['g']):
                for k, (cv, n) in x['cv'].items(): v[k].append(cv)
        mediana.append({k: S.median(l) for k, l in v.items() if len(l) >= 5})
    fam, dono = {}, {}
    for f, (ns, rx) in FAM.items():
        ac, vistos, usados = collections.defaultdict(list), set(), []
        for x in U.values():
            if not re.search(rx, x['d']) or x['g'] in ('Baby Foods', 'Fast Foods'): continue
            novo = False
            for k, q in x['cv'].items(): # o mesmo dado aparece em mais de um alimento (com e sem sal): conta uma vez
                if (k, round(q[0], 3), q[1]) not in vistos: vistos.add((k, round(q[0], 3), q[1])); ac[k].append(q); novo = True
            if novo: usados.append(x['d'])
        w = lambda n: min(n - 1, 29)
        fam[f] = {k: math.sqrt(sum(w(n) * cv * cv for cv, n in l) / sum(w(n) for _, n in l)) for k, l in ac.items()}
        for n in nums(ns):
            assert n in alim and n not in dono, (f, n); dono[n] = f
        if '-v' in sys.argv: print(f, len(fam[f]), len(usados), '|', '; '.join(u[:38] for u in usados[:9]))
    br = {}
    for e, (ns, v) in BR.items():
        for n in nums(ns): br.setdefault(n, {}).update({k: (cv, q) for k, (cv, q) in v.items()})
    # cada alimento: próprio (USDA da família), do Brasil (b) ou do grupo (g)
    linhas, tipos = {}, collections.Counter()
    for n, (_, g) in alim.items():
        q, m = fam.get(dono.get(n), {}), mediana[g]; out = []
        for k in NUTS:
            base = 'prot' if k in AMINO else 'lip' if k in ('la', 'ala', 'sat', 'mono', 'poli') else None
            if k in br.get(n, {}): cv, o = br[n][k][0], 'b'
            elif k in q: cv, o = q[k], ''
            elif base and base in q: cv, o = q[base], ''
            elif k in m: cv, o = m[k], 'g'
            elif base and base in m: cv, o = m[base], 'g'
            else: cv, o = None, None
            if cv: tipos[o] += 1
            out.append(f'{100 * cv:.3g}{o}' if cv else '')
        linhas.setdefault(' '.join(out), []).append(n)
    def faixas(l):
        r = []
        for n in l:
            if r and r[-1][1] == n - 1: r[-1][1] = n
            else: r.append([n, n])
        return ' '.join(str(a) if a == b else f'{a}-{b}' for a, b in r)
    print(len(linhas), 'conjuntos;', dict(tipos), '; alimentos sem família:', [alim[n][0] for n in alim if n not in dono].__len__())
    with open(os.path.join(AQUI, 'engine', 'desvios.js'), 'w', encoding='utf8') as s:
        s.write('// Escrito por tools/desvios.py: não editar à mão. Coeficiente de variação (%) de cada nutriente, por alimento da TACO: "números|valores", na ordem de NUTS.\n'
                '// b: estudo brasileiro; g: mediana do grupo de alimentos no USDA; sem letra: USDA, alimento correspondente. As fontes estão em tools/desvios.py.\n')
        s.write(f"export const NUTS = '{' '.join(NUTS)}'.split(' ');\nexport const CV = [\n")
        s.write(''.join(f"  '{faixas(l)}|{v}',\n" for v, l in linhas.items()) + '];\n')


if __name__ == '__main__': main()
