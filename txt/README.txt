# Slang Translate (sem chave) — Endcord Mobile

Plugin para traduzir a conversa **PT-BR ↔ EN com gírias, sem precisar de API key**.

## O que mudou nesta versão

- **Dicionário ampliado e corrigido**: agora são **3.309 termos/expressões PT→EN** e **4.242 EN→PT** (dicionários completos para uso offline), incluindo vocabulário básico, conjugações, frases comuns e gírias. As cópias legíveis estão em `dicionario-pt-en.txt`, `dicionario-en-pt.txt` e em `txt/`.
- **Envio sempre traduzido**: o patch de `sendMessage` reescreve a mensagem antes de enviar (sem preview), e o texto em PT-BR sai em inglês informal. Antes, mensagens podiam escapar sem tradução quando o dicionário não cobria o texto inteiro ou quando a detecção de idioma errava.
- **Recebidas sem tradução errada**: o dicionário completo não é mais aplicado palavra por palavra antes do Google em texto normal (isso gerava frases misturadas e traduções sem sentido). No modo online, só gírias/expressões curtas passam pelo dicionário; o resto vai direto pro Google, que conjuga e monta a frase naturalmente. Se o texto inteiro for uma gíria/expressão conhecida, nem chama o Google.
- **Dicionário editável nos dois sentidos**: você adiciona suas próprias gírias nas configurações, uma por linha no formato `origem=destino`. Seus termos têm prioridade sobre os nativos tanto no modo online quanto offline.
- **Tradução automática com fallback**: tenta o endpoint `translate-pa.googleapis.com` (usado pelo Endcord) e o clássico `translate.googleapis.com`, com timeout. Se a internet falhar, usa o dicionário completo sozinho e avisa uma vez.
- **Detecção automática de idioma**: não traduz PT→PT nem EN→EN.
- **Preservação**: menções, emojis personalizados, links e blocos/código inline são mantidos byte a byte.
- Botão **🌐** na barra de chat para ligar/desligar tudo.

## Como funciona

- **Envio (PT-BR → EN)**: aplica o dicionário do usuário + gírias/expressões PT→EN, chama o Google em `pt → en` e, se falhar, cai no dicionário completo.
- **Recebimento (EN → PT)**: aplica o dicionário do usuário + gírias/expressões EN→PT, chama o Google em `en → pt` e mostra a tradução abaixo da mensagem original. Se falhar, cai no dicionário completo.
- **Offline**: desligando "Tradução online (Google)", o dicionário completo (milhares de termos nos dois sentidos) é usado sozinho.
- Mensagens recebidas ficam em cache até reiniciar o app. Envio não tem preview.

## Instalação

No Endcord Mobile: **Configurações → Plugins → Adicionar plugin** e cole a URL terminando em `/`:

```
https://raw.githubusercontent.com/theusdev-pixel/opencode/main/
```

Ative **Slang Translate (sem chave)**. Nas configurações você pode:

- editar os dicionários PT→EN e EN→PT;
- ligar/desligar a tradução online e a detecção automática;
- escolher traduzir envio, recebimento e/ou suas próprias mensagens;
- tocar em **Testar tradução**.

## Formato do dicionário

PT → EN (campo "Suas gírias PT → EN"):

```
kk=lol
vlw=thanks
brabo=sick
meu termo=my term
```

EN → PT (campo "Suas gírias EN → PT"):

```
lol=kk
brb=já volto
no problem=sem problema
my term=meu termo
```

Uma entrada por linha, separada por `=`. Linhas inválidas são ignoradas. Entradas do usuário substituem as nativas da mesma chave.

## Atualizar depois de editar

A automação `Sync Slang Translate → opencode` observa a pasta
`Download/endcord-slang-translator-nokey/` a cada 5 minutos, recalcula o hash do `index.js`
e faz commit/push automaticamente. Para atualizar no Endcord, use **Refetch** no plugin e reinicie o app.

## Limites

- No modo offline, o dicionário traduz termo por termo (frases podem ficar mais literais); no modo online o Google cuida da gramática e o dicionário cobre as gírias.
- Termos muito curtos só são trocados quando formam palavra isolada.
- Mensagens com mais de 2000 caracteres, comandos `/` e blocos de código são ignorados no envio.
- Menções, emojis personalizados, links e código são preservados.
- Traduções recebidas ficam em cache até reiniciar o app.
