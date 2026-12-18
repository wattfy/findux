# Findux

App de finanças pessoais para celular: lance gastos falando ou digitando (a IA interpreta), acompanhe o orçamento por categoria, contas que se repetem, compras parceladas, importação de extrato (CSV/OFX) e carteira compartilhada.

## Como está montado

- `docs/`: o app (HTML, CSS e JavaScript puros), publicado pelo GitHub Pages em https://findux.duxdata.com.br/. Pode ser instalado na tela inicial do celular.
- Supabase, projeto **Findux**: login, banco de dados com regras de acesso (cada pessoa só vê as carteiras de que participa) e atualização ao vivo entre quem divide a carteira. O esquema está na migração `esquema_financas`, no histórico de migrações do projeto.
- `supabase/functions/interpretar/`: função do servidor que manda a frase para a API do Claude e devolve os lançamentos. Só atende usuários logados.

## Configuração que só você pode fazer (painel do Supabase)

1. **Authentication → URL Configuration**: em *Site URL* coloque o endereço do app e adicione o mesmo em *Redirect URLs*. Assim os links de confirmação de e-mail e de nova senha voltam para o app.
2. **Edge Functions → Secrets**: crie `ANTHROPIC_API_KEY` com uma chave do console da Anthropic. Sem ela o app funciona, mas usa a leitura simples por palavras-chave.
3. Depois que você e as pessoas da casa criarem suas contas, você pode desligar novos cadastros em **Authentication → Sign In / Providers → Allow new users to sign up**.

## Rodar localmente

Sirva a pasta `docs/` com qualquer servidor estático (por exemplo `npx serve docs`) e abra no navegador.
