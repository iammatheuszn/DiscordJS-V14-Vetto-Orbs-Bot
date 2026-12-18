# Vetto Auto Quest

Farm de missões do Discord direto pelo token da conta. O bot mostra as quests disponíveis, roda o progresso e deixa o resultado no painel privado.

## Como funciona

O `/quest` publica o painel no canal. A pessoa conecta a conta pelo botão, abre o `Meu painel`, escolhe as missões e inicia o farm. O token fica criptografado no computador e não aparece no chat.

Dá para salvar até cinco contas e trocar entre elas. Cada conta tem seu próprio histórico.

O farm aceita 1x, 2x, 3x, 5x e 50x de paralelismo. O painel atualiza a cada cinco segundos.

## Comandos

- `/quest` envia o painel.
- `/config` escolhe o canal de logs.

Os dois comandos são restritos ao owner definido no `config.json`.

## Instalação

Node.js 22.4 ou mais novo.

```bash
npm install
copy config.json.example config.json
```

Preencha `token` e `ownerId`. O `guildId` é opcional, mas deixa os comandos disponíveis mais rápido.

```bash
npm start
```

Na primeira inicialização, o bot envia os emojis do painel para a própria aplicação e registra `/quest` e `/config`.

## Observações

O bot precisa de permissão para ver canais, enviar mensagens, anexar arquivos e ler o histórico.

O 50x abre até 50 missões ao mesmo tempo. Se o Discord limitar as requisições, o bot tenta de novo algumas vezes e pode marcar a missão como falha.
