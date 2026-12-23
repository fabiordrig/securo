# Ambiente de QA no Railway

Um projeto separado, só para teste, com dados inventados. A configuração está em `.railway/railway.ts` (Infrastructure as Code; o Railway não aceita mais `railway.json` em serviço novo e deixa de ler os existentes em 01/01/2027).

## O que sobe

| Serviço | Papel | Por quê |
|---|---|---|
| `Postgres` | imagem do Railway | já traz `vector` e `pgcrypto`, que as migrações criam |
| `Redis` | fila e limites de login | |
| `backend` | API, sem domínio público | roda a migração antes de cada deploy; volume em `/app/data` para anexos |
| `worker` | Celery com o beat embutido (`-B`) | um serviço a menos; vale só com um worker. A agenda recomeça a cada deploy: tarefa de 12 ou 24 h só roda se ele ficar ligado esse tempo |
| `frontend` | nginx, o único público | repassa `/api` para o backend pela rede interna |

Ficam fora: `mcp-server`, `plugins-runner` e `plugins-egress`, que o compose também deixa desligados.

## O que muda em relação ao compose

- **Build:** o Railway só aceita cache mount com o id do próprio serviço, por isso existe `.railway/backend.Dockerfile`. Ao subir a versão do Python ou do uv em `backend/Dockerfile`, suba lá também.
- **Rede:** `backend.railway.internal:8000`, em IPv4 e IPv6. O nginx já descobre o DNS da plataforma. `/api` sai do mesmo domínio da tela, então não há CORS no uso normal; `FRONTEND_URL` recebe o domínio público.
- **Volume:** pertence a um serviço só. Backup agendado fica indisponível (`BACKUP_STORAGE_SHARED=false`).
- **IP do cliente:** chegam ao backend três saltos (borda do Railway, proxy interno dela e o nginx), e o endereço da borda é público e varia. Por isso `TRUSTED_PROXY_HOPS=3` com confiança por posição. Só é seguro enquanto o backend não tiver domínio nem proxy TCP público.

## Segurança

- Nenhuma variável de banco, IA, e-mail ou OIDC. Não acrescente: este ambiente não recebe integração real.
- As senhas do Postgres e do Redis são geradas pelo Railway. A `SECRET_KEY` o app gera e guarda no próprio banco.
- `REGISTRATION_ENABLED=false` desde o início. A primeira conta nasce na tela de configuração, que some depois dela. Por isso o domínio só é criado no fim, e a conta logo em seguida.

## Criar

Precisa estar na `main` do fork: o Railway constrói a partir do GitHub, e o app do Railway no GitHub precisa ter acesso a `fabiordrig/securo`. Da raiz do repositório:

```sh
brew upgrade railway                       # a configuração exige a CLI 5.42.1 ou mais nova
npm ci --prefix .railway --ignore-scripts  # Node 22 ou mais novo

railway init --name securo-qa              # cria o projeto e liga esta pasta a ele
railway status                             # confira: securo-qa, production
railway config plan --project securo-qa    # só mostra; deve apenas criar
railway config apply --project securo-qa   # cria e faz o deploy
railway service list                       # repita até os cinco ficarem de pé
```

Pare se o `plan` mostrar outro projeto ou qualquer remoção.

Gere a conta de teste, publique e use a conta na hora:

```sh
mkdir -p tmp/qa-cliente
(umask 077; printf '{"email":"qa@example.com","password":"%s"}\n' "$(openssl rand -hex 16)" > tmp/qa-cliente/conta.json)

railway domain --service frontend --port 8080   # imprime a URL
S=.agents/skills/verify-securo/scripts/securo
$S qa-open https://<url>
$S qa - <<'PY'
go("/setup")
page.locator("input[type=password]").nth(1).wait_for()
fill_login()
page.locator("button[type=submit]").click()
page.wait_for_url(lambda url: not url.endswith("/setup"))
shot("conta-criada")
PY
$S qa-close

railway redeploy --service backend --yes   # passam a conhecer o domínio
railway redeploy --service worker --yes
```

Se aparecer login em vez da configuração inicial, alguém chegou antes: apague o projeto e recomece.

## Usar e atualizar

- Testar: skill `qa-cliente` com a URL do ambiente.
- Código: push na `main` do fork refaz só o serviço cujos arquivos mudaram, com migração antes.
- Configuração: edite `.railway/railway.ts`, depois `railway config plan` e `railway config apply`. Push sozinho não aplica esse arquivo, e recurso retirado dele é apagado. Não aplique um plano que avise de mudança destrutiva: a região do volume está fixada no arquivo por isso.

## Desligar e apagar

A cobrança de CPU e memória é por segundo de container ligado. Desligado, restam os volumes, com os dados. Religar leva cerca de um minuto e mantém domínio, contas e anexos.

```sh
for s in frontend worker backend Redis Postgres; do railway down --service $s --yes; done                       # desliga
for s in Postgres Redis backend worker frontend; do railway redeploy --service $s --from-source --yes; done  # religa
railway delete --project securo-qa                                                                             # apaga tudo, sem volta
```

## Custo

Preços de [railway.com/pricing](https://railway.com/pricing) e [docs.railway.com/pricing/plans](https://docs.railway.com/pricing/plans) em 23/12/2026: memória US$ 10 por GB-mês, CPU US$ 20 por vCPU-mês, volume US$ 0,15 por GB-mês, saída US$ 0,05 por GB, build grátis. O plano Hobby custa US$ 5 por mês e já inclui US$ 5 de uso, somados todos os projetos.

| Uso | Memória (0,7 a 0,9 GB) | CPU (0,02 a 0,05 vCPU) | Volume e saída | Total por mês |
|---|---|---|---|---|
| Ligado direto | US$ 7,00 a 9,00 | US$ 0,40 a 1,00 | até US$ 0,30 | US$ 7 a 10 |
| Ligado 40 h por semana | US$ 1,70 a 2,20 | US$ 0,10 a 0,25 | até US$ 0,30 | US$ 1,80 a 2,80 |

A memória foi medida no próprio Railway logo depois do primeiro deploy (cerca de 0,8 GB, metade no worker). Consumo do projeto: `railway usage projects --project securo-qa`. O modo serverless não ajuda: o worker consulta o Redis o tempo todo e mantém os dois acordados.

O limite rígido de gasto do Railway vale para o workspace inteiro e tira do ar todos os projetos. Prefira só o aviso: `railway usage limit set --target workspace --soft 10`.
