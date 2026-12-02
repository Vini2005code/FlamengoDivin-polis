# Gestão local para escolinha de futebol

Aplicativo em português brasileiro, sem marca fixa, sem contas externas e sem serviços pagos. A base começa vazia. Todos os indicadores são calculados a partir dos registros cadastrados.

## Executar

Requisitos: Node.js 22.12 ou superior e npm. Na primeira instalação, é necessário acesso à internet para baixar as dependências. Depois, a aplicação funciona sem acesso à internet enquanto o servidor local está em execução.

```powershell
npm install
npm run dev
```

Abra **http://127.0.0.1:5173**. Para uso cotidiano com a versão compilada:

```powershell
npm run build
npm run preview -- --port 5173 --strictPort
```

Use sempre o mesmo navegador, perfil, endereço e porta. `localhost`, `127.0.0.1` e portas diferentes têm armazenamentos distintos. Não use navegação anônima. Não abra `dist/index.html` diretamente. O arquivo `Iniciar.cmd` compila e inicia a versão local na porta 5173.

## Primeiros passos

1. Em **Categorias e turmas**, crie seus grupos, professores, horários e locais. Uma turma pode ser vinculada a uma categoria principal.
2. Em **Configurações**, ajuste vencimento, tolerância, alertas e formas de pagamento; crie categorias financeiras. Nome e logo são opcionais.
3. Cadastre os atletas ou importe Excel/CSV. Nome e data de matrícula são essenciais. Os demais campos podem ser completados depois.
4. No **Financeiro**, selecione a competência e clique em **Gerar mensalidades**. Revise a confirmação. O sistema gera para atletas ativos matriculados até o mês selecionado e preserva cobranças existentes.
5. Clique em **Receber** para registrar pagamentos integrais ou parciais. Use a aba **Pagamentos** para estornar; para corrigir um pagamento, estorne e registre novamente.
6. Registre despesas e receitas extras em **Receita ou despesa**. Não lance mensalidades novamente como receita extra, pois pagamentos entram automaticamente nos relatórios.
7. Na **Presença**, selecione categoria e data, marque os atletas conferidos e salve. Sem marcação não equivale a falta. **Limpar** remove a marcação da chamada quando ela for salva.
8. Use os filtros combinados em **Relatórios** e exporte o resultado em Excel/CSV. Para PDF, use **Imprimir / PDF** e escolha salvar como PDF no navegador.
9. Consulte **Configurações → Dados locais** para informações de armazenamento e importação de planilhas.

## Regras financeiras

- Dinheiro é armazenado em centavos inteiros. Descontos percentuais são arredondados para centavos por cobrança. O valor original permanece preservado.
- Cada atleta tem seu valor, desconto, condição de bolsa e vencimento. Bolsa integral pode ser registrada como Isento ou 100%. Desconto fixo é informado em reais; percentual e bolsa parcial, em porcentagem.
- Uma cobrança por atleta e competência. Repetir a geração não duplica cobranças. Alterações no cadastro financeiro valem para futuras gerações; use **Ajustar mensalidade** para corrigir uma cobrança existente, com motivo obrigatório.
- O vencimento nos dias 29–31 é limitado ao último dia válido do mês.
- Atraso começa no dia seguinte ao vencimento acrescido da tolerância. Uma cobrança com saldo parcial pode estar atrasada; o valor já pago permanece visível.
- Pagamentos são positivos, não podem exceder o saldo ou usar data futura. Um pagamento igual (cobrança, valor, data e forma) é bloqueado como possível duplicata. Se dois recebimentos realmente idênticos ocorrerem no mesmo dia, registre-os como um recebimento consolidado e descreva as parcelas na observação.
- Estornos não apagam registros. Movimentações podem ser corrigidas ou canceladas e permanecem na auditoria. Categorias e atletas são desativados, sem exclusão do histórico.
- O snapshot da categoria da cobrança preserva o vínculo histórico mesmo se o atleta mudar de grupo.
- Dashboard e relatório de movimentações usam a data do recebimento/lançamento e incluem somente realizados nos totais de caixa. Cobranças usam competência no financeiro e vencimento no relatório de mensalidades. Recebimentos vinculados a uma cobrança incluem todo seu histórico; não confundir com recebimentos de caixa do período.
- Inadimplência por valor = saldo vencido / total devido das cobranças filtradas. O relatório também mostra o número de atletas inadimplentes. Frequência considera apenas chamadas efetivamente registradas.
- Turmas são grupos próprios vinculados a uma categoria. O filtro seleciona o grupo exato; não agrega automaticamente suas turmas.

### Despesas e geração de mensalidades

Em **Financeiro → Despesas**, classifique cada gasto como **Mensal** (recorrente) ou **Única** (pontual). Os filtros e totais permitem consultar cada grupo. A frequência não cria lançamentos em outros meses; registre cada ocorrência no mês correspondente. Lançamentos anteriores sem classificação aparecem como únicos e podem ser editados. A frequência acompanha as exportações em Excel e CSV.

