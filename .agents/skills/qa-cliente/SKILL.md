---
name: qa-cliente
description: Testa o Securo como um cliente, só pelo navegador, num agente novo que não conhece a implementação. Use depois de implementar algo, ou para conferir um ambiente local ou um deploy de teste, a partir de uma URL e de um objetivo em linguagem de usuário.
---

# QA cliente

Você prepara o ambiente e chama um agente novo para testar. Quem implementou não testa.

## 1. Abra o navegador

Na raiz do repositório:

```sh
S=.agents/skills/verify-securo/scripts/securo
$S launch && $S qa-open    # sem URL: sobe e usa o ambiente local da verify-securo
$S qa-open https://...     # com URL: só abre um navegador limpo nela
```

- Sem URL, nunca suponha `localhost:3000`: pode ser o Securo pessoal do dono, com dados reais.
- Deploy: só o ambiente de teste. Se não tiver certeza de que a URL é de teste, pergunte antes.
- Conta de teste: variáveis `QA_EMAIL` e `QA_PASSWORD`, ou `tmp/qa-cliente/conta.json` com `email` e `password` (o git ignora `tmp/`). O ambiente local já tem a dele. Nunca escreva a senha no pedido, no repo ou no relatório.

## 2. Chame um agente novo

Tem que ser contexto limpo: no Claude, a ferramenta Agent com um tipo que não seja `fork`; no Codex, um subagente sem o histórico, ou `codex exec` em outro processo, com rede liberada (o sandbox do Codex pede aprovação para o script, que usa `ps`). Mande só isto, preenchido:

```text
Leia .agents/skills/qa-cliente/testador.md e siga.
URL: <url>
Objetivo: <o que o usuário quer fazer e conferir, em linguagem de usuário>
Conta de teste: use fill_login(), que já sabe onde ela está.
```

Não mande diff, spec, resumo da implementação, arquivo alterado nem o resultado que você espera por conhecer o código. O objetivo diz o que o cliente quer, não como a tela funciona.

## 3. Feche e repasse

```sh
$S qa-close    # fecha o navegador, mantém relatório e screenshots
$S cleanup     # só se você subiu o ambiente local
```

Leia o relatório e olhe os screenshots antes de repassar. Repasse o veredito como veio: `falhou` e `não deu pra testar` não viram `passou`. Correção é outra tarefa; depois dela, rode de novo com outro agente novo.
