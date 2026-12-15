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

Clique no ícone da extensão. Configure os modelos e salve. Cada tarefa aceita um provedor diferente. O botão **Usar nas três tarefas** copia a configuração de tradução. Informe o identificador exato de um modelo disponível na sua conta. A extensão tem acesso a localhost e 127.0.0.1 e pede acesso aos hosts HTTPS selecionados e mantém as tarefas desativadas até a configuração.

- Para uso local, inicie o Ollama, baixe o modelo com `ollama pull llama3.2` e selecione Ollama. A URL padrão é `http://localhost:11434/v1`. A chave pode ficar vazia. Se o servidor recusar a origem, autorize apenas a origem da extensão no servidor.
- OpenAI, OpenRouter, Gemini e Anthropic usam a chave do respectivo serviço. As chamadas podem gerar cobrança. Gemini usa a interface compatível com OpenAI.
- Em Personalizado, informe a base compatível com OpenAI, incluindo o prefixo da versão quando necessário. A extensão acrescenta `/chat/completions`. Use HTTPS ou HTTP em localhost ou 127.0.0.1.

## Uso e privacidade

Em www.youtube.com/watch, ligue as legendas em inglês e clique em **Estudar inglês**. Selecione uma legenda recente, pause ou digite um trecho. **Repetir** retorna ao instante aproximado da captura. O painel guarda a última escolha de modo neste navegador.

- **Imersão** é o padrão. A transcrição exibe inglês. Selecione uma palavra ou várias linhas com o mouse e clique em **Traduzir**. O tutor usa a seleção, a frase de origem, a tradução e as perguntas anteriores daquele trecho. Clique em **Limpar seleção** para voltar ao trecho atual.
- **Tradução ao vivo** envia automaticamente as novas legendas ao provedor configurado para tradução. Pode haver cobrança por chamada. As últimas três traduções aparecem abaixo do inglês. A velocidade depende do modelo. Ao mudar para imersão, a fila é descartada. Uma chamada já enviada pode ser cobrada.

As últimas 300 linhas ficam no painel enquanto ele permanece aberto. Durante a seleção, a área de leitura fica parada e as legendas continuam chegando. Ao sair da caixa de texto, a rolagem volta ao vivo e o trecho selecionado fica fixo para perguntas. A captura contínua depende das legendas do YouTube. A transcrição por Whisper é manual, em trechos de até dez segundos. As traduções automáticas não entram no histórico de consultas manuais. Salvar guarda uma resposta por trecho e substitui a anterior para o mesmo texto. O vocabulário é compartilhado entre vídeos. O histórico mostra os 60 registros mais recentes do vídeo e pode ser apagado separadamente.

Os provedores recebem o trecho e até cinco legendas anteriores. O tutor recebe também a pergunta e até seis trocas anteriores do trecho selecionado. O histórico e o vocabulário ficam no IndexedDB da extensão. As chaves ficam no armazenamento local da extensão, sem criptografia adicional. Não inclua chaves em arquivos do projeto. Desativar uma tarefa e salvar remove sua configuração. As permissões de site já concedidas podem ser revogadas no Chrome.

A captura depende das legendas renderizadas pelo player enquanto o painel está aberto. Não há suporte a Shorts, players incorporados ou painel em tela cheia. Sem legendas, use a entrada manual ou o Whisper local. Mudanças no HTML do YouTube podem afetar a captura.

## Whisper local

Inicie o whisper-server do whisper.cpp com um modelo de inglês. Exemplo para whisper.cpp 1.7.6 compilado, na raiz do projeto whisper.cpp.

```sh
bash models/download-ggml-model.sh tiny.en
./build/bin/whisper-server -m models/ggml-tiny.en.bin --host 127.0.0.1 --port 8080
```

Clique em **Transcrever 10 s com Whisper local** para capturar o áudio do player a partir do instante atual. Pause para terminar antes. O áudio é convertido para WAV mono de 16 kHz e enviado apenas para http://127.0.0.1:8080/inference. A captura exige um player com faixa de áudio acessível. A transcrição só segue para o modelo de linguagem se você solicitar uma tarefa.

## Verificação

```sh
npm run check
npm test
npm run build
npx playwright install chromium
npm run e2e
npm run zip
```

O teste de navegador carrega a extensão no Chrome for Testing, abre um vídeo público do YouTube e consulta o Ollama local. Inicie o Ollama e instale o modelo com `ollama pull qwen2.5:7b`. Use MODEL para indicar outro modelo e CHROMIUM para indicar outro executável compatível. O teste requer reprodução e legendas disponíveis. Uma resposta do modelo não garante que o sentido esteja correto.
