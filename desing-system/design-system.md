# Sistema visual — Grupo VIP Conexão Cliente

Este guia documenta a identidade da rota `grupo-vip-b/`, voltada a convidar visitantes para o Grupo VIP — Conexão Cliente no WhatsApp, e da ferramenta `promocoes/`, que prepara mensagens de ofertas. A página principal da raiz (`index.html`) ainda tem uma identidade ACI diferente; não misture os dois temas sem uma decisão explícita de marca.

## Direção visual da rota

- Superfícies claras, quentes e editoriais para uma experiência acolhedora.
- Verde como cor primária dos CTAs e dos estados relacionados ao WhatsApp.
- Cartão de conteúdo centralizado e mobile-first, com largura máxima de 560 px.
- A ferramenta `promocoes/` pode usar uma área de trabalho mais larga, mantendo as mesmas cores, tipografia, superfícies e estados de foco.
- Tipografia Archivo para títulos e Figtree para textos corridos.
- Ícones SVG inline e ilustrações vetoriais locais para evitar dependência de imagens externas.

## Tokens CSS principais

| Categoria | Tokens |
|---|---|
| Superfície | `--bg-canvas: #F3EADB`, `--bg-card: #FBF6EC`, `--bg-elevated: #FFFCF6`, `--bg-subtle: #F6EDDD` |
| Texto | `--text-primary: #2E2822`, `--text-body: #4A4136`, `--text-secondary: #6B5E4C`, `--text-muted: #8A7C68` |
| Ação | `--cta-bg: #1BA65C`, `--cta-bg-hover: #169954`, `--cta-lip: #14804A`, `--cta-text: #FFFFFF` |
| Destaques | `--brand-kicker: #8A6A3C`, `--accent-warm: #B8763A`, `--green-ink: #17803D`, `--green-bright: #4FCC8A` |
| Bordas | `--border-soft: #EDE0CB`, `--border-strong: #E7D9C3`, `--border-dark: #46402F` |
| Tipografia | `--font-display: Archivo`, `--font-sans: Figtree` |

Os tokens e componentes completos estão em [style.css](../grupo-vip-b/style.css).

## Componentes

- `.vip-card`: superfície central da página.
- `.vip-hero`: identidade, proposta principal e botão de entrada.
- `.vip-cta-btn`: CTA verde de largura total com estado tátil.
- `.vip-group-note`: aviso informativo sobre os links e o canal do grupo.
- `.vip-perks`, `.vip-carousel`, `.vip-steps`: resumo, categorias e fluxo de entrada.
- `.vip-faq-*`: acordeão acessível com `aria-expanded`.
- `.vip-sticky-bar`: CTA fixo exibido após rolagem.
- `.vip-footer-links`: links do projeto, documentação, suporte e repositório.

## Acessibilidade e movimento

- Manter rótulos de CTA descritivos e estado de acordeão anunciado com `aria-expanded`.
- Preservar foco visível, contraste de texto e áreas de toque confortáveis.
- Respeitar `prefers-reduced-motion` em animações novas ou modificadas.
- Usar `rel="noopener noreferrer"` em links externos com `target="_blank"`.

## Arquivos de referência

- [Página da rota](../grupo-vip-b/index.html)
- [Estilos da rota](../grupo-vip-b/style.css)
- [Interações da rota](../grupo-vip-b/app.js)
