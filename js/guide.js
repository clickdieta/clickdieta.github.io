// "Como usar": o passo a passo aberto pelo botão no alto da página. Carregado só quando pedido.
// Tudo o que está escrito aqui descreve o programa como ele é.
const passo = (title, go, todo, why, optional = false) => ({ title, go, do: todo, why, optional });
export const guide = () => ({
  title: 'Como usar o ClickDieta', close: 'Fechar', why: 'Por quê?', go: 'Ver na tela', optional: 'opcional',
  lead: 'O ClickDieta determina a dieta que atende às exigências nutricionais de uma pessoa: a de menor custo, a mais saudável ou a mais saudável até um valor por dia. Siga as etapas na ordem apresentada: cada uma explica o que fazer e o motivo.',
  flow: [['Você informa', 'os dados da pessoa, os alimentos disponíveis e o preço de cada um.'], ['O ClickDieta calcula', 'a melhor combinação para o objetivo escolhido, dentro de todos os limites.'], ['Você recebe', 'a quantidade de cada alimento, os nutrientes e o custo por dia.']],
  end: 'O ClickDieta é uma ferramenta de cálculo para ensino e apoio técnico e não substitui a avaliação de um nutricionista. Os dados ficam armazenados neste navegador e estarão disponíveis no próximo acesso.',
  phases: [
    { name: 'Informe os dados', steps: [
      passo('Escolha o objetivo', '#objetivo', ['Menor custo: a dieta mais barata que atende às exigências.', 'Mais saudável: a dieta de maior nota no Índice de Qualidade da Dieta Revisado (IQD-R). Se houver empate, a mais barata.', 'Mais saudável até um valor: a maior nota sem ultrapassar o valor por dia que você informar.'], 'As exigências nutricionais valem nas três opções. As duas opções saudáveis seguem também os limites da OMS para frutas, verduras e gordura saturada e evitam ultraprocessados. Nelas, um alimento sem máximo informado fica limitado a 300 g por dia, para a dieta variar. Estão disponíveis a partir de 2 anos de idade.'),
      passo('Descreva a pessoa', '#pessoa', ['No quadro Para quem, informe o sexo, a idade, o peso, a altura e a atividade física.', 'Para mulheres de 14 a 50 anos, informe também se há gestação ou amamentação.', 'Mantenha DRI atuais. A opção RDA de 1989 traz as exigências da planilha original.'], 'Esses dados definem as exigências de energia e de nutrientes. A mesma dieta pode ser suficiente para uma pessoa e insuficiente para outra.'),
      passo('Escolha os alimentos', '#add', ['Clique em Adicionar alimento e pesquise pelo nome entre os 597 alimentos da TACO.', 'Para encontrar fontes de um nutriente, utilize Mostrar por nutriente ou grupo. Os nutrientes ordenam do mais rico ao mais pobre.', 'Clique em cada alimento desejado e depois em Concluir.', 'Para retirar um alimento da lista, clique no x ao final da linha.'], 'O programa só utiliza os alimentos da lista. Quanto mais variada ela for, maior a possibilidade de atender às exigências com custo baixo.'),
      passo('Informe os preços', '#t-ali', ['Na coluna Preço, informe o valor em R$ por kg do alimento como ele aparece na lista: cozido, cru ou grelhado.', 'O custo de cada alimento é a quantidade na dieta vezes esse preço, e o custo do dia é a soma de todos.', 'Um alimento sem preço fica fora do cálculo.'], 'Os preços iniciais são apenas exemplo. A dieta muda conforme os preços informados. O kg cozido costuma ter custo diferente do kg cru, porque o alimento ganha ou perde água no preparo.'),
      passo('Defina o mínimo e o máximo de cada alimento', '#t-ali', ['Em Mínimo, informe os gramas por dia que não podem faltar.', 'Em Máximo, informe o limite por dia. Sem máximo informado, o limite é de 1.000 g.'], 'O cálculo considera custo e nutrientes, mas não o hábito alimentar. O mínimo garante a presença de um alimento, e o máximo evita quantidades difíceis de consumir.'),
    ] },
    { name: 'Interprete o resultado', steps: [
      passo('Leia a resposta', '#resposta', ['O título apresenta o custo por dia e, nas opções saudáveis, a nota da dieta. Ele é atualizado a cada alteração.', 'O prato mostra a participação de cada grupo no peso da dieta.', 'Na tabela Alimentos, a coluna Na dieta traz a quantidade de cada um, em gramas por dia.'], 'Um alimento pode ficar de fora por ser caro em relação ao que oferece. Quando é o caso, a tabela informa até que preço ele entraria na dieta.'),
      passo('Confira os nutrientes', '#t-nut', ['Compare a coluna Na dieta com o mínimo e o máximo de cada nutriente.', 'Clique no nome de um grupo, como Ácidos graxos, para abrir ou fechar as linhas.', 'Observe a indicação sem dado: a TACO não informa esse nutriente para alguns alimentos da dieta, e eles entram como zero.'], 'A tabela mostra o que está no limite e o que está com folga. Onde há alimentos sem dado, o valor real pode ser maior que o calculado.'),
      passo('Corrija o que não foi atendido', '#resposta', ['Quando os alimentos não bastam, o título informa que os limites não foram atendidos e a lista abaixo indica quais.', 'Quando houver o botão Ver alimentos ricos em, utilize-o para incluir uma fonte do nutriente em falta.', 'Se preferir, aumente o máximo de um alimento que já está na lista.'], 'Isso ocorre quando nenhuma combinação dos alimentos da lista atende a todos os limites ao mesmo tempo. Não se trata de um erro do programa.'),
      passo('Veja de onde vem a nota', '.qualidade', ['O quadro Qualidade da dieta apresenta os pontos de cada um dos 12 componentes do IQD-R, que somam 100.', 'O componente com menos pontos indica o que incluir na lista. Quando for um grupo de alimentos, clique em Ver alimentos deste grupo.', 'Abaixo da tabela, confira os limites da OMS e a parcela de ultraprocessados.'], 'A nota permite comparar dietas. Ela avalia a dieta de modo geral e não serve para tratar doenças. O açúcar de adição é uma estimativa, porque a TACO não traz esse dado.'),
      passo('Veja o que encarece a dieta', '.custo|#objetivo', ['Na opção Menor custo, o quadro O que encarece a dieta apresenta a economia por dia se cada limite for afrouxado em 1%.', 'Quanto maior o valor, mais aquele limite pesa no custo.'], 'Ele indica onde procurar economia, por exemplo, com uma fonte mais barata do nutriente que está no topo da lista.', true),
      passo('Altere as exigências', '#t-nut', ['Na tabela Nutrientes, clique em um mínimo ou máximo e informe outro valor.', 'Para retornar, clique em Restaurar os valores da referência.'], 'É útil quando há uma prescrição específica, como menos sódio ou mais proteína.', true),
    ] },
    { name: 'Utilize o resultado', steps: [
      passo('Calcule para mais pessoas e dias', '.ficha', ['Na Ficha da dieta, informe o número de pessoas e de dias.', 'A tabela apresenta o total de cada alimento, em kg, e o custo.'], 'A ficha serve como lista de compras. Ela supõe que todas as pessoas tenham as mesmas exigências da pessoa descrita.'),
      passo('Imprima ou compartilhe', '#imprimir|#link', ['Clique em Imprimir, no alto da página, para imprimir a ficha e os nutrientes ou salvar em PDF. No celular, utilize a impressão do próprio navegador.', 'Copiar link gera um endereço que abre o site com esta dieta.'], 'O link inclui os dados da pessoa, como idade e peso. Envie-o somente a quem pode vê-los.'),
      passo('Consulte o exemplo da planilha original', '#ex-planilha', ['Abaixo da tabela de alimentos, clique em Abrir o exemplo da planilha original.', 'Para retornar, clique em Voltar à lista inicial. As duas opções substituem a lista atual.'], 'O exemplo reproduz o caso gravado na planilha do Prof. Manoel Garcia Neto, com os preços de 2014. É útil em aula, para comparar o site com o Excel.', true),
    ] },
  ],
});

