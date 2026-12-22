# Arquitetura de Referência, Forense de Bundle, PRDs e Prompts — Mini-Site Bridge de Comunidade VIP (`/grupo-vip-b/`)

> **Escopo deste Documento (`docs.md`)**
> Análise técnica aprofundada (engenharia reversa limpa / *clean-room*) da arquitetura, empacotamento, rotas dedicadas, integrações reais, operação de tráfego/automações, PRDs modulares, mapeamento com o projeto local (`C:\spe-landing`), biblioteca de prompts reconstruídos e fluxo de criação, depuração e deploy via Terminal/IDE — **100% white-label (sem cópia de nomes de marca)**.

---

## 1. Forense do Bundle e Confirmação da Rota Dedicada

### 1.1 Arquitetura de Hospedagem e Teste A/B por Rota Dedicada
A inspeção de cabeçalhos HTTP, árvore de rotas públicas e artefatos servidos confirma que o domínio de referência opera uma arquitetura **híbrida com isolamento de rota dedicada para tráfego pago do Instagram**:

| Rota | Tecnologia Detectada | Peso Inicial | Papel na Operação | Tracking & Destino |
| :--- | :--- | :--- | :--- | :--- |
| `/` (Raiz) | WordPress 7.1.5 + Tema padrão (`twentytwentyfive`) | ~72 KB + assets externos | Casca institucional não configurada (não recebe tráfego direto de anúncios) | Plugin genérico `PixelYourSite` (`PageView`) |
| `/grupovip/` (Variante A — Controle) | WordPress (`page-id-19`) + Elementor 4.0.5 (`elementor_canvas`) + jQuery 3.7.1 | ~53 KB HTML + múltiplos CSS/JS/fontes externas | Presell legada curta de dobra única | Apenas `PageView` via plugin; CTA aponta para slug genérico no roteador de grupos (`/i/<slug-controle>`) |
| **`/grupo-vip-b/` (Variante B — Rota Dedicada)** | **HTML Single-File Autoextraível (`__bundler/*`) + `dc-runtime` + React 18.3.1 UMD** | **~553 KB total (zero requests bloqueantes de renderização)** | **Rota estática dedicada para tráfego pago (`utm_source=ig`) em teste A/B de alta conversão** | **`PageView` nativo no `<head>` + evento `Lead` em todos os 3 CTAs + hash exclusivo no roteador (`/i/<hash-variante-b>`)** |

**Infraestrutura de Borda e Servidor:**
- **Servidor Web:** Apache com camada de cache estático (`SpeedyCache`, header `x-speedycache-source: Server`).
- **Política de Cache:** `CDN-Cache-Control: max-age=1296000` (15 dias em cache público), garantindo resposta imediata sob picos de cliques vindos de Reels/Stories no navegador interno (*In-App WebView*) do Instagram.

---

### 1.2 Desempacotamento Técnico do Bundle (`raw_bundle.html`)
Diferente de uma aplicação Vite/Next.js tradicional dividida em dezenas de arquivos externos em `/assets/*.js`, a rota `/grupo-vip-b/` entrega um **Bundle Monolítico Autoextraível (*Self-Unpacking Single-File Bundle*)** gerado por um compilador de Design Components (`dc-runtime`, compilado com `bun run build`):

```text
/grupo-vip-b/index.html (553 KB)
├── Shell Inicial Crítico (<style> inline + #__bundler_thumbnail SVG + "Unpacking...")
├── Bootloader Assíncrono (DecompressionStream('gzip') + Blob URLs + CSP Bypass)
├── <script type="__bundler/manifest"> (9 assets compactados em Gzip + Base64)
│   ├── [00] text/plain (0 B)        → Fallback neutralizado para tag <noscript>
│   ├── [01] text/javascript (69 KB) → Runtime declarativo `dc-runtime` (<x-dc>, <sc-for>, <sc-if>, DCLogic)
│   ├── [02] text/javascript (11 KB) → react@18.3.1/umd/react.production.min.js
│   ├── [03] text/javascript (132 KB)→ react-dom@18.3.1/umd/react-dom.production.min.js
│   ├── [04..06] font/woff2 (81 KB)  → Família Display `Archivo` (pesos 600, 700, 800; latin/latin-ext)
│   └── [07..08] font/woff2 (30 KB)  → Família Corpo `Figtree` (pesos 400, 500, 600, 700; latin/latin-ext)
├── <script type="__bundler/ext_resources"> (Mapeamento CDN → UUID local)
└── <script type="__bundler/template"> (295 KB: 27 KB de código `<x-dc>` + 7 imagens WebP Base64 inline)
```

