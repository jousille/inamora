(() => {
  'use strict';
  const nodes = document.querySelectorAll('[data-commerce-product]');
  if (!nodes.length) return;
  const endpoint = 'https://license.inamora.ru/api/catalog';
  const money = new Intl.NumberFormat('ru-RU', {style:'currency',currency:'RUB'});
  async function load() {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 8000);
    try {
      const response = await fetch(endpoint, {signal:controller.signal,credentials:'omit',cache:'no-store'});
      if (!response.ok) throw new Error('catalog unavailable');
      const data = await response.json();
      if (!Array.isArray(data.offers)) throw new Error('invalid catalog');
      for (const node of nodes) {
        const offers = data.offers.filter(o => o && o.currency === 'RUB' && Array.isArray(o.items) && o.items.length === 1 && o.items[0].product === node.dataset.commerceProduct && typeof o.price_minor === 'string' && /^[0-9]{1,10}$/.test(o.price_minor) && Number(o.price_minor)>0);
        if (!offers.length) { node.textContent = 'Готовится к запуску'; continue; }
        const prices = offers.map(o => Number(o.price_minor));
        node.textContent = (prices.length > 1 ? 'От ' : '') + money.format(Math.min(...prices)/100) + ' · оформление покупки готовится';
      }
    } catch (_) {
      for (const node of nodes) node.textContent = 'Стоимость временно недоступна';
    } finally { clearTimeout(timeout); }
  }
  load();
})();
