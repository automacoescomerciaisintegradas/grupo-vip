# Contribuições

Obrigado por contribuir com o projeto Grupo VIP — Conexão Cliente.

## Antes de propor uma alteração

- Mantenha os textos em português do Brasil e consistentes com a proposta do grupo.
- Não invente prazos, benefícios, escassez, regras ou garantias.
- Não inclua credenciais, dados pessoais ou identificadores de campanha em commits.
- Preserve a acessibilidade, o layout mobile-first e a navegação por teclado.

## Links oficiais

Os destinos de entrada e atendimento estão configurados em `grupo-vip-b/index.html` e `grupo-vip-b/app.js`. Ao alterá-los, atualize ambos e confirme que todos os botões de entrada apontam para o convite oficial.

## Verificação

1. Abra `grupo-vip-b/index.html` em um navegador ou sirva a raiz do projeto por HTTP.
2. Confira o CTA principal, o CTA fixo após rolagem, o FAQ e os links do rodapé.
3. Gere novamente o arquivo distribuível:

   ```powershell
   python scripts\bundle_singlefile.py
   ```

4. Verifique também `dist/grupo-vip-b/index.html` antes da publicação.