**Por que essa arquitetura de empacotamento converte mais no Instagram WebView?**
1. **Zero Waterfall de Rede:** O WebView do Instagram em redes móveis (4G/5G instável) sofre alta latência de DNS/TLS em múltiplos requests externos (Google Fonts, CDNs de imagens, chunks JS). Embutir fontes `.woff2` como `data:font/woff2;base64,...` e imagens `.webp` otimizadas elimina `FOUT` (*Flash of Unstyled Text*) e imagens quebradas.
2. **Splash Instantâneo:** Enquanto o `DecompressionStream('gzip')` descompacta os 9 pacotes em paralelo via `Promise.all` (~15–40 ms), o usuário já vê o fundo quente (`#F3EADB`) sem tela branca.

---

### 1.3 Inspeção do Chunk Específico da Tela (`<x-dc>` + `DCLogic`)
Ao abrir o chunk principal da tela (`__bundler/template`), confirmamos toda a lógica declarativa, propriedades de edição e integrações reais:

#### Propriedades Expostas no Schema do Componente (`data-props`)
O artefato foi construído como um template parametrizável com 3 chaves de configuração rápida:
- `ctaUrl` (`string`) — Link único do hub redirecionador de grupos de WhatsApp.
- `showStickyCta` (`boolean`, padrão `true`) — Liga/desliga a barra flutuante inferior pós-rolagem.
- `scarcityBar` (`boolean`, padrão `true`) — Liga/desliga a faixa de aviso de limite físico de vagas do grupo.

#### Estado Interno e Ciclo de Vida (`class Component extends DCLogic`)
- **Estado Inicial:** `{ open: 0, scrolledPastFold: false }`
  - *Detalhe de CRO:* O índice `open: 0` deixa a **primeira pergunta do FAQ já aberta por padrão** (*"Preciso pagar alguma coisa? → Não..."*), eliminando a principal objeção financeira sem exigir clique.
- **Gatilho de Rolagem (`componentDidMount`):**
  - Usa `React.createRef()` no bloco Hero (`heroRef`) e registra `window.addEventListener("scroll", this.onScroll, { passive: true })`.
  - Calcula `threshold = el ? el.offsetHeight * 0.3 : window.innerHeight * 0.3`.
  - Assim que o usuário rola **30% da altura do Hero**, `scrolledPastFold` vira `true` e renderiza o **Sticky CTA Pílula Pulsante** no rodapé fixo, evitando poluição visual no topo da página.

---

## 2. Verificação de Integrações Reais, Operação e Automações

A abertura completa do chunk da tela confirma que **não há chamadas de API proprietárias ocultas, banco de dados local nem formulários de captura na landing page**. Toda a inteligência operacional é desacoplada em 4 camadas enxutas:

```mermaid
flowchart LR
    A["Anúncio Pago Instagram\n(Reels / Stories + UTMs + fbclid)"] --> B["Rota Dedicada /grupo-vip-b/\n(Single-File Bundle em Cache)"]
    B -->|"Boot: fbq('track','PageView')"| C["Meta Ads Pixel\n(Otimização de Algoritmo)"]
    B -->|"Clique CTA: fbq('track','Lead')"| C
    B -->|"Redirecionamento Direto\n(Zero Formulário)"| D["Hub Rotacionador de Grupos\n(Gerenciador SaaS Multi-Grupo)"]
    D -->|"Verifica Lotação < 1.024"| E["Grupo VIP #01..#N\n(Somente Admins Postam)"]
    F["Motor de Curadoria & Afiliados\n(Links c/ Cupom + Deep-Link)"] -->|"Disparo Simultâneo Agendado"| E
```

### 2.1 Integrações Reais Confirmadas no Código
1. **Meta Pixel Nativo (Client-Side):**
   - Carregado de forma assíncrona via `https://connect.facebook.net/en_US/fbevents.js`.
   - Dispara `PageView` no carregamento e `Lead` via handler `trackLead` acoplado aos **3 botões de conversão** (Hero, Rodapé Escuro e Barra Flutuante).
   - *Evolução de Engenharia detectada entre rotas:* Na rota `/grupovip/` (Variante A), apenas o evento `PageView` existia; na rota `/grupo-vip-b/` (Variante B), adicionou-se o disparo explícito de `Lead` no clique para treinar o algoritmo da Meta por intenção real de entrada no grupo, não por visitas acidentais.
2. **Hub Externo de Redirecionamento e Gestão de Grupos (Padrão `SendFlow` / `Joinotify` / Custom Router):**
   - Os 3 CTAs apontam para um link curto de campanha dedicado à Variante B (`/i/<campaign_id>`), separado do link da Variante A.
   - Isso permite medir a **taxa real de entrada no WhatsApp** (*Click-to-Join Rate*) por variante de página, corrigindo a perda de atribuição natural entre o clique no WebView e a confirmação do botão *"Entrar no grupo"* dentro do app WhatsApp.
