# ClickDieta

Versão para a internet da planilha ClickDieta (Programa Prático para Formulação de Dietas), do Prof. Manoel Garcia Neto. Determina a dieta de menor custo, a mais saudável (Índice de Qualidade da Dieta Revisado, IQD-R) ou a mais saudável até um valor por dia, que atende às exigências de energia e nutrientes de uma pessoa, com os alimentos da Tabela Brasileira de Composição de Alimentos (TACO, 4ª ed., 2011).

Site: https://clickdieta.github.io/

HTML, CSS e JavaScript, sem etapa de compilação. A programação linear é resolvida no navegador pelo HiGHS (pasta `vendor`, com a licença). Os dados digitados não são enviados.

O site está em português, inglês e espanhol (`js/idioma.js`; nomes dos alimentos em `engine/nomes-en.json` e `engine/nomes-es.json`).

O site baixa o `vendor/highs-lite.wasm`: o `vendor/highs.wasm` só com as funções que as dietas usam, sem mudar nenhuma, e por isso com as mesmas respostas. Se uma conta precisar de outra função, o site a refaz com o arquivo inteiro. Quem o gera é o `tools/highs-lite.mjs` do PPFR. Se ele mudar, mude o `?v=` no `index.html`.

Os preços de mercado (`dados/mercado.json`) são lidos toda semana por `tools/mercado.py`, em uma tarefa do GitHub. As fontes e as estimativas estão descritas no próprio programa.

O cálculo pode ser feito de três formas: pela composição média, com Z-score em cada alimento ou com Z-score na dieta toda (`engine/zscore.js`). A margem vale para os mínimos de proteína, fibra, minerais, vitaminas, ácidos graxos e aminoácidos. Energia, carboidrato, sódio, porcentagens da energia e máximos usam a média. Os desvios padrão (`engine/desvios.js`) são gerados por `tools/desvios.py` com os dados do USDA (SR Legacy e Foundation Foods) e de cinco estudos brasileiros, descritos no próprio programa.

As curvas (`engine/curvas.js`), o arredondamento e a troca de alimentos (`engine/problema.js`) são calculados fora da tela principal, em `js/trabalho.js`. O arredondamento usa números inteiros e, por isso, o `vendor/highs.wasm` inteiro. A curva de custo por idade usa a mediana de peso e altura do IBGE (POF 2008-2009, tabela 2645), em `engine/medianas.js`. A divisão em refeições está em `engine/refeicoes.js`, e as abas Curvas, Refeições do dia, Família e Salvar e comparar, em `js/ferramentas.js`. O Excel é lido e escrito por `js/arquivo.js` e `js/planilha.js`, este último o mesmo do PPO.

Para abrir no computador:

    python3 -m http.server 8797 --bind 127.0.0.1

Depois, acesse http://127.0.0.1:8797/.

Para gerar de novo os dados dos alimentos, a partir da planilha oficial da TACO (NEPA, Unicamp):

    python3 -I tools/dados.py Taco-4a-Edicao.xlsx