**Gerar mensalidades** mostra uma prévia para o mês selecionado e cria somente cobranças ainda inexistentes, usando matrícula, valor, desconto e dia de vencimento do atleta ativo. Cadastros com valor a definir ou sem matrícula ficam fora da geração. O processo não registra pagamentos nem envia boletos ou mensagens. Use **Receber** depois de confirmar o recebimento. A geração considera todas as categorias; os filtros da tabela não restringem esse lote.

## Importar com segurança

Excel `.xlsx` e CSV, até 10 MB e 5.000 registros por importação. É possível escolher planilha, linha do cabeçalho e mapear colunas manualmente. O cabeçalho é procurado nas primeiras 20 linhas. Cabeçalhos duplicados devem ser corrigidos no arquivo.

Atletas: nome, identificador opcional, nascimento, categoria/turma, matrícula, status, responsável, telefone, mensalidade, vencimento e observações. Idade isolada não substitui a data de nascimento. Datas aceitas: `DD/MM/AAAA`, `AAAA-MM-DD` e datas numéricas do Excel. Valores aceitos: número decimal ou `1.234,56`. Use os nomes de categorias já cadastradas. O mapeamento automático reconhece aliases como aluno, atleta, celular e responsável.

O sistema compara identificador, nome normalizado (acentos, caixa e espaços), nomes próximos e telefone. Telefone compartilhado entre irmãos gera sinal de revisão, sem mesclar automaticamente. A prévia mostra dados lado a lado. Para cada conflito, escolha adicionar novo, atualizar um existente ou ignorar. Atualizar preserva campos não mapeados ou vazios. Duplicatas dentro do arquivo também exigem revisão. Linhas inválidas são ignoradas e podem ser corrigidas voltando ao mapeamento ou ajustando a planilha. Cancelar antes da confirmação não grava dados. A confirmação é atômica: um erro na gravação mantém a base anterior.

Pagamentos: nome exato ou identificador interno, competência `AAAA-MM`, valor, data, forma e observação. Gere antes as cobranças correspondentes. Nomes ambíguos exigem identificador. Pagamentos já registrados e duplicatas no arquivo são ignorados. A importação não gera cobranças implicitamente. Exportações incluem identificadores para facilitar correspondência.

## Persistência e privacidade

A camada `src/repository.ts` encapsula IndexedDB. As gravações usam transações atômicas e controle de revisão para impedir que uma aba desatualizada sobrescreva outra. O estado visual só é atualizado depois da confirmação da gravação. Recarregue a aba após aviso de concorrência. A versão do esquema é 1, preparada para evoluções e futura substituição do repositório por serviço remoto.

Os dados permanecem após recarregar ou fechar o navegador e reiniciar o computador, desde que o perfil e seu armazenamento sejam preservados. Não existe sincronização automática entre computadores, autenticação nem criptografia da base local. Pessoas com acesso ao perfil do navegador ou aos backups poderão ler os dados. Restrinja o acesso ao computador e aos arquivos. O dashboard evita nomes e contatos nos resumos de alertas; as áreas administrativas exibem os cadastros necessários.

Limpar dados do site, excluir o perfil, usar modo anônimo ou perder o dispositivo pode apagar a base. A opção **Solicitar proteção local** pede armazenamento persistente ao navegador, que pode negar. Mantenha cópias fora do computador e protegidas contra acesso indevido.


Nenhuma informação pessoal é enviada a serviços externos. Fontes, ícones e bibliotecas são servidos localmente. A v1 não usa IA, bancos, APIs pagas, mensagens automáticas ou integrações externas. Análises são regras transparentes e comparações de dados reais, sem explicações ou previsões inventadas.

## Arquitetura e validação