3. **Parâmetros de Aquisição Paga (Meta Ads URL Template):**
   - A URL de entrada recebe parâmetros dinâmicos completos da Meta:
     - `utm_medium=paid`
     - `utm_source=ig`
     - `utm_id={{campaign.id}}`
     - `utm_campaign={{campaign.id}}`
     - `utm_term={{adset.id}}`
     - `utm_content={{ad.id}}`
     - `fbclid=...`

> [!TIP]
> **Oportunidade de Melhoria Arquitetural Identificada na Engenharia Reversa:**
> No código de referência, `ctaHref` é uma string estática e **não repassa automaticamente as UTMs/`fbclid` da URL de entrada** para o redirecionador, além de não gerar `eventID` único para desduplicação com a Conversions API (CAPI). Nos padrões e prompts da Seção 5 e 6 abaixo, já incluímos o **UTM Passthrough Automático + Event ID Deduplication** para elevar a nota de correspondência de eventos (*Event Match Quality*).

### 2.2 Como Ela Desenvolve Produtos, Opera e Automatiza
1. **Desenvolvimento Ágil de Produtos (AI-First Static Shipping):**
   - Em vez de depender de construtores pesados de WordPress/Elementor (que geram CSS bloqueante, jQuery e baixa nota de performance mobile), a equipe prototipa variantes inteiras de páginas de alta conversão em compiladores visuais assistidos por IA, exporta como **artefato estático autocontido** e publica em subdiretórios isolados (`/grupo-vip-b/`, `/grupo-vip-c/`) no mesmo domínio aquecido.
2. **Modelo Operacional (Bridge de Curadoria + Afiliação Escalonada):**
   - **Fricção Zero na Entrada:** Não pede nome, e-mail nem telefone na página. O clique abre diretamente o convite do grupo no WhatsApp (`target="_blank" rel="noopener"`).
   - **Governança Silenciosa:** Grupos trancados onde **somente administradores publicam**, reduzindo drasticamente a taxa de saída (*churn* de grupo) causada por conversas paralelas ou spam.
   - **Monetização:** Curadoria diária de ofertas reais e promoções relâmpago com cupons ocultos e **links de afiliados com deep-link** (que abrem diretamente o app da varejista no celular do membro, onde o usuário já está logado e com cartão salvo), com aviso transparente de comissionamento no rodapé.
3. **Automações de Bastidores:**
   - **Transbordo Automático de Grupos (Auto-Overflow):** Como o WhatsApp impõe limite rígido por grupo (1.024 membros), o hub redirecionador monitora a ocupação via webhook/API e, ao atingir ~950–1.000 membros, redireciona o mesmo link de campanha para o próximo grupo pré-criado (`Grupo #02`, `Grupo #03`...), **sem nunca editar o link do anúncio na Meta** (evitando resetar a fase de aprendizado da campanha).
   - **Disparo Multigrupo Unificado:** Uma única postagem formatada (Foto + Preço De/Por + Cupom copiável + Link rastreado) é replicada simultaneamente por bot/API para dezenas de grupos numerados em fila controlada.

---

## 3. Mapeamento de Módulos: Seu Projeto (`C:\spe-landing`) vs. Padrão Rota Dedicada

