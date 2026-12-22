/* ================================================
   SPE LANDING — script.js
   Micro-interactions & animations
   ================================================ */

// --- Typing effect hero suffix ---
const typingEl = document.getElementById('typing-text');
const words = ['+ automacao', '+ conteudo', '+ clientes', '+ resultados', '+ produtividade'];
let wordIndex = 0, charIndex = 0, deleting = false;

function type() {
  if (!typingEl) return;
  const current = words[wordIndex];
  if (deleting) {
    typingEl.textContent = current.substring(0, charIndex--);
    if (charIndex < 0) {
      deleting = false;
      wordIndex = (wordIndex + 1) % words.length;
      setTimeout(type, 500);
      return;
    }
  } else {
    typingEl.textContent = current.substring(0, charIndex++);
    if (charIndex > current.length) {
      deleting = true;
      setTimeout(type, 2200);
      return;
    }
  }
  setTimeout(type, deleting ? 60 : 90);
}
setTimeout(type, 1000);

// --- Sticky nav shadow on scroll ---
const nav = document.getElementById('nav');
window.addEventListener('scroll', () => {
  if (window.scrollY > 60) {
    nav.style.boxShadow = '0 4px 40px rgba(0,0,0,.6)';
  } else {
    nav.style.boxShadow = 'none';
  }
}, { passive: true });

// --- FAQ accordion ---
function toggleFaq(btn) {
  const answer = btn.nextElementSibling;
  const isOpen = btn.classList.contains('open');

  // Close all
  document.querySelectorAll('.faq-q').forEach(q => {
    q.classList.remove('open');
    q.nextElementSibling.classList.remove('open');
  });

  // Open clicked if was closed
  if (!isOpen) {
    btn.classList.add('open');
    answer.classList.add('open');
  }
}

// --- Scroll reveal ---
const reveals = document.querySelectorAll(
  '.card, .res-card, .persona, .mod, .testi, .faq-item, .guarantee, .price-card, .sec-header'
);
reveals.forEach(el => el.setAttribute('data-reveal', ''));

const observer = new IntersectionObserver((entries) => {
  entries.forEach((entry, i) => {
    if (entry.isIntersecting) {
      setTimeout(() => {
        entry.target.classList.add('visible');
      }, i * 80);
      observer.unobserve(entry.target);
    }
  });
}, { threshold: 0.1, rootMargin: '0px 0px -40px 0px' });

reveals.forEach(el => observer.observe(el));

// --- Smooth anchor scroll with offset ---
document.querySelectorAll('a[href^="#"]').forEach(a => {
  a.addEventListener('click', e => {
    const id = a.getAttribute('href').slice(1);
    const target = document.getElementById(id);
    if (target) {
      e.preventDefault();
      const offset = 80;
      const top = target.getBoundingClientRect().top + window.scrollY - offset;
      window.scrollTo({ top, behavior: 'smooth' });
    }
  });
});

// --- Result bar animation on scroll ---
const bars = document.querySelectorAll('.res-bar__fill');
const barObs = new IntersectionObserver((entries) => {
  entries.forEach(entry => {
    if (entry.isIntersecting) {
      entry.target.style.animation = 'grow 1.5s ease-out forwards';
      barObs.unobserve(entry.target);
    }
  });
}, { threshold: 0.5 });
bars.forEach(b => {
  b.style.animationPlayState = 'paused';
  barObs.observe(b);
});

// --- CTA button hover ripple ---
document.querySelectorAll('.btn-primary').forEach(btn => {
  btn.addEventListener('mouseenter', () => {
    btn.style.letterSpacing = '.06em';
  });
  btn.addEventListener('mouseleave', () => {
    btn.style.letterSpacing = '.04em';
  });
});

// --- Phone message floating loop ---
const msgs = document.querySelectorAll('.msg');
msgs.forEach((msg, i) => {
  msg.style.animationDelay = `${i * 0.5}s`;
});

// --- Hero Video Smart Unmute ---
const heroVideo = document.getElementById('hero-video');
const heroUnmuteBtn = document.getElementById('hero-unmute-btn');
if (heroVideo && heroUnmuteBtn) {
  heroUnmuteBtn.addEventListener('click', () => {
    heroVideo.muted = false;
    heroVideo.currentTime = 0;
    heroVideo.play().catch(() => {});
    heroUnmuteBtn.hidden = true;
  });
  heroVideo.addEventListener('volumechange', () => {
    if (!heroVideo.muted && heroVideo.volume > 0) {
      heroUnmuteBtn.hidden = true;
    }
  });
}

// --- Forward UTMs/Click IDs to /grupo-vip-b/ & track VIP Bridge clicks ---
const vipBridgeLinks = document.querySelectorAll('[data-vip-bridge], a[href*="grupo-vip-b"]');
vipBridgeLinks.forEach(link => {
  if (window.location.search) {
    try {
      const targetUrl = new URL(link.getAttribute('href'), window.location.href);
      const currentParams = new URLSearchParams(window.location.search);
      currentParams.forEach((v, k) => {
        if (!targetUrl.searchParams.has(k)) targetUrl.searchParams.set(k, v);
      });
      link.setAttribute('href', targetUrl.pathname + targetUrl.search);
    } catch (_) {}
  }
  link.addEventListener('click', () => {
    if (typeof window.fbq === 'function') {
      window.fbq('track', 'ViewContent', { content_name: 'grupo-vip-destaque-home' });
    }
  });
});

// --- Meta Pixel Lead tracking on WhatsApp / Checkout links ---
document.querySelectorAll('a[href*="wa.me"], #buy-cta').forEach(link => {
  link.addEventListener('click', () => {
    if (typeof window.fbq === 'function') {
      window.fbq('track', 'Lead', { content_name: 'spe-landing-main' });
    }
  });
});

console.log('%cSPE Design System v1.0 carregado com sucesso!', 'color:#6833DC;font-weight:bold;font-size:14px;');
