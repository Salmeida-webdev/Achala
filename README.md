# AchaLá

Plataforma demonstrativa de experiências e espaços em João Pessoa, com catálogo pesquisável, reservas, área do cliente e central de operação da equipe.

## Operação demonstrativa

- A reserva é confirmada na própria plataforma e não gera cobrança.
- Novas reservas podem ser feitas até duas horas antes da experiência.
- O cliente pode cancelar com ao menos 24 horas de antecedência e reagendar uma vez, com 12 horas de antecedência.
- A equipe pode abrir ou bloquear horários, fechar datas, ajustar capacidade, atualizar reservas, editar o catálogo, acompanhar clientes e exportar relatórios.
- Reservas ativas ocupam capacidade. Cancelamentos liberam vagas.
- As sessões da equipe ficam válidas por 30 dias e são encerradas ao sair.
- Todos os nomes, e-mails, códigos e registros são fictícios. Não use dados pessoais reais.

## Acessos de demonstração

Na tela **Acesso da equipe**, selecionar o perfil preenche os campos automaticamente:

- E-mail: `equipe@achala.demo`
- Senha: `AchaLaEquipe26`

Na área do cliente, use um código de reserva e o e-mail fictício associado a ele. A tela de reserva fornece os dados de acesso.

## Arquitetura

- **Aplicação:** Next.js App Router, React e TypeScript.
- **Hospedagem:** Netlify, com renderização e rotas de API suportadas pelo adaptador OpenNext automático.
- **Dados:** Cloudflare D1, configurado na conta de infraestrutura do projeto.
- **Acesso ao banco:** Worker `achala-db-api`, que mantém o D1 fora do navegador e só aceita chamadas autenticadas de servidor.
- **Segurança:** sessão de equipe assinada por token aleatório, cookie `HttpOnly`, `SameSite=Lax`, expiração em 30 dias e CSP por nonce para bloquear scripts inline não autorizados, inclusive o selo injetado pela Netlify.

## Configuração local

1. Instale as dependências com `npm ci`.
2. Copie `.env.example` para `.env.local` e configure o segredo privado do Worker Cloudflare.
3. Rode `npm run dev`.

Variáveis obrigatórias do servidor:

| Variável | Descrição |
| --- | --- |
| `ACHALA_DB_API_URL` | URL base do Worker no formato `https://<worker>.<subdominio>.workers.dev` |
| `ACHALA_DB_API_SECRET` | Mesmo valor do segredo Cloudflare `NETLIFY_API_SECRET` |

Nunca adicione o segredo real ao GitHub, ao navegador ou a variáveis iniciadas com `NEXT_PUBLIC_`.

## Verificações antes do deploy

```bash
npm run lint
npm run build
```

O deploy Next.js é configurado em `netlify.toml`. A política de conteúdo por nonce está em `proxy.ts`; as demais proteções HTTP ficam nas regras globais do Netlify.

## Banco e Worker Cloudflare

O Worker e a associação ao D1 estão documentados em `cloudflare/achala-db-api/`. O arquivo Wrangler usa marcadores no lugar dos identificadores da conta; substitua-os pelos valores da sua própria infraestrutura antes de publicar o Worker.