Analisando os arquivos atuais do seu workspace ([index.html](file:///C:/spe-landing/index.html), [style.css](file:///C:/spe-landing/style.css) e [script.js](file:///C:/spe-landing/script.js)), temos duas arquiteturas complementares que podem coexistir no mesmo repositório:

| Dimensão / Módulo | Projeto Atual (`/` — [index.html](file:///C:/spe-landing/index.html)) | Padrão Extraído (`/grupo-vip-b/` — Bridge VIP) | Estratégia Recomendada para seu Produto |
| :--- | :--- | :--- | :--- |
| **Objetivo do Funil** | Venda Direta Low-Ticket (`R$ 97`) com VSL (`VTurb`) | Captura Instantânea em Grupo VIP Gratuito (WhatsApp) | Usar `/grupo-vip-b/` para tráfego frio de baixo CPL e nutrir/ofertar o produto principal dentro do grupo |
| **Largura de Layout** | Desktop/Wide (`max-width: 1140px`) | Mobile Card Centrado (`max-width: 560px`) | Manter `560px` na rota `/grupo-vip-b/` (100% desenhado para o polegar no Instagram) |
| **Sistema Visual** | Dark SaaS Neon (`#09060F`, gradientes Roxo/Pink/Laranja) | Editorial Claro Acolhedor (`#F3EADB` / `#FBF6EC`, Verde Tátil `#1BA65C`) | Parametrizar tokens CSS (`:root`) permitindo tema Claro Editorial ou Dark Confiável conforme o nicho |
| **Tipografia** | `Poppins` (títulos) + `Inter` (corpo) via Google CDN | `Archivo` (800 condensada) + `Figtree` (400–700) local | Parear display geométrica forte (`800`) + sans humanista legível (`15px–16px`) |
| **Mídia no Hero** | Player VSL (`vturb-smartplayer`) + contador online | Imagem Hero 16:9 estática ultra-leve + pílula de status | Em Bridge de Grupo Gratuito, imagem estática converte mais rápido que vídeo (clique em < 5 segundos) |
| **Prova de Valor** | Seções longas: Dor vs Solução (`#sobre`), Barras (`#resultados`), 3 Personas, 6 Módulos, 6 Depoimentos | Grade compacta 2x2 de benefícios (`perks`) + Carrossel horizontal `scroll-snap` (`categories`) | Substituir blocos extensos de texto por carrossel horizontal arrastável do que é entregue no grupo |
| **Quebra de Atrito** | Garantia de 7 dias (`#garantia`) + Bio (`#perfil`) | 3 Passos (`Como funciona`) + 4 Regras (`Combinado do grupo`) | Essencial em grupos: deixar explícito que *só admins postam* e que *o número fica protegido* |
| **FAQ** | 6 itens fechados por padrão (`toggleFaq` em [script.js](file:///C:/spe-landing/script.js#L45-L60)) | 4 itens curtos com o **item #1 já aberto no carregamento** | Abrir o item #1 por padrão respondendo à maior objeção imediata |
| **CTA Persistente** | Botão no topo da navbar (`#nav`) + CTAs de ancoragem `#preco` | **Sticky Pill CTA flutuante** ativado após 30% de scroll do Hero | Implementar Sticky CTA pós-dobra com listener `{ passive: true }` e animação sutil de pulso |
| **Rastreamento** | Sem camada dedicada de Pixel/UTM em [script.js](file:///C:/spe-landing/script.js) | Meta Pixel `PageView` + `Lead` nos 3 CTAs | Padronizar módulo de telemetria (`PageView` + `Lead` + repasse automático de UTMs/`fbclid`) |

---

## 4. Especificação de PRDs / Módulos White-Label (Sem Nomes de Marca)

Abaixo estão os **10 módulos de engenharia** extraídos e padronizados de forma genérica para que você possa replicar em qualquer nicho (ofertas, IA, automação, achadinhos, alertas VIP, comunidade gratuita).

### `PRD-01` — Shell Mobile-First & Topbar de Status ao Vivo
- **Objetivo:** Ancorar identidade visual e urgência legítima nos primeiros `80px` da tela sem menu de navegação que desvie cliques.
- **Regras de UI/UX:**
  - Container principal centrado com `max-width: 560px`, sombra suave lateral no desktop e `100%` da largura no mobile.
  - Esquerda: Identidade tipográfica em 2 linhas (`font-weight: 800`, caixa alta, sem depender de logo pesado em PNG).
  - Direita: Pílula de status (`border-radius: 999px`) com ponto pulsante (`animation: 1.8s infinite`) + rótulo curto (`VAGAS ABERTAS` / `POUCAS VAGAS`).
  - **Proibido:** Links externos de menu, redes sociais ou rodapé navegável que tirem o visitante da rota de conversão.

### `PRD-02` — Hero de Conversão Direta (Acima da Dobra)
- **Objetivo:** Comunicar promessa quantificada + mecanismo + ação gratuita em menos de 4 segundos de leitura.
- **Componentes Internos:**
  1. `H1` (`32px–34px`, `line-height: 1.04`, `text-wrap: balance`): Promessa principal com destaque cromático no ganho tangível (ex.: economia, velocidade ou benefício diário).
  2. Subtítulo (`15.5px`, `line-height: 1.5`, `text-wrap: pretty`): Explicação em 2 linhas de como a curadoria/entrega funciona sem esforço do membro.
  3. Quadro Visual `16:9` (`border-radius: 18px`, `overflow: hidden`): Criativo estático demonstrando os itens/entregáveis reais.
  4. **Botão CTA Primário Tátil:** Largura `100%`, altura generosa (`padding: 19px 20px`), ícone nativo do mensageiro à esquerda, sombra sólida inferior (`box-shadow: 0 6px 0 0`) simulando botão físico clicável (`translateY(3px)` no `:active`).
  5. Micro-copy Antiatrito logo abaixo do botão: `100% gratuito · Sem spam · Saia quando quiser`.

### `PRD-03` — Barra Condicional de Escassez Técnica (`scarcityBar`)
- **Objetivo:** Justificar racionalmente por que a entrada é limitada sem parecer escassez falsa.
- **Regra de Negócio:** Renderização controlada por flag booleana (`config.scarcityBar`).
- **Padrão de Copy:** Explicar a limitação técnica real da plataforma de destino (ex.: limite máximo de participantes por grupo do aplicativo de mensagens, levando excedentes para fila de espera).

### `PRD-04` — Matriz 2x2 de Pilares de Valor (`perks`)
- **Objetivo:** Permitir leitura diagonal rápida dos 4 diferenciais da comunidade.
- **Estrutura de Dados:** Array de 4 objetos `{ stat: string, label: string }`.
- **Padrão CSS:** Grid `1fr 1fr` com `gap: 1px` sobre fundo de cor de borda, criando divisórias internas de `1px` perfeitas sem bordas duplicadas.

### `PRD-05` — Vitrine Horizontal com Scroll-Snap (`categories`)
- **Objetivo:** Mostrar tangibilidade do conteúdo que chega no grupo através de navegação horizontal nativa por toque.
- **Estrutura de Dados:** Array de `4 a 8` objetos `{ id: string, name: string, note: string, imageSrc: string }`.
- **Requisitos Técnicos:**
  - `display: flex; overflow-x: auto; scroll-snap-type: x mandatory; -webkit-overflow-scrolling: touch;`
  - Cards com largura fixa (`width: 220px; flex: 0 0 auto; scroll-snap-align: start;`), imagem vertical/retrato (`height: 260px; object-fit: cover`) + título curto + nota de 2 a 4 palavras.
  - Dica explícita de usabilidade no subtítulo da seção: `Arraste para o lado →`.

### `PRD-06` — Fluxo "Como Funciona" em 3 Passos (`steps`)
- **Objetivo:** Eliminar insegurança sobre formulários ocultos, cobranças ou exposição de telefone.
- **Estrutura de Dados:** 3 etapas numeradas (`1`, `2`, `3`):
  - Passo 1: Ação imediata sem cadastro/formulário.
  - Passo 2: Entrada instantânea com garantia de privacidade de dados/número.
  - Passo 3: Consumo passivo e decisão livre do membro.

### `PRD-07` — Governança / "Combinado da Comunidade" (`rules`)
- **Objetivo:** Neutralizar o medo de grupos barulhentos que travam o celular.
- **Padrão Visual:** Lista vertical enxuta (4 itens) com ícone SVG de confirmação (`check` circular verde) garantindo: publicação exclusiva da moderação, curadoria direta com código/cupom, alertas em tempo real e tolerância zero a correntes/spam.

### `PRD-08` — FAQ Enxuto com Estado Inicial Aberto (`faq`)
- **Objetivo:** Resolver as 4 objeções finais (preço, volume de mensagens, papel da curadoria, facilidade de saída).
- **Comportamento de Estado:**
  - Accordion controlado onde apenas 1 item fica aberto por vez (`activeIndex`).
  - **Inicialização obrigatória em `activeIndex = 0`** (primeira resposta visível sem clique).
  - Ícone chevron com transição suave `rotate(180deg)` quando aberto.

### `PRD-09` — Bloco de Fechamento em Alto Contraste + Aviso Legal
- **Objetivo:** Criar ruptura visual no fim da página para capturar quem leu até o final.
- **Padrão Visual:** Inversão cromática (fundo escuro `#2E2822` ou superfície contrastante sobre página clara), headline curta recapitulando o benefício máximo, segundo CTA completo e rodapé transparente de isenção de responsabilidade (curadoria independente, variação de estoque/preço e divulgação de links parceiros/afiliados).

### `PRD-10` — Sticky CTA Pós-Dobra & Motor de Telemetria (`tracking`)
- **Objetivo:** Manter o botão de entrada sempre ao alcance do polegar durante a leitura e registrar conversões limpas.
- **Regras Técnicas:**
  - Invisível no carregamento inicial; exibido somente quando `window.scrollY > heroElement.offsetHeight * 0.3` (controlado por `scroll` passivo ou `IntersectionObserver`).
  - Container externo com `pointer-events: none` e gradiente `transparent -> cor de fundo`, permitindo clicar nos elementos laterais sem bloqueio; botão interno pílula com `pointer-events: auto` e animação suave de escala (`1 -> 1.02`).
  - **Motor de Telemetria & UTMs:**
    1. Lê `utm_source`, `utm_medium`, `utm_campaign`, `utm_content`, `utm_term` e `fbclid` de `window.location.search`.
    2. Anexa esses parâmetros de forma segura ao `ctaUrl` de todos os botões (`buildTrackedUrl(baseCtaUrl)`).
    3. No clique, gera `eventId` único, dispara `fbq('track', 'Lead', { content_category: 'vip_group' }, { eventID: eventId })` e abre o hub redirecionador.

---

## 5. Padrões de Arquitetura Extraídos (Design Tokens & Código Base)

### 5.1 Tokens Visuais White-Label (Tema Editorial de Alta Confiança)
```css
:root {
  /* Superfícies */
  --bg-canvas:      #F3EADB;
  --bg-card:        #FBF6EC;
  --bg-elevated:    #FFFCF6;
  --bg-subtle:      #F6EDDD;
  --bg-footer-dark: #2E2822;

  /* Bordas */
  --border-soft:    #EDE0CB;
  --border-strong:  #E7D9C3;

  /* Tipografia */
  --text-primary:   #2E2822;
  --text-secondary: #6B5E4C;
  --text-muted:     #8A7C68;
  --accent-warm:    #B8763A;

  /* Ação Primária (Conversão Mensageiro) */
  --cta-bg:         #1BA65C;
  --cta-bg-hover:   #169954;
  --cta-lip-shadow: #14804A;
  --cta-text:       #FFFFFF;
  --badge-bg:       #EDF7F0;
  --badge-border:   #D8E9DC;
  --badge-text:     #17803D;

  /* Famílias Tipográficas */
  --font-display:   'Archivo', system-ui, -apple-system, sans-serif;
  --font-sans:      'Figtree', system-ui, -apple-system, sans-serif;
}
```

---

## 6. Biblioteca de Prompts Extraídos / Reconstruídos (Prontos para Uso)

Estes prompts foram reconstruídos diretamente a partir da estrutura real do artefato desempacotado (`<x-dc>`, `DCLogic`, tokens, arquitetura de copy e telemetria), **100% limpos de marcas de terceiros**, prontos para colar em qualquer IDE com IA ou gerador de interfaces.

### Prompt 1 — Prompt Mestre (Geração Completa da Rota Dedicada `/grupo-vip-b/`)
```markdown
Atue como Engenheiro Frontend Sênior especialista em CRO Mobile para tráfego pago de Instagram (In-App WebView).
Construa uma Landing Page Bridge White-Label na rota dedicada `/grupo-vip-b/` para entrada gratuita em um Grupo VIP no WhatsApp, sem bibliotecas pesadas externas, otimizada para First Contentful Paint abaixo de 300ms.

### Parâmetros Configuráveis no Topo do Script (`APP_CONFIG`)
- `brandTop`: "[LINHA_SUPERIOR_IDENTIDADE]"
- `brandMain`: "[NOME_COMUNIDADE_VIP]"
- `ctaUrl`: "[URL_HUB_REDIRECIONADOR_GRUPO]"
- `metaPixelId`: "[SEU_PIXEL_ID]"
- `showStickyCta`: true
- `scarcityBar`: true

### Arquitetura Visual e Layout
1. Container central mobile-first com `max-width: 560px` centralizado sobre fundo `--bg-canvas: #F3EADB`, cartão principal `--bg-card: #FBF6EC` e borda `#E7D9C3`. Zero menu de navegação superior.
2. Tipografia pareada: `Archivo` (peso 700/800, tracking `-0.02em`) para headlines/botões e `Figtree` (peso 400/500/600) para leitura fluida.
3. Botões CTA com estética tátil 3D: fundo `#1BA65C`, texto branco `18.5px` peso `800`, `border-radius: 14px`, sombra inferior sólida `0 6px 0 0 #14804A`, efeito `:hover` (`translateY(-2px)`) e `:active` (`translateY(3px)` com sombra reduzida `0 2px 0 0`).

### Módulos Obrigatórios na Ordem Exata
1. **Topbar Compacta:** Identidade tipográfica em duas linhas à esquerda + pílula de status ao vivo à direita (`#EDF7F0`, ponto verde pulsante + texto "RESTAM POUCAS VAGAS").
2. **Hero Direto:** H1 forte com benefício tangível destacado em `#17803D` (`text-wrap: balance`), subtítulo curto de 2 linhas, container visual `aspect-ratio: 16/9` (`border-radius: 18px`), botão CTA primário com ícone SVG do WhatsApp e micro-copy "100% gratuito · Sem spam · Saia quando quiser".
3. **Barra de Escassez Técnica (`scarcityBar`):** Tag "VAGAS" (`#B8763A`) explicando que o WhatsApp limita o número de membros por grupo e que o excedente vai para fila de espera.
4. **Matriz 2x2 de Pilares (`perks`):** Grid `1fr 1fr` com divisórias de `1px` (`#EDE0CB`) destacando 4 pilares curtos (ex.: Grátis, Diário, Exclusivo, Sem Spam).
5. **Carrossel Horizontal (`categories`):** Lista horizontal com `scroll-snap-type: x mandatory` de 6 cards (`220px x 260px` foto + título + subtítulo curto) demonstrando as categorias entregues no grupo.
6. **Como Funciona (`steps`):** 3 cards numerados (`1`, `2`, `3`) reforçando: toque direto sem formulário, privacidade do número e liberdade de escolha.
7. **Combinado da Comunidade (`rules`):** 4 itens com ícone SVG de check verde reforçando que apenas administradores publicam.
8. **Perguntas Rápidas (`faq`):** Accordion de 4 perguntas onde o item `0` inicia aberto por padrão (`openIndex = 0`) e apenas um item fica aberto por vez.
9. **Fechamento Escuro (`#2E2822`):** Headline contrastante com destaque em `#4FCC8A`, CTA completo e nota legal transparente sobre curadoria e links de afiliados/parceiros.
10. **Sticky CTA Pós-Dobra (`showStickyCta`):** Barra fixa inferior com fundo em gradiente transparente→`#F3EADB`, botão pílula pulsante (`border-radius: 999px`) que só aparece quando `window.scrollY > heroHeight * 0.3` (via event listener `{ passive: true }`).

### Regras de Engenharia e Telemetria
- Capture automaticamente todas as UTMs (`utm_source`, `utm_medium`, `utm_campaign`, `utm_content`, `utm_term`, `fbclid`) de `window.location.search` e anexe-as dinamicamente ao `href` de todos os 3 CTAs.
- No carregamento, inicialize o Meta Pixel (`PageView`) se `metaPixelId` estiver preenchido.
- No clique de qualquer um dos 3 CTAs, dispare `fbq('track', 'Lead', {}, { eventID })` sem bloquear a abertura da nova aba.
- Entregue código limpo, responsivo, sem dependências quebradas e pronto para produção.
```

---

### Prompt 2 — Adaptação de Copywriting para Qualquer Nicho (Sem Fricção)
```markdown
Reescreva apenas os objetos de conteúdo (`hero`, `perks`, `categories`, `steps`, `rules`, `faq`, `footer`) da nossa Bridge Page VIP mantendo exatamente a mesma estrutura JSON e limites de caracteres:
- Nicho alvo: [DESCREVA SEU NICHO: ex. Automações com IA / Achadinhos Tech / Promoções Casa / Alertas B2B]
- Benefício quantificado principal: [EX: economizar 10h por semana / até 70% OFF]
- Regras estritas de copy:
  1. H1 com no máximo 16 palavras e foco em ganho concreto no WhatsApp.
  2. Zero jargão corporativo ou promessas irreais; tom direto, humano e calmo.
  3. As 4 perguntas do FAQ devem responder: (1) se é pago, (2) frequência/barulho de mensagens, (3) como a curadoria/entrega funciona, (4) se é fácil sair.
  4. Retorne apenas o objeto `CONTENT_DATA` pronto para substituir no código.
```

---

### Prompt 3 — Empacotador Single-File Offline-First (Estilo Bundle Analisado)
```markdown
Crie um script Python ou Node.js (`scripts/bundle-singlefile.mjs`) que leia `grupo-vip-b/index.html`, `grupo-vip-b/style.css`, `grupo-vip-b/app.js` e as imagens locais referenciadas, converta imagens locais para WebP Base64 otimizadas (< 35 KB cada), embuta CSS e JS inline e gere um único arquivo `dist/grupo-vip-b/index.html` autocontido com zero requisições bloqueantes externas (exceto o script assíncrono opcional de analytics), pronto para upload direto em qualquer servidor Apache, Nginx, WordPress ou CDN estática.
```

---

### Prompt 4 — Integração de Rotação Multi-Grupo & Webhook de A/B Test
```markdown
Implemente um micro-redirecionador leve (Cloudflare Worker ou endpoint Node/Edge em `/i/[slug]`) para gerenciar entrada em múltiplos grupos de WhatsApp:
1. Recebe o clique vindo de `/grupo-vip-b/` preservando UTMs e `fbclid`.
2. Consulta a lista ordenada de grupos ativos (`[{ id, inviteUrl, currentMembers, maxMembers: 980, active: true }]`).
3. Seleciona automaticamente o primeiro grupo com `currentMembers < maxMembers`.
4. Registra log assíncrono do clique (`timestamp`, `slug`, `variant`, `utms`, `targetGroupId`) e opcionalmente envia evento Server-Side `Lead` via Meta Conversions API (CAPI).
5. Retorna `HTTP 302` imediato (`Cache-Control: no-store`) para o `chat.whatsapp.com/...` do grupo ativo, ou para uma página de fila de espera caso todos os grupos estejam lotados.
```

---

## 7. Guia de Terminal / IDE: Criar, Depurar e Implantar na Rota `/grupo-vip-b/`

A estrutura do seu projeto em `C:\spe-landing` já suporta rotas estáticas dedicadas simplesmente criando subdiretórios com `index.html` próprio, mantendo a página principal ([index.html](file:///C:/spe-landing/index.html)) intacta na raiz `/`.

### 7.1 Estrutura de Diretórios Padrão Recomendada
```text
C:\spe-landing\
├── index.html               # Página principal existente (Rota /)
├── style.css                # Estilos da página principal
├── script.js                # Interações da página principal
├── docs.md                  # Esta documentação de arquitetura, PRDs e prompts
└── grupo-vip-b\             # Rota dedicada isolada (/grupo-vip-b/)
    ├── index.html           # Markup semântico + Critical CSS + Config
    ├── style.css            # Tokens e estilos isolados da Bridge VIP (ou inline no build)
    └── app.js               # Scroll passivo (30% Hero), Accordion FAQ, UTM Passthrough & Pixel Lead
```

### 7.2 Criar e Servir Localmente pelo Terminal (PowerShell)
No terminal dentro de `C:\spe-landing`:

```powershell
# 1. Criar a pasta da rota dedicada (caso ainda não exista)
New-Item -ItemType Directory -Force -Path .\grupo-vip-b

# 2. Subir servidor HTTP local na porta 8080 usando o Python já presente no ambiente
python -m http.server 8080 --directory C:\spe-landing
```

Acesse no navegador:
- Rota Raiz (seu projeto atual): `http://localhost:8080/`
- Rota Dedicada com simulação real de tráfego pago do Instagram:
  `http://localhost:8080/grupo-vip-b/?utm_medium=paid&utm_source=ig&utm_campaign=120255&utm_content=criativo_01&fbclid=teste_ig_123`

### 7.3 Checklist de Depuração no DevTools / IDE
1. **Emulação de WebView Mobile:**
   - Abra o Chrome/Edge DevTools (`F12` → `Ctrl+Shift+M`), selecione **iPhone 14 Pro (393 × 852)** e rede **Fast 4G**.
   - Verifique se o `H1`, a imagem `16:9` e o **Botão Verde Primário** cabem inteiros na primeira dobra sem precisar rolar.
2. **Validação do Gatilho do Sticky CTA (`30%` do Hero):**
   - No carregamento (`scrollY === 0`), o botão flutuante inferior **não** deve estar visível.
   - Ao rolar ~180px (passando 30% do Hero), a barra flutuante pílula deve surgir suavemente sem causar *Layout Shift* (`CLS = 0`).
3. **Validação de Repasse de UTMs e Evento `Lead`:**
   - No Console do DevTools, inspecione os 3 links CTA:
     ```javascript
     [...document.querySelectorAll('[data-cta="vip"]')].map(a => a.href)
     ```
   - Confirme que todos os 3 contêm `?utm_medium=paid&utm_source=ig...` anexados ao link do redirecionador e que o clique dispara `Lead` na aba *Network* (`facebook.com/tr/?id=...&ev=Lead`).

### 7.4 Implantação (Deploy) Isolada na Rota `/grupo-vip-b/`

#### Cenário A — Deploy Estático Moderno (Cloudflare Pages / Vercel / Netlify)
Como `/grupo-vip-b/index.html` é um diretório físico dentro de `C:\spe-landing`, qualquer deploy estático serve `/grupo-vip-b/` nativamente sem configuração extra. Recomenda-se apenas adicionar cabeçalhos de cache para assets estáticos (`_headers` ou `vercel.json`):
```json
{
  "cleanUrls": true,
  "trailingSlash": true,
  "headers": [
    {
      "source": "/grupo-vip-b/(.*)",
      "headers": [
        { "key": "Cache-Control", "value": "public, max-age=3600, s-maxage=86400, stale-while-revalidate=604800" }
      ]
    }
  ]
}
```

#### Cenário B — Coexistindo com WordPress / Apache (Idêntico à Arquitetura Analisada)
Se o domínio principal roda WordPress em Apache/cPanel/VPS, basta enviar a pasta `grupo-vip-b/` (contendo o `index.html` autocontido) para a raiz `public_html/grupo-vip-b/`.
- Como a regra padrão do `.htaccess` do WordPress possui `RewriteCond %{REQUEST_FILENAME} !-f` e `RewriteCond %{REQUEST_FILENAME} !-d`, o Apache **ignora completamente o PHP/WordPress** quando o diretório físico `/grupo-vip-b/` existe e entrega o arquivo estático direto do disco/cache em poucos milissegundos.
