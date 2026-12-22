(function () {
  'use strict';

  const MAX_PRODUCTS = 30;
  const TELEGRAM_BOT_URL = 'https://t.me/SMPSocialMediaPessoalbot?start=promocoes';
  const TEMPLATES = {
    standard: [
      '🚀 **Oferta Imperdível!** 🚀',
      '',
      '🔖 Produto: **{{title}}**',
      '🛒 Código: {{sku}}',
      '💰 Preço: ~~{{currency_symbol}} {{original_price}}~~ ➡️ **{{currency_symbol}} {{price}}**',
      '🔗 Link: {{link}}'
    ].join('\n'),
    short: [
      '✨ **{{title}}**',
      '💰 **{{currency_symbol}} {{price}}**',
      '🛍️ {{store}}',
      '🔗 {{link}}'
    ].join('\n')
  };
  const STORES = ['Shopee', 'Amazon', 'Mercado Livre', 'Instagram Shop'];
  const VALID_TOKENS = new Set([
    'title',
    'sku',
    'currency_symbol',
    'original_price',
    'price',
    'link',
    'store'
  ]);

  const linksInput = document.getElementById('product-links');
  const storeSelect = document.getElementById('store-select');
  const productList = document.getElementById('product-list');
  const emptyQueue = document.getElementById('empty-queue');
  const productCount = document.getElementById('product-count');
  const addLinksButton = document.getElementById('add-links');
  const clearAllButton = document.getElementById('clear-all');
  const generateButton = document.getElementById('generate-promotions');
  const formError = document.getElementById('form-error');
  const templateSelect = document.getElementById('template-select');
  const templateContent = document.getElementById('template-content');
  const resultsSection = document.getElementById('results-section');
  const resultsList = document.getElementById('results-list');
  const resultsStatus = document.getElementById('results-status');
  let nextProductId = 1;

  function getEntries() {
    return Array.from(productList.querySelectorAll('.product-entry'));
  }

  function showError(message) {
    formError.textContent = message;
    formError.hidden = !message;
  }

  function updateQueueState() {
    const entries = getEntries();
    productCount.textContent = entries.length + '/' + MAX_PRODUCTS;
    emptyQueue.hidden = entries.length > 0;
    clearAllButton.disabled = entries.length === 0;
    generateButton.disabled = entries.length === 0;
    generateButton.textContent = 'Gerar ' + entries.length + ' promoção(ões)';

    entries.forEach(function (entry, index) {
      const heading = entry.querySelector('.product-entry__heading h4');
      heading.textContent = 'Produto ' + (index + 1);
    });
  }

  function makeField(labelText, name, options) {
    const wrapper = document.createElement('div');
    wrapper.className = 'field' + (options.wide ? ' field--wide' : '');

    const label = document.createElement('label');
    label.textContent = labelText + (options.required ? ' *' : '');

    let control;
    if (options.type === 'select') {
      control = document.createElement('select');
      const placeholder = document.createElement('option');
      placeholder.value = '';
      placeholder.textContent = 'Selecione a loja...';
      control.appendChild(placeholder);

      STORES.forEach(function (store) {
        const option = document.createElement('option');
        option.value = store;
        option.textContent = store;
        control.appendChild(option);
      });
    } else {
      control = document.createElement('input');
      control.type = options.type || 'text';
      control.placeholder = options.placeholder || '';
      if (options.inputMode) control.inputMode = options.inputMode;
      if (options.required) control.required = true;
    }

    control.dataset.field = name;
    label.appendChild(control);
    wrapper.appendChild(label);
    return wrapper;
  }

  function createProductEntry(link, store) {
    const entry = document.createElement('article');
    entry.className = 'product-entry';
    entry.dataset.productId = String(nextProductId);
    nextProductId += 1;

    const heading = document.createElement('div');
    heading.className = 'product-entry__heading';
    const title = document.createElement('h4');
    const remove = document.createElement('button');
    remove.className = 'remove-product';
    remove.type = 'button';
    remove.textContent = 'Remover';
    remove.setAttribute('aria-label', 'Remover ' + link);
    remove.addEventListener('click', function () {
      entry.remove();
      updateQueueState();
      showError('');
      resultsSection.hidden = true;
    });
    heading.append(title, remove);

    const productLink = document.createElement('a');
    productLink.className = 'product-entry__url';
    productLink.href = link;
    productLink.target = '_blank';
    productLink.rel = 'noopener noreferrer';
    productLink.textContent = link;
    productLink.setAttribute('aria-label', 'Abrir link do produto em uma nova aba');

    const fields = document.createElement('div');
    fields.className = 'product-fields';
    fields.append(
      makeField('Nome do produto', 'title', {
        required: true,
        wide: true,
        placeholder: 'Ex.: Fone Bluetooth sem fio'
      }),
      makeField('Loja', 'store', { type: 'select', required: true }),
      makeField('Código/SKU', 'sku', { placeholder: 'Opcional' }),
      makeField('Preço anterior (R$)', 'originalPrice', {
        inputMode: 'decimal',
        placeholder: 'Ex.: 199,90'
      }),
      makeField('Preço atual (R$)', 'price', {
        required: true,
        inputMode: 'decimal',
        placeholder: 'Ex.: 149,90'
      })
    );
    fields.querySelector('[data-field="store"]').value = store;

    entry.append(heading, productLink, fields);
    return entry;
  }

  function getProductData() {
    return getEntries().map(function (entry) {
      const field = function (name) {
        return entry.querySelector('[data-field="' + name + '"]').value.trim();
      };
      const price = parsePrice(field('price'));
      const originalPriceInput = field('originalPrice');
      const originalPrice = originalPriceInput ? parsePrice(originalPriceInput) : '';

      return {
        link: entry.querySelector('.product-entry__url').href,
        title: field('title'),
        store: field('store'),
        sku: field('sku'),
        price: price,
        originalPrice: originalPrice,
        hasInvalidPrice: (field('price') && price === null) ||
          (originalPriceInput && originalPrice === null)
      };
    });
  }

  function parsePrice(value) {
    if (!value) return '';
    if (!/^\d+(?:[,.]\d{1,2})?$/.test(value)) return null;
    const amount = Number(value.replace(',', '.'));
    if (!Number.isFinite(amount)) return null;
    return new Intl.NumberFormat('pt-BR', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2
    }).format(amount);
  }

  function renderTemplate(template, product) {
    const tokens = Array.from(template.matchAll(/\{\{\s*([^{}]+?)\s*\}\}/g));
    const unknownToken = tokens
      .map(function (match) { return match[1].trim().toLowerCase(); })
      .find(function (name) { return !VALID_TOKENS.has(name); });
    if (unknownToken) {
      throw new Error('O campo {{' + unknownToken + '}} não é reconhecido.');
    }

    let content = template;
    if (!product.sku) {
      content = content.split('\n').filter(function (line) {
        return !/\{\{\s*sku\s*\}\}/i.test(line);
      }).join('\n');
    }
    if (!product.originalPrice) {
      content = content.replace(
        /~~\s*\{\{\s*currency_symbol\s*\}\}\s*\{\{\s*original_price\s*\}\}\s*~~\s*➡️\s*/g,
        ''
      );
    }

    const values = {
      title: product.title,
      sku: product.sku,
      currency_symbol: 'R$',
      original_price: product.originalPrice || '',
      price: product.price || '',
      link: product.link,
      store: product.store
    };
    content = content.replace(/\{\{\s*([^{}]+?)\s*\}\}/g, function (token, name) {
      const key = name.trim().toLowerCase();
      return Object.prototype.hasOwnProperty.call(values, key)
        ? values[key]
        : token;
    });

    return content.split('\n').filter(function (line) {
      return !/^\s*(?:🛒\s*Código:|💰\s*Preço:)\s*$/u.test(line);
    }).join('\n').replace(/\n{3,}/g, '\n\n').trim();
  }

  function renderResults(products) {
    resultsList.replaceChildren();

    products.forEach(function (product, index) {
      const card = document.createElement('article');
      card.className = 'result-card';

      const heading = document.createElement('div');
      heading.className = 'result-card__heading';
      const title = document.createElement('h3');
      title.textContent = (index + 1) + '. ' + product.title;
      heading.appendChild(title);

      const message = document.createElement('pre');
      message.className = 'result-message';
      message.textContent = product.message;

      const copyButton = document.createElement('button');
      copyButton.className = 'copy-message';
      copyButton.type = 'button';
      copyButton.textContent = 'Copiar mensagem';
      copyButton.addEventListener('click', async function () {
        if (!navigator.clipboard || !navigator.clipboard.writeText) {
          resultsStatus.textContent = 'Este navegador não permite copiar automaticamente. Selecione o texto da mensagem para copiá-lo.';
          return;
        }
        try {
          await navigator.clipboard.writeText(product.message);
          resultsStatus.textContent = 'Mensagem copiada para a área de transferência.';
        } catch (error) {
          console.error('Não foi possível copiar a mensagem:', error);
          resultsStatus.textContent = 'Não foi possível copiar automaticamente. Selecione o texto da mensagem para copiá-lo.';
        }
      });

      card.append(heading, message, copyButton);
      resultsList.appendChild(card);
    });

    resultsSection.hidden = false;
    resultsStatus.textContent = products.length + ' mensagem(ns) gerada(s) neste navegador.';
    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    resultsSection.scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth', block: 'start' });
  }

  addLinksButton.addEventListener('click', function () {
    showError('');
    const rawLinks = linksInput.value.split(/\r?\n/).map(function (line) {
      return line.trim();
    }).filter(Boolean);

    if (!rawLinks.length) {
      showError('Cole pelo menos um link, usando uma linha para cada produto.');
      return;
    }
    if (!storeSelect.value) {
      showError('Selecione a loja antes de adicionar os links.');
      storeSelect.focus();
      return;
    }
    if (rawLinks.length > MAX_PRODUCTS) {
      showError('Você pode adicionar até ' + MAX_PRODUCTS + ' links por vez.');
      return;
    }
    if (getEntries().length + rawLinks.length > MAX_PRODUCTS) {
      showError('A lista aceita no máximo ' + MAX_PRODUCTS + ' produtos. Remova alguns antes de adicionar mais.');
      return;
    }

    const parsedLinks = [];
    for (const rawLink of rawLinks) {
      let parsed;
      try {
        parsed = new URL(rawLink);
      } catch (_) {
        showError('Este link não é válido: ' + rawLink);
        return;
      }
      if (parsed.protocol !== 'https:') {
        showError('Use apenas links HTTPS: ' + rawLink);
        return;
      }
      parsedLinks.push(parsed.href);
    }

    const existingLinks = new Set(getEntries().map(function (entry) {
      return entry.querySelector('.product-entry__url').href;
    }));
    const duplicates = parsedLinks.find(function (link) {
      return existingLinks.has(link) || parsedLinks.indexOf(link) !== parsedLinks.lastIndexOf(link);
    });
    if (duplicates) {
      showError('O link aparece mais de uma vez na lista: ' + duplicates);
      return;
    }

    parsedLinks.forEach(function (link) {
      productList.appendChild(createProductEntry(link, storeSelect.value));
    });
    linksInput.value = '';
    updateQueueState();
    resultsSection.hidden = true;
  });

  clearAllButton.addEventListener('click', function () {
    if (!getEntries().length) return;
    if (!window.confirm('Limpar todos os produtos e mensagens geradas?')) return;
    getEntries().forEach(function (entry) { entry.remove(); });
    resultsList.replaceChildren();
    resultsSection.hidden = true;
    resultsStatus.textContent = '';
    linksInput.value = '';
    showError('');
    updateQueueState();
  });

  generateButton.addEventListener('click', function () {
    showError('');
    const products = getProductData();
    if (!products.length) {
      showError('Adicione pelo menos um produto antes de gerar as mensagens.');
      return;
    }
    const incompleteProduct = products.find(function (product) {
      return !product.title || !product.store || !product.price || product.hasInvalidPrice;
    });
    if (incompleteProduct) {
      showError('Informe nome, loja e preço atual válidos para todos os produtos. Use números como 149,90.');
      return;
    }

    try {
      const template = templateContent.value.trim();
      if (!template) throw new Error('Informe o texto do template antes de gerar.');
      renderResults(products.map(function (product) {
        return Object.assign({}, product, {
          message: renderTemplate(template, product)
        });
      }));
    } catch (error) {
      showError(error.message);
    }
  });

  templateSelect.addEventListener('change', function () {
    if (templateSelect.value === 'standard' || templateSelect.value === 'short') {
      templateContent.value = TEMPLATES[templateSelect.value];
    }
  });

  templateContent.addEventListener('input', function () {
    templateSelect.value = 'custom';
  });

  templateContent.value = TEMPLATES.standard;
  updateQueueState();

  const telegramLink = document.querySelector('.telegram-card .button');
  if (telegramLink) telegramLink.href = TELEGRAM_BOT_URL;
})();
