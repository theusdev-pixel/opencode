# Slang Translate (sem chave) — Endcord Mobile

Plugin para traduzir a conversa **PT-BR ↔ EN com gírias, sem precisar de API key**.

## O que mudou nesta versão

- **Dicionário editável nos dois sentidos**: você adiciona suas próprias gírias nas configurações, uma por linha no formato `origem=destino`. Seus termos têm prioridade sobre os nativos.
- **Dicionário nativo grande e detalhado:** 454 termos/expressões PT→EN e 517 EN→PT, organizados por categoria (risos, saudações, despedidas, handling, perguntas, elogios, xingamentos, humor, tempo, gamer/internet, relacionamento, dinheiro, estudo/trabalho, comida e expressões úteis). As cópias legíveis estão em `txt/dicionario-pt-en.txt` e `txt/dicionario-en-pt.txt`.
- **Tradução automática corrigida**: agora tenta dois endpoints (o clássico `translate.googleapis.com` e o `translate-pa.googleapis.com` usado pelo próprio Endcord), com timeout e fallback. Se a internet falhar, usa só o dicionário.
- **Detecção automática de idioma**: não traduz PT→PT nem EN→EN.
- **Preview removido**: a mensagem traduzida é enviada direto, sem pedir confirmação.
- Botão **🌐** na barra de chat para ligar/desligar tudo.

## Como funciona

1. As gírias conhecidas são trocadas por marcadores (`QZSL0ZQ`), para o tradutor não estragar o slang.
2. O texto vai para o Google Translate (sem chave) no idioma de destino.
3. Os marcadores voltam para as gírias correspondentes.
4. Se o Google falhar, o plugin usa apenas o dicionário local e avisa uma vez.

Envio: **PT-BR → inglês informal**. Recebimento: **inglês → PT-BR**, mostrado abaixo da mensagem original.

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
vlw=thx
brabo=sick
meu termo=my term
```

EN → PT (campo "Suas gírias EN → PT"):

```
lol=kk
brb=já volto
np=sem prob
my term=meu termo
```

Uma entrada por linha, separada por `=`. Linhas inválidas são ignoradas.

## Atualizar depois de editar

A automação `Sync Slang Translate → opencode` observa a pasta
`Download/endcord-slang-translator-nokey/` a cada 5 minutos, recalcula o hash do `index.js`
e faz commit/push automaticamente. Se quiser fazer na mão:

```sh
sha256sum index.js
```

Cole o resultado no campo `hash` do `manifest.json`, depois use **Refetch** no plugin.

## Limites

- O dicionário sozinho traduz só o que está cadastrado; a tradução completa depende do Google.
- Termos muito curtos podem ser ignorados se não formarem palavra isolada.
- Mensagens com mais de 2000 caracteres, comandos `/` e blocos de código são ignorados no envio.
- Menções, emojis personalizados, links e código são preservados.
- Traduções recebidas ficam em cache até reiniciar o app.