const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
export function open(...where) {
  const g = guide(...where);
  let box = document.querySelector('#guide');
  if (!box) {
    document.body.insertAdjacentHTML('beforeend', '<dialog class="guide" id="guide" aria-labelledby="g-title"></dialog>');
    box = document.querySelector('#guide');
    box.addEventListener('click', (e) => {
      if (e.target === box || e.target.closest('[data-close]')) return box.close();
      const go = e.target.closest('[data-go]'); if (go) { box.close(); spot(go.dataset.go); }
    });
  }
  box.innerHTML = `<div class="g-head"><h2 id="g-title">${esc(g.title)}</h2><button type="button" class="g-x" data-close aria-label="${esc(g.close)}"><svg viewBox="0 0 16 16" aria-hidden="true"><path d="M4 4l8 8M12 4l-8 8"/></svg></button></div>
    <div class="g-body" tabindex="0" role="region" aria-labelledby="g-title">
      <p class="g-lead">${esc(g.lead)}</p>
      <ol class="g-flow">${g.flow.map(([a, b]) => `<li><strong>${esc(a)}</strong> ${esc(b)}</li>`).join('')}</ol>
      ${g.phases.map((ph) => `<section class="g-phase"><h3>${esc(ph.name)}</h3><ol class="g-steps">${ph.steps.map((s) => `<li class="g-step">
        <h4>${esc(s.title)}${s.optional ? ` <span class="g-tag">${esc(g.optional)}</span>` : ''}</h4>
        <ul class="g-do">${s.do.map((x) => `<li>${esc(x)}</li>`).join('')}</ul>
        <p class="g-why"><strong>${esc(g.why)}</strong> ${esc(s.why)}</p>
        <button type="button" class="g-go" data-go="${esc(s.go).replace(/"/g, '&quot;')}">${esc(g.go)} <span aria-hidden="true">↗</span></button></li>`).join('')}</ol></section>`).join('')}
      <p class="g-end">${esc(g.end)}</p>
    </div>`;
  box.showModal(); box.querySelector('.g-body').scrollTop = 0;
}
function spot(go) { // point at the part of the page a step talks about; "|" separates the place from the one to use when it is not on the page
  const el = go.split('|').map((q) => document.querySelector(q)).find((e) => e?.getClientRects().length); if (!el) return;
  el.classList.remove('spot'); void el.offsetWidth; el.classList.add('spot'); setTimeout(() => el.classList.remove('spot'), 3200); // first the class: it keeps the place clear of the fixed header
  el.scrollIntoView({ block: el.offsetHeight > innerHeight * .8 ? 'start' : 'center', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
}