- React + TypeScript + Vite; CSS responsivo com tokens de cor e componentes compartilhados (sem necessidade de Tailwind).
- Lucide para ícones, Recharts para gráficos, `idb` para IndexedDB.
- SheetJS CE 0.20.3 pelo alias npm `@e965/xlsx` (espelho de distribuição; a URL oficial de download é recusada pelo ambiente de instalação). O lockfile fixa os artefatos e integridades instalados. Referência: [API oficial SheetJS](https://docs.sheetjs.com/docs/api/).
- `src/domain.ts`: tipos, cálculos, validações e regras de negócio; sem dependência de interface.
- `src/repository.ts`: persistência e validação de restauração.
- `src/files.ts`: importação em duas fases e exportação em Excel ou CSV.
- `src/ui.tsx`: controles reutilizáveis; `src/modules/ImportDialog.tsx`: fluxo de revisão; `src/main.tsx`: composição; `src/modules/`: telas separadas por domínio.
- Python não é necessário nesta versão: manter a aplicação no navegador elimina a dependência de backend e facilita o uso local. Uma migração futura pode preservar as entidades e regras documentadas.

```powershell
npm test
npm run build
```

Os testes usam Vitest e fake-indexeddb: mensalidades, bolsas, pagamentos parciais, múltiplos pagamentos, atraso, tolerância, estorno, duplicatas, atletas, auditoria, leitura de planilhas, importação parcial e cancelável, reimportação, backup, relatórios e persistência reaberta com controle de concorrência. O teste de persistência simula IndexedDB; reiniciar o computador depende da preservação do armazenamento pelo navegador e sistema operacional.

Limitações da primeira versão: execução local iniciada pelo usuário; sem instalador ou sincronização; relatório PDF pelo diálogo de impressão; importação limitada a atletas e pagamentos; validação humana necessária para conflitos de cadastro. A auditoria é local e não é um mecanismo contra adulteração deliberada por alguém com acesso ao dispositivo ou ao backup.

Referência sobre armazenamento persistente: [MDN StorageManager.persist](https://developer.mozilla.org/en-US/docs/Web/API/StorageManager/persist).

## Verificação desta entrega

- 30 testes automatizados passaram na rodada final; a suíte cobre leitura real de XLSX/CSV e a confirmação da importação em memória, sem dados reais.
- No navegador, em uma origem de teste separada (porta 5174), foram verificados criação de categoria, cadastro de atleta, geração de mensalidade, parcelas de R$ 50 e R$ 70 para uma cobrança de R$ 120, recarga com persistência, geração repetida sem duplicação, salvamento de chamada e relatório com os dois recebimentos. Não foram registrados erros no console durante esses fluxos.
- A base de uso (porta 5173) permanece vazia. Os registros de verificação ficaram isolados na origem de teste.
- O teste visual de seleção de planilha não foi concluído porque o seletor de arquivos da ferramenta de automação travou. A seleção/restauração de arquivos, os downloads e a impressão PDF não tiveram verificação completa pelo navegador nesta sessão; os parsers, a revisão/mesclagem de importação, a persistência e a validação estrutural de backup foram testados automaticamente.
- Não foi simulado reinício físico do computador.

## Gestão original importada

A importação reconhece o formato legado com as abas CADASTRO, Planilha3 e LISTA DE CHAMADA, incluindo cabeçalhos mesclados, contatos repetidos e listas auxiliares nas colunas C/D. Suporta arquivos XLS e XLSX nesse formato; tabelas comuns XLS/XLSX/CSV continuam usando mapeamento manual e prévia.

Conciliação desta planilha: 496 linhas de origem (160 + 164 + 172), 206 cadastros conservados, 53 cadastros com divergências ou possíveis correspondências e 268 marcações financeiras preenchidas. São 11 grupos por ano de nascimento informado, sem presumir categorias competitivas. Nomes próximos ou dados incompatíveis não são fundidos. Esses cadastros precisam de conferência humana antes de serem tratados como pessoas distintas confirmadas.

As fichas preservam pai, mãe, seus contatos, documentos informados, todas as células das linhas originais e as marcações por mês com aba e linha. O painel de atletas tem filtros de conferência; a pesquisa também encontra o contato alternativo. As exportações levam os campos adicionais e as pendências.

A planilha não especifica mensalidades individuais, vencimentos, matrículas ou datas e valores completos de pagamentos. Nenhum desses dados foi inventado. PAGO, BOLSA, XXX, datas e valores com interrogação permanecem como histórico original a conferir, sem criação de recebimentos ou dívidas. Células de chamada vazias não viram faltas. O ano das colunas mensais não é presumido.

Atletas importados ficam com mensalidade a definir e matrícula em branco; a geração de cobranças os ignora até que os dados sejam preenchidos. Ao editar, desmarque o campo de valor desconhecido quando a mensalidade tiver sido confirmada. Zero conhecido e isenção são condições distintas de um valor desconhecido. A evolução de matrículas usa somente datas efetivamente informadas.

A análise preparatória e um backup de migração ficam em .local-data, ignorada pelo controle de versão. Os dados reais não fazem parte do código-fonte ou dos testes. A cópia temporária servida para a incorporação é removida após a gravação local. O original em Downloads permanece intacto. A base efetivamente usada permanece no armazenamento local do navegador.

Validação após incorporação: 35 testes aprovados, compilação de produção concluída, persistência dos 206 cadastros conferida após recarregar a aplicação e filtro de divergências com 53 resultados. As fichas foram verificadas com dados reais; console sem erros nessa verificação. A seleção de arquivos pelo diálogo nativo não foi automatizada nesta rodada; a leitura de XLS, XLSX e CSV, a conciliação e a confirmação da incorporação pela interface foram verificadas.
