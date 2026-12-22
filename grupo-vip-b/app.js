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

  // ---- 3. Hidratação de CTAs, aviso do grupo, FAQ e Sticky Scroll ----
  function boot() {
    const attribution = captureAttribution();
    initMetaPixel(CONFIG.metaPixelId);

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
