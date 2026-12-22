/* ==========================================================================
   GRUPO VIP — Conexão Cliente | Interações e telemetria opcional
   Rota Dedicada: /grupo-vip-b/
   ========================================================================== */

(function () {
  'use strict';

  const DEFAULT_CONFIG = {
    ctaUrl: 'https://chat.whatsapp.com/HG51e50ly1FLnKgofJVaQi?mode=r_t',
    videoUrl: 'https://reels.automacoescomerciais.com.br/Bem-vindo(a)%20ao%20Futuro%20da%20Cria%C3%A7%C3%A3o%20de%20Conte%C3%BAdo!%20%20The%20AI%20that%20actually%20does%20things..mp4',
    metaPixelId: '1568008424230410',
    showStickyCta: true,
    showGroupNote: true,
    routeVariant: 'grupo-vip-b',
    defaultOpenFaq: 0
  };

  const PRODUCT_FEED_URL = 'https://aci.automacoescomerciais.com.br/api/catalog/feed/automacoescomerciais@gmail.com.csv';
  const CONFIG = Object.assign({}, DEFAULT_CONFIG, window.VIP_BRIDGE_CONFIG || {});
  const TRACKED_PARAMS = [
    'utm_source',
    'utm_medium',
    'utm_campaign',
    'utm_content',
    'utm_term',
    'utm_id',
    'fbclid',
    'gclid',
    'ttclid'
  ];
  const STORAGE_KEY = 'vip_bridge_attribution_v1';

  const isDebug =
    window.location.hostname === 'localhost' ||
    window.location.hostname === '127.0.0.1' ||
    new URLSearchParams(window.location.search).get('debug') === '1';

  function logDebug() {
    if (!isDebug) return;
    const args = Array.prototype.slice.call(arguments);
    args.unshift('[VIP-Bridge]');
    console.log.apply(console, args);
  }

  // ---- 1. Captura e Persistência de UTMs / Click IDs ----
  function captureAttribution() {
    let stored = {};
    try {
      stored = JSON.parse(sessionStorage.getItem(STORAGE_KEY) || '{}');
    } catch (_) {
      stored = {};
    }

    const incoming = new URLSearchParams(window.location.search);
    let updated = false;

    TRACKED_PARAMS.forEach(function (key) {
      const val = incoming.get(key);
      if (val) {
        stored[key] = val;
        updated = true;
      }
    });

    if (updated) {
      try {
        sessionStorage.setItem(STORAGE_KEY, JSON.stringify(stored));
      } catch (_) {}
    }

    return stored;
  }

  // ---- 2. Inicialização do Facebook Pixel (sem duplicar PageView do <head>) ----
  function initMetaPixel(pixelId) {
    if (!pixelId || typeof window === 'undefined') return;
    if (window.fbq) {
      logDebug('Facebook Pixel já ativo no <head>:', pixelId);
      return;
    }
    (function (f, b, e, v, n, t, s) {
      if (f.fbq) return;
      n = f.fbq = function () {
        n.callMethod ? n.callMethod.apply(n, arguments) : n.queue.push(arguments);
      };
      if (!f._fbq) f._fbq = n;
      n.push = n;
      n.loaded = true;
      n.version = '2.0';
      n.queue = [];
      t = b.createElement(e);
      t.async = true;
      t.src = v;
      s = b.getElementsByTagName(e)[0];
      s.parentNode.insertBefore(t, s);
    })(window, document, 'script', 'https://connect.facebook.net/en_US/fbevents.js');
    window.fbq('init', String(pixelId));
    window.fbq('track', 'PageView');
    logDebug('Facebook Pixel inicializado -> PageView:', pixelId);
  }

  function generateEventId() {
    return 'lead_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 9);
  }

  function trackLeadClick(placement, attribution) {
    const eventId = generateEventId();
    const payload = {
      content_category: 'vip_community',
      content_name: CONFIG.routeVariant,
      placement: placement || 'cta',
      utm_source: attribution.utm_source || 'direct',
      utm_campaign: attribution.utm_campaign || ''
    };

    if (typeof window.fbq === 'function') {
      window.fbq('track', 'Lead', payload, { eventID: eventId });
    }

    if (Array.isArray(window.dataLayer)) {
      window.dataLayer.push(Object.assign({ event: 'vip_lead_click', event_id: eventId }, payload));
    }

    logDebug('Lead disparado:', { eventId: eventId, payload: payload });
  }

  function normalizeHeader(value) {
    return value.trim().toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  }

  function parseProductCsv(text) {
    const firstLine = text.replace(/^\uFEFF/, '').split(/\r?\n/, 1)[0];
    function countSeparator(line, separator) {
      let count = 0;
      let inQuotes = false;
      for (let i = 0; i < line.length; i += 1) {
        if (line[i] === '"' && line[i + 1] === '"' && inQuotes) {
          i += 1;
        } else if (line[i] === '"') {
          inQuotes = !inQuotes;
        } else if (line[i] === separator && !inQuotes) {
          count += 1;
        }
      }
      return count;
    }

    const separators = [',', ';', '\t'];
    const delimiter = separators.reduce(function (best, candidate) {
      return countSeparator(firstLine, candidate) > countSeparator(firstLine, best) ? candidate : best;
    }, ',');
    const rows = [];
    let row = [];
    let field = '';
    let quoted = false;

    for (let i = 0; i < text.length; i += 1) {
      const char = text[i];
      if (quoted) {
        if (char === '"' && text[i + 1] === '"') {
          field += '"';
          i += 1;
        } else if (char === '"') {
          quoted = false;
        } else {
          field += char;
        }
      } else if (char === '"' && field.length === 0) {
        quoted = true;
      } else if (char === delimiter) {
        row.push(field);
        field = '';
      } else if (char === '\n' || char === '\r') {
        if (char === '\r' && text[i + 1] === '\n') i += 1;
        row.push(field);
        if (row.some(function (cell) { return cell.trim() !== ''; })) rows.push(row);
        row = [];
        field = '';
      } else {
        field += char;
      }
    }

    if (quoted) throw new Error('O CSV terminou com um campo entre aspas incompleto.');
    if (field.length || row.length) {
      row.push(field);
      if (row.some(function (cell) { return cell.trim() !== ''; })) rows.push(row);
    }
    if (rows.length < 2) return [];

    const headers = rows.shift().map(normalizeHeader);
    function findColumn(aliases) {
      return headers.findIndex(function (header) { return aliases.indexOf(header) !== -1; });
    }

    const titleIndex = findColumn(['title', 'name', 'product_name', 'nome', 'titulo']);
    const linkIndex = findColumn(['link', 'url', 'product_url']);
    if (titleIndex < 0 || linkIndex < 0) {
      throw new Error('O feed precisa conter colunas de título/nome e link do produto.');
    }

    const imageIndex = findColumn(['image_link', 'image', 'image_url', 'imagem']);
    const descriptionIndex = findColumn(['description', 'descricao']);
    const priceIndex = findColumn(['price', 'preco']);
    const availabilityIndex = findColumn(['availability', 'disponibilidade']);

    return rows.map(function (cells) {
      function cell(index) {
        return index < 0 ? '' : (cells[index] || '').trim();
      }

      const title = cell(titleIndex);
      const link = cell(linkIndex);
      if (!title || !link) return null;

      let productUrl;
      try {
        productUrl = new URL(link);
      } catch (_) {
        return null;
      }
      if (productUrl.protocol !== 'https:') return null;

      let imageUrl = '';
      try {
        const candidate = new URL(cell(imageIndex));
        if (candidate.protocol === 'https:') imageUrl = candidate.href;
      } catch (_) {}

      return {
        title: title,
        link: productUrl.href,
        image: imageUrl,
        description: cell(descriptionIndex),
        price: cell(priceIndex),
        availability: cell(availabilityIndex)
      };
    }).filter(Boolean);
  }

  function formatProductPrice(value) {
    const match = value.match(/^(\d+(?:[.,]\d{1,2})?)\s*BRL$/i);
    if (!match) return value;
    const amount = Number(match[1].replace(',', '.'));
    return Number.isFinite(amount)
      ? amount.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })
      : value;
  }

  function renderProducts(container, products) {
    container.replaceChildren();
    if (!products.length) {
      const empty = document.createElement('p');
      empty.className = 'vip-catalog-status';
      empty.setAttribute('role', 'status');
      empty.textContent = 'Não há produtos disponíveis no catálogo neste momento.';
      container.appendChild(empty);
      return;
    }

    products.forEach(function (product) {
      const card = document.createElement('article');
      card.className = 'vip-product-card';

      if (product.image) {
        const image = document.createElement('img');
        image.className = 'vip-product-card__image';
        image.src = product.image;
        image.alt = product.title;
        image.loading = 'lazy';
        image.addEventListener('error', function () { image.remove(); });
        card.appendChild(image);
      }

      const body = document.createElement('div');
      body.className = 'vip-product-card__body';
      const title = document.createElement('h3');
      title.className = 'vip-product-card__title';
      title.textContent = product.title;
      body.appendChild(title);

      if (product.price) {
        const price = document.createElement('p');
        price.className = 'vip-product-card__price';
        price.textContent = formatProductPrice(product.price);
        body.appendChild(price);
      }

      if (product.description) {
        const description = document.createElement('p');
        description.className = 'vip-product-card__description';
        description.textContent = product.description;
        body.appendChild(description);
      }

      if (product.availability) {
        const availability = document.createElement('p');
        availability.className = 'vip-product-card__availability';
        availability.textContent = product.availability;
        body.appendChild(availability);
      }

      const link = document.createElement('a');
      link.className = 'vip-product-card__link';
      link.href = product.link;
      link.target = '_blank';
      link.rel = 'noopener noreferrer';
      link.textContent = 'Ver produto';
      body.appendChild(link);
      card.appendChild(body);
      container.appendChild(card);
    });
  }

  async function loadProductCatalog() {
    const container = document.getElementById('vip-product-grid');
    if (!container) return;

    try {
      const response = await fetch(PRODUCT_FEED_URL, { cache: 'no-store' });
      if (!response.ok) throw new Error('O feed respondeu com HTTP ' + response.status + '.');
      const products = parseProductCsv(await response.text());
      renderProducts(container, products);
    } catch (error) {
      console.error('Não foi possível carregar o catálogo de produtos:', error);
      container.replaceChildren();

      const status = document.createElement('p');
      status.className = 'vip-catalog-status';
      status.setAttribute('role', 'alert');
      status.textContent = 'O catálogo está temporariamente indisponível. Tente novamente ou fale com a equipe pelo WhatsApp.';
      container.appendChild(status);

      const retry = document.createElement('button');
      retry.className = 'vip-catalog-retry';
      retry.type = 'button';
      retry.textContent = 'Tentar novamente';
      retry.addEventListener('click', loadProductCatalog);
      container.appendChild(retry);
    }
  }

  // ---- 3. Hidratação de CTAs, aviso do grupo, FAQ e Sticky Scroll ----
  function boot() {
    const attribution = captureAttribution();
    initMetaPixel(CONFIG.metaPixelId);
    loadProductCatalog();

    const groupNote = document.getElementById('vip-group-note');
    if (groupNote) {
      groupNote.hidden = !CONFIG.showGroupNote;
    }

    // Vídeo Hero configurável + botão rápido de ativar som
    const heroVideo = document.getElementById('vip-hero-video');
    const unmuteBtn = document.getElementById('vip-unmute-btn');
    if (heroVideo && CONFIG.videoUrl && heroVideo.getAttribute('src') !== CONFIG.videoUrl) {
      heroVideo.setAttribute('src', CONFIG.videoUrl);
    }
    if (heroVideo && unmuteBtn) {
      unmuteBtn.addEventListener('click', function () {
        heroVideo.muted = false;
        heroVideo.currentTime = 0;
        heroVideo.play().catch(function () {});
        unmuteBtn.hidden = true;
      });
      heroVideo.addEventListener('volumechange', function () {
        if (!heroVideo.muted && heroVideo.volume > 0) {
          unmuteBtn.hidden = true;
        }
      });
    }

    // Preserve exatamente o convite oficial configurado para o grupo.
    const finalHref = CONFIG.ctaUrl;
    const ctaLinks = document.querySelectorAll('[data-cta="vip"]');
    ctaLinks.forEach(function (link) {
      link.setAttribute('href', finalHref);
      link.addEventListener('click', function () {
        const placement = link.getAttribute('data-placement') || 'cta';
        trackLeadClick(placement, attribution);
      });
    });

    logDebug('CTAs hidratados (' + ctaLinks.length + '):', finalHref);

    // Rastreia cliques de atendimento direto ("Saiba Mais" -> WhatsApp)
    const supportLinks = document.querySelectorAll('a[href*="wa.me/"]');
    supportLinks.forEach(function (sLink) {
      sLink.addEventListener('click', function () {
        if (typeof window.fbq === 'function') {
          window.fbq('track', 'Contact', { content_name: CONFIG.routeVariant });
        }
      });
    });

    // Accordion FAQ controlado com item 0 aberto por padrão (PRD-08)
    const faqItems = Array.prototype.slice.call(document.querySelectorAll('.vip-faq-item'));
    let openIndex = typeof CONFIG.defaultOpenFaq === 'number' ? CONFIG.defaultOpenFaq : 0;

    function syncFaq() {
      faqItems.forEach(function (item, idx) {
        const isOpen = idx === openIndex;
        item.classList.toggle('is-open', isOpen);
        const btn = item.querySelector('.vip-faq-btn');
        if (btn) btn.setAttribute('aria-expanded', isOpen ? 'true' : 'false');
      });
    }

    faqItems.forEach(function (item, idx) {
      const btn = item.querySelector('.vip-faq-btn');
      if (!btn) return;
      btn.addEventListener('click', function () {
        openIndex = openIndex === idx ? -1 : idx;
        syncFaq();
      });
    });
    syncFaq();

    // Sticky CTA pós-dobra ativado após 30% da altura do Hero (PRD-10)
    const stickyBar = document.getElementById('vip-sticky-bar');
    const heroEl = document.getElementById('vip-hero');

    if (stickyBar) {
      if (!CONFIG.showStickyCta) {
        stickyBar.hidden = true;
      } else {
        stickyBar.hidden = false;
        let scrolledPastFold = false;

        const onScroll = function () {
          const threshold = heroEl ? heroEl.offsetHeight * 0.3 : window.innerHeight * 0.3;
          const past = window.scrollY > threshold;
          if (past !== scrolledPastFold) {
            scrolledPastFold = past;
            stickyBar.classList.toggle('is-visible', scrolledPastFold);
          }
        };

        window.addEventListener('scroll', onScroll, { passive: true });
        onScroll();
      }
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else {
    boot();
  }
})();
