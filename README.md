# Slang Translate — versão sem chave (Endcord Mobile)

Traduz **PT-BR com gírias → EN informal** ao enviar e **EN → PT-BR com gírias** ao receber,
**sem precisar de API key**. Usa dois mecanismos:

1. **Dicionário local** de gírias/abreviações (`kk→lol`, `vlw→thx`, `brabo→sick`, `lol→kk`, `brb→já volto`, `u→vc`, …).
2. **Google Translate gratuito**, o mesmo endpoint que o próprio Endcord usa, para o resto do texto.

As gírias são trocadas por marcadores antes de mandar pro Google, então elas não são "detonadas"
pela tradução automática. Depois os marcadores são trocados de volta.

## Recursos

- Botão **🌐** na barra de mensagem para ligar/desligar tudo.
- Envio: PT-BR → inglês informal, com **preview** opcional antes de enviar.
- Recebimento: tradução aparece abaixo da mensagem original.
- **Modo offline:** desligando "Usar Google Translate", o plugin usa só o dicionário local — funciona sem internet.
- Se o Google falhar, cai automaticamente para o dicionário e avisa uma vez.

## Instalação

1. Coloque `index.js` e `manifest.json` na raiz de um repositório GitHub.
2. No Endcord: **Configurações → Plugins → Adicionar plugin**, com a URL terminando em `/`:
   ```
   https://raw.githubusercontent.com/SEU_USUARIO/SEU_REPO/main/
   ```
3. Ative **Slang Translate (sem chave)** e toque em **Testar tradução** nas configurações.

Não há campo de chave, endereço ou modelo. O dicionário já vem embutido.

## Atualizar depois de editar

Sempre que mudar `index.js`, recalcule o hash:

```sh
sha256sum index.js
```

E cole o resultado no campo `hash` do `manifest.json`. Depois use **Refetch** ou reinicie o app.

## Limites

- A tradução "cheia" depende do Google Translate; o dicionário sozinho traduz só as gírias cadastradas.
- Mensagens com mais de 2000 caracteres, comandos `/` e blocos de código são ignorados no envio.
- Menções, emojis personalizados, links e código são preservados.
- Traduções recebidas ficam em cache até reiniciar o app.
- Dicionário é limitado: se uma gíria sua não estiver na lista, ela passa pelo Google e pode sair literal.
