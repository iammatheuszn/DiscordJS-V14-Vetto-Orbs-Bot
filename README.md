# Auto Quest

Bot de farm de missões do Discord com painel em Components V2.

## Comandos

- `/quest` envia o painel público.
- `/config` escolhe o canal de logs.

Os dois comandos são restritos ao owner definido no `config.json`.

## Como usar

1. Rode `/quest`.
2. Clique em `Conectar conta` e cole o token no formulário.
3. Abra `Meu painel`.
4. Escolha as missões e inicie o farm.

O bot aceita até 5 contas por usuário. O token fica criptografado e não aparece no chat.

## Instalação

```bash
npm install
copy config.json.example config.json
```

Preencha `token` e `ownerId` no `config.json` e rode:

```bash
npm start
```

Precisa de Node.js 22.4 ou mais novo.
