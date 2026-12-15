# English Assistant

Extensão para estudar inglês em vídeos do YouTube no Chrome. O painel acompanha as legendas visíveis, pausa o vídeo para estudar um trecho e oferece tradução contextual, explicação de expressões e conversa com um tutor em português.

## Instalação

Use Node.js 24 e npm. Execute na raiz do projeto.

```sh
npm ci
npm run build
```

Abra `chrome://extensions`, ative o modo do desenvolvedor e use **Carregar sem compactação**. Selecione a pasta `.output/chrome-mv3` ou a pasta extraída do ZIP da extensão que contém o manifest.json. Atualize as abas abertas do YouTube.

## Configuração

Clique no ícone da extensão. Configure os modelos e salve. Cada tarefa aceita um provedor diferente. O botão **Usar nas três tarefas** copia a configuração de tradução. Informe o identificador exato de um modelo disponível na sua conta. A extensão pede acesso aos hosts selecionados e mantém as tarefas desativadas até a configuração.

- Para uso local, inicie o Ollama, baixe o modelo com `ollama pull llama3.2` e selecione Ollama. A URL padrão é `http://localhost:11434/v1`. A chave pode ficar vazia. Se o servidor recusar a origem, autorize apenas a origem da extensão no servidor.
- OpenAI, OpenRouter, Gemini e Anthropic usam a chave do respectivo serviço. As chamadas podem gerar cobrança. Gemini usa a interface compatível com OpenAI.
- Em Personalizado, informe a base compatível com OpenAI, incluindo o prefixo da versão quando necessário. A extensão acrescenta `/chat/completions`. Use HTTPS ou HTTP em localhost ou 127.0.0.1.

## Uso e privacidade

Em www.youtube.com/watch, ligue as legendas em inglês e clique em **Estudar inglês**. Selecione uma legenda recente, pause ou digite um trecho. **Repetir** retorna ao instante aproximado da captura. Tradução, explicação e tutor são acionados manualmente. Salvar guarda uma resposta por trecho e substitui a anterior para o mesmo texto. O vocabulário é compartilhado entre vídeos. O histórico mostra os 60 registros mais recentes do vídeo e pode ser apagado separadamente.

Os provedores recebem o trecho e até cinco legendas anteriores. O tutor recebe também a pergunta e até seis trocas anteriores desse vídeo. O histórico e o vocabulário ficam no IndexedDB da extensão. As chaves ficam no armazenamento local da extensão, sem criptografia adicional. Não inclua chaves em arquivos do projeto. Desativar uma tarefa e salvar remove sua configuração. As permissões de site já concedidas podem ser revogadas no Chrome.

A captura depende das legendas renderizadas pelo player enquanto o painel está aberto. Não há transcrição de áudio, suporte a Shorts, players incorporados ou painel em tela cheia. Sem legendas, use a entrada manual. Mudanças no HTML do YouTube podem afetar a captura.

## Verificação

```sh
npm run check
npm test
npm run build
npx playwright install chromium
npm run e2e
npm run zip
```

O teste de navegador usa um vídeo simulado e um servidor local sem chaves. Por padrão carrega o Manifest V3 no Chromium completo. Use CHROMIUM para indicar outro executável. Com MOCK_CHROME=1, o teste exercita os arquivos compilados com APIs de extensão simuladas. Esse modo não valida permissões, instalação ou ciclo de vida do service worker.
