# Slang Translate — Endcord Mobile

Plugin para traduzir a conversa **PT-BR ↔ EN com gírias**. Agora com **duas opções de tradução**:

1. **🤖 API (IA)**: usa sua **API key do OpenRouter** ou de qualquer provedor compatível com a API da OpenAI.
2. **📴 Offline**: usa apenas o dicionário local, sem internet e sem API key.

> O nome "sem chave" foi mantido por compatibilidade com quem já tem o plugin instalado. A versão com chave antiga continua em `slang-translate-com-key/`.

## Como usar

### Modo API (recomendado para traduções naturais)

Nas configurações do plugin, escolha **🤖 API (OpenRouter)** e preencha:

- **API Key**: sua chave (ex.: `sk-or-v1-...` do OpenRouter).
- **Modelo**: modelo no formato do provedor. Padrão: `google/gemma-4-26b-a4b-it:free` (grátis no OpenRouter e mais rápido que o Gemma 4 31B). Se quiser mais qualidade e não se importar com um pouco mais de latência, use `google/gemma-4-31b-it:free`.
- **Base URL**: endpoint compatível com OpenAI. Pode colar a URL completa (`.../chat/completions`) ou só a base.

Exemplos de Base URL:

| Provedor | Base URL |
| --- | --- |
| OpenRouter | `https://openrouter.ai/api/v1/chat/completions` |
| OpenAI | `https://api.openai.com/v1/chat/completions` |
| Groq | `https://api.groq.com/openai/v1/chat/completions` |
| DeepSeek | `https://api.deepseek.com/chat/completions` |
| Gemini (compatível OpenAI) | `https://generativelanguage.googleapis.com/v1beta/openai/chat/completions` |
| Ollama / local | `http://127.0.0.1:11434/v1/chat/completions` (use qualquer texto em API Key) |

No modo API, a IA traduz a mensagem inteira mantendo gírias, tom, humor e tamanho; seus termos do dicionário personalizado são aplicados antes e têm prioridade. Se a chamada falhar (sem internet, chave inválida, limite etc.), a mensagem fica **sem tradução** e o plugin avisa uma vez — ele não mistura o dicionário literal, para não gerar frases sem sentido. O último erro da API aparece nas configurações. O botão **Testar tradução** testa a API de verdade e mostra o erro, se houver.

**Privacidade:** no modo API, o texto das mensagens traduzidas é enviado ao provedor configurado. A API key fica salva apenas no armazenamento local do plugin.

### Modo Offline

Escolha **📴 Offline** para usar somente o dicionário local:

- **3.309 termos/expressões PT→EN** e **4.242 EN→PT**, incluindo vocabulário básico, conjugações, frases comuns e gírias.
- Funciona sem internet e sem chave.
- Traduz termo por termo, então frases longas podem ficar mais literais do que no modo API. Para mais naturalidade, use o modo API.

## Funcionamento

- **Envio (PT-BR → EN)**: traduz antes de enviar, sem preview — a mensagem sai direto em inglês informal.
- **Recebimento (EN → PT)**: mostra a tradução em PT-BR abaixo da mensagem original.
- **Detecção automática de idioma**: não traduz PT→PT nem EN→EN.
- **Preservação byte a byte**: menções (`<@id>`, `<@&id>`, `<#id>`), emojis personalizados (`<:nome:id>`), URLs, blocos e código inline (`código`) não são alterados.
- **Velocidade**: traduções da IA ficam em um cache persistente (até 250 frases, por modelo/provedor/dicionário), então frases repetidas são instantâneas. O prompt é curto, a resposta tem limite de tokens, o plugin prefere o provedor de menor latência no OpenRouter e usa timeout de 30s (modelos free às vezes demoram; o timeout curto de 10s causava fallback errado). Recebidas rodam no máximo 2 por vez e envios têm prioridade na fila. Requisições idênticas simultâneas são compartilhadas.
- **Dicionário editável**: adicione suas gírias nas configurações, uma por linha no formato `origem=destino`, nos campos PT→EN e EN→PT. Suas entradas têm prioridade sobre as nativas.
- **Botão 🌐 na barra de chat**: liga/desliga a tradução rapidamente (o mesmo controle de "Tradução ligada" nas configurações).
- Mensagens recebidas ficam em cache na sessão; traduções da IA também são salvas entre reinícios do app.

## Instalação

No Endcord Mobile: **Configurações → Plugins → Adicionar plugin** e cole a URL terminando em `/`:

```
https://raw.githubusercontent.com/theusdev-pixel/opencode/main/
```

Ative **Slang Translate (sem chave)** e abra as configurações. O padrão agora é **🤖 API** com o modelo free `google/gemma-4-26b-a4b-it:free`; preencha a API Key. Quem quiser usar o dicionário local deve escolher **📴 Offline** manualmente (versões antigas que ficaram em Offline são migradas para API para evitar tradução literal).

## Configurações disponíveis

- Tradução ligada / desligada (também controlada pelo botão 🌐)
- Traduzir o que eu envio (PT-BR → EN)
- Traduzir o que eu recebo (EN → PT-BR, aparece abaixo do original)
- Detectar idioma automaticamente
- Não traduzir minhas próprias mensagens
- Mostrar botão na barra
- Modo de tradução: **API (OpenRouter)** ou **Offline**
- No modo API: API Key, Modelo e Base URL
- Dicionários personalizados PT→EN e EN→PT
- **Testar tradução**: mostra o modo atual, o idioma detectado e o resultado

## Arquivos

- `index.js` — plugin completo (dicionários embutidos + tradução API/offline).
- `manifest.json` — manifesto do plugin (o hash é atualizado no sync).
- `dicionario-pt-en.txt` — dicionário PT→EN legível (3.309 entradas).
- `dicionario-en-pt.txt` — dicionário EN→PT legível (4.242 entradas).
- `txt/` — cópias dos arquivos para consulta/instalação manual.
