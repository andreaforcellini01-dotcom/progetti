/* Piedi a Piè – script del tema */
(() => {
  'use strict';
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => [...el.querySelectorAll(s)];
  const T = (window.theme && window.theme.strings) || {};
  const routes = (window.theme && window.theme.routes) || {};
  const root = (routes.root_url || '/').replace(/\/?$/, '/');

  const money = (cents) => {
    try {
      return new Intl.NumberFormat((window.theme && window.theme.locale) || 'it', {
        style: 'currency', currency: (window.theme && window.theme.currency) || 'EUR'
      }).format(cents / 100);
    } catch (e) { return (cents / 100).toFixed(2) + ' €'; }
  };

  /* ---------- Pannelli (carrello) ---------- */
  const scrim = $('#scrim');
  let openPanel = null, lastFocus = null;
  function showPanel(el, opener) {
    if (!el) return;
    lastFocus = opener || document.activeElement;
    el.hidden = false; scrim.hidden = false;
    requestAnimationFrame(() => { el.classList.add('open'); scrim.classList.add('show'); });
    document.body.classList.add('lock');
    openPanel = el;
    setTimeout(() => { const c = $('[data-close]', el); c && c.focus(); }, 60);
  }
  function hidePanel() {
    if (!openPanel) return;
    const el = openPanel;
    el.classList.remove('open'); scrim.classList.remove('show');
    document.body.classList.remove('lock');
    setTimeout(() => { if (!el.classList.contains('open')) { el.hidden = true; scrim.hidden = true; } }, 350);
    openPanel = null;
    if (lastFocus && lastFocus.focus) lastFocus.focus();
  }
  const drawer = () => $('#CartDrawer');
  const openCart = (opener) => { hideToast(); showPanel(drawer(), opener); };

  document.addEventListener('click', (e) => {
    const oc = e.target.closest('[data-open-cart]');
    if (oc && drawer() && !document.body.classList.contains('template-cart')) {
      e.preventDefault(); openCart(oc); return;
    }
    if (e.target.closest('[data-close]') && openPanel) { e.preventDefault(); hidePanel(); }
  });
  scrim && scrim.addEventListener('click', hidePanel);
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') { if (openPanel) hidePanel(); closeMenu(); closeSearch(); }
    if (e.key === 'Tab' && openPanel) {
      const f = $$('button:not([disabled]),a[href],input,select,textarea', openPanel).filter((x) => x.offsetParent !== null);
      if (!f.length) return;
      if (e.shiftKey && document.activeElement === f[0]) { e.preventDefault(); f[f.length - 1].focus(); }
      else if (!e.shiftKey && document.activeElement === f[f.length - 1]) { e.preventDefault(); f[0].focus(); }
    }
  });

  /* ---------- Toast ---------- */
  let tt;
  function toast(msg) {
    const t = $('#toast'); if (!t) return;
    $('#toastMsg').textContent = msg; t.classList.add('show');
    clearTimeout(tt); tt = setTimeout(hideToast, 3500);
  }
  function hideToast() { const t = $('#toast'); t && t.classList.remove('show'); }

  /* ---------- Menu mobile e ricerca ---------- */
  const nav = $('#mobileNav'), menuBtn = $('[data-menu-open]');
  function closeMenu() { if (nav && nav.classList.contains('open')) { nav.classList.remove('open'); menuBtn && menuBtn.setAttribute('aria-expanded', 'false'); document.body.classList.remove('lock'); menuBtn && menuBtn.focus(); } }
  menuBtn && menuBtn.addEventListener('click', () => {
    nav.classList.add('open'); menuBtn.setAttribute('aria-expanded', 'true'); document.body.classList.add('lock');
    const c = $('[data-menu-close]', nav); c && c.focus();
  });
  $('[data-menu-close]') && $('[data-menu-close]').addEventListener('click', closeMenu);
  nav && $$('a', nav).forEach((a) => a.addEventListener('click', () => { nav.classList.remove('open'); document.body.classList.remove('lock'); }));

  const searchToggle = $('[data-search-toggle]'), searchBar = $('#searchBar');
  function closeSearch() { if (searchBar && !searchBar.hidden) { searchBar.hidden = true; searchToggle.setAttribute('aria-expanded', 'false'); } }
  searchToggle && searchBar && searchToggle.addEventListener('click', (e) => {
    e.preventDefault();
    searchBar.hidden = !searchBar.hidden;
    searchToggle.setAttribute('aria-expanded', String(!searchBar.hidden));
    if (!searchBar.hidden) $('input[type="search"]', searchBar).focus();
  });

  /* ---------- Carrello AJAX ---------- */
  function renderDrawer(html) {
    if (!html) return;
    const doc = new DOMParser().parseFromString(html, 'text/html');
    const d = drawer(); if (!d) return;
    ['[data-cart-body]', '[data-cart-foot]'].forEach((sel) => {
      const src = $(sel, doc), dst = $(sel, d);
      if (src && dst) dst.innerHTML = src.innerHTML;
    });
    const n = $('[data-cart-count-value]', doc);
    if (n) setCount(parseInt(n.textContent, 10) || 0);
  }
  function setCount(n) {
    $$('[data-cart-count]').forEach((b) => { b.textContent = n; b.hidden = !n; });
  }
  async function cartRequest(url, body) {
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify(Object.assign(body, { sections: 'cart-drawer', sections_url: window.location.pathname }))
    });
    const data = await res.json();
    if (!res.ok || data.status) throw new Error(data.description || data.message || T.error);
    return data;
  }
  async function changeLine(line, qty) {
    const d = drawer();
    const onCartPage = document.body.classList.contains('template-cart');
    const busy = onCartPage ? $('[data-cart-page]') : d && $('[data-cart-body]', d);
    busy && busy.classList.add('is-updating');
    try {
      const data = await cartRequest(root + 'cart/change.js', { line: Number(line), quantity: Math.max(0, Number(qty)) });
      if (onCartPage) { window.location.reload(); return; }
      renderDrawer(data.sections && data.sections['cart-drawer']);
    } catch (err) {
      toast(err.message || T.error);
    } finally { busy && busy.classList.remove('is-updating'); }
  }
  document.addEventListener('click', (e) => {
    const b = e.target.closest('[data-line][data-qty]');
    if (b) { e.preventDefault(); changeLine(b.dataset.line, b.dataset.qty); }
  });
  document.addEventListener('change', (e) => {
    const i = e.target.closest('[data-line-input]');
    if (i) changeLine(i.dataset.lineInput, parseInt(i.value, 10) || 0);
  });

  /* ---------- Pagina prodotto ---------- */
  $$('[data-product]').forEach((wrap) => {
    const form = $('[data-product-form]', wrap) || $('form[action*="/cart/add"]', wrap);
    const jsonEl = $('[data-product-json]', wrap.parentElement);
    if (!form || !jsonEl) return;
    const data = JSON.parse(jsonEl.textContent);
    const variants = data.variants;
    const idInput = $('[data-variant-id]', form);
    const addBtn = $('[data-add]', form);
    const errEl = $('[data-error]', form);
    const stockEl = $('[data-stock]', form);
    const fieldsets = $$('fieldset.option', form);
    let chosen = fieldsets.map((fs) => { const c = $('input:checked', fs); return c ? c.value : null; });

    const findVariant = (opts) => variants.find((v) => v.options.every((o, i) => o === opts[i]));

    function refreshAvailability() {
      // Per ogni opzione, segna i valori che con le altre scelte attuali non sono disponibili
      fieldsets.forEach((fs, idx) => {
        $$('input', fs).forEach((inp) => {
          const test = chosen.slice(); test[idx] = inp.value;
          const v = findVariant(test);
          inp.closest('label').classList.toggle('is-unavailable', !v || !v.available);
        });
      });
    }

    function update() {
      const v = findVariant(chosen);
      fieldsets.forEach((fs, idx) => { const s = $('[data-option-value]', fs); if (s) s.textContent = chosen[idx] || ''; });
      refreshAvailability();
      errEl.textContent = '';
      if (!v) {
        addBtn.disabled = true; addBtn.textContent = T.unavailable; stockEl.textContent = '';
        return;
      }
      idInput.value = v.id;
      addBtn.disabled = !v.available;
      addBtn.textContent = v.available ? T.addToCart : T.soldOut;
      const priceEl = $('[data-price]', wrap);
      if (priceEl) {
        priceEl.innerHTML = v.compare_at_price > v.price
          ? `<s>${money(v.compare_at_price)}</s><span class="now">${money(v.price)}</span>`
          : `<span>${money(v.price)}</span>`;
      }
      stockEl.textContent = v.available && v.low ? (T.lowStock || '').replace('[count]', v.low) : '';
      if (v.featured_media_id) {
        const m = $(`[data-media-id="${v.featured_media_id}"]`, wrap);
        const g = $('[data-gallery]', wrap);
        if (m && g) {
          if (getComputedStyle(g).display === 'flex') g.scrollTo({ left: m.offsetLeft - g.offsetLeft, behavior: 'smooth' });
          else if (m !== g.firstElementChild) g.insertBefore(m, g.firstElementChild);
        }
      }
      const url = new URL(window.location.href);
      url.searchParams.set('variant', v.id);
      window.history.replaceState({}, '', url.toString());
    }

    fieldsets.forEach((fs, idx) => {
      fs.addEventListener('change', (e) => { if (e.target.name) { chosen[idx] = e.target.value; update(); } });
    });
    refreshAvailability();

    $$('[data-qty-step]', form).forEach((b) => b.addEventListener('click', () => {
      const q = $('input[name="quantity"]', form);
      q.value = Math.max(1, (parseInt(q.value, 10) || 1) + Number(b.dataset.qtyStep));
    }));

    form.addEventListener('submit', async (e) => {
      if (!drawer()) return; // senza pannello: invio normale
      e.preventDefault();
      if (fieldsets.some((fs, i) => !chosen[i])) { errEl.textContent = T.selectSize; return; }
      addBtn.classList.add('is-loading');
      try {
        const qty = parseInt($('input[name="quantity"]', form).value, 10) || 1;
        const data = await cartRequest(root + 'cart/add.js', { items: [{ id: Number(idInput.value), quantity: qty }] });
        renderDrawer(data.sections && data.sections['cart-drawer']);
        openCart(addBtn);
      } catch (err) {
        errEl.textContent = err.message || T.error;
      } finally { addBtn.classList.remove('is-loading'); }
    });
  });

  /* ---------- Vetrina prodotti in home: filtri e ordinamento ---------- */
  $$('[data-featured]').forEach((sec) => {
    const grid = $('[data-grid]', sec); if (!grid) return;
    const cards = $$('.card[data-type]', grid);
    const original = cards.slice();
    const countEl = $('[data-count]', sec), emptyEl = $('[data-empty]', sec);
    let filter = 'all', sort = 'default';
    function apply() {
      let n = 0;
      cards.forEach((c) => {
        const show = filter === 'all' || (filter === 'sale' ? c.dataset.sale === 'true' : c.dataset.type === filter);
        c.hidden = !show; if (show) n++;
      });
      let order = original.slice();
      if (sort !== 'default') order.sort((a, b) => (sort === 'asc' ? 1 : -1) * (Number(a.dataset.price) - Number(b.dataset.price)));
      order.forEach((c) => grid.insertBefore(c, emptyEl));
      if (countEl) countEl.textContent = n === 1 ? T.oneItem : (T.items || '').replace('[count]', n);
      if (emptyEl) emptyEl.hidden = n > 0;
    }
    $$('[data-chip]', sec).forEach((b) => b.addEventListener('click', () => {
      filter = b.dataset.chip;
      $$('[data-chip]', sec).forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
      apply();
    }));
    const s = $('[data-sort]', sec);
    s && s.addEventListener('change', () => { sort = s.value; apply(); });
    if (cards.length) apply();
  });

  /* ---------- Collezione: ordinamento ---------- */
  $$('[data-sort-url]').forEach((sel) => sel.addEventListener('change', () => sel.form.submit()));

  /* ---------- Orari: aperto / chiuso ora ---------- */
  function renderHours() {
    $$('[data-hours]').forEach((table) => {
      const tz = table.dataset.tz || 'Europe/San_Marino';
      let now;
      try { now = new Date(new Date().toLocaleString('en-US', { timeZone: tz })); } catch (e) { now = new Date(); }
      const day = now.getDay(), mins = now.getHours() * 60 + now.getMinutes();
      const toM = (t) => { const [h, m] = t.trim().split(':'); return (+h) * 60 + (+m || 0); };
      const rows = $$('tr[data-day]', table);
      const byDay = {};
      rows.forEach((r) => {
        r.classList.toggle('today', +r.dataset.day === day);
        byDay[r.dataset.day] = (r.dataset.ranges || '').split(',').filter(Boolean).map((x) => x.split('-'));
      });
      const status = $('[data-status]', table.parentElement);
      if (!status) return;
      const today = byDay[day] || [];
      const open = today.some((r) => mins >= toM(r[0]) && mins < toM(r[1]));
      let txt = open ? T.openNow : T.closedNow;
      if (!open) {
        const later = today.find((r) => toM(r[0]) > mins);
        if (later) txt += ' · ' + (T.reopensAt || '').replace('[time]', later[0]);
        else {
          for (let k = 1; k <= 7; k++) {
            const d = (day + k) % 7, rs = byDay[d];
            if (rs && rs.length) {
              const row = rows.find((r) => +r.dataset.day === d);
              txt += ' · ' + (k === 1
                ? (T.reopensTomorrow || '').replace('[time]', rs[0][0])
                : (T.reopensAt || '').replace('[time]', rs[0][0]) + ' (' + (row ? row.querySelector('th').textContent.trim().toLowerCase() : '') + ')');
              break;
            }
          }
        }
      }
      status.classList.toggle('open', open);
      $('span', status).textContent = txt;
    });
  }
  renderHours();
  setInterval(renderHours, 60000);

  /* ---------- Editor del tema: riapplica gli script quando si modifica una sezione ---------- */
  document.addEventListener('shopify:section:load', () => renderHours());
})();

/* Mappa caricata solo dopo il clic: prima nessun dato va a Google */
document.addEventListener('click', function (e) {
  var btn = e.target.closest('[data-map-load]');
  if (!btn) return;
  var map = btn.closest('[data-map]');
  var tpl = map && map.querySelector('[data-map-template]');
  if (!tpl) return;
  map.appendChild(tpl.content.cloneNode(true));
  var consent = map.querySelector('.map__consent');
  if (consent) consent.remove();
});

/* Banner cookie di Shopify: aggiunge una X per chiuderlo senza accettare.
   Chiudere con la X equivale a "Declina": nessun cookie di statistica o marketing. */
(function () {
  var DECLINE = '.shopify-pc__banner__btn-decline, #shopify-pc__banner__btn-decline';
  function check() {
    var decline = document.querySelector(DECLINE);
    if (!decline) return;
    var box = decline.closest('.shopify-pc__banner__dialog, #shopify-pc__banner__body, #shopify-pc__banner, [role="dialog"], section') || decline.parentElement;
    if (!box || box.querySelector('.pap-consent-close')) return;
    if (getComputedStyle(box).position === 'static') box.style.position = 'relative';
    var x = document.createElement('button');
    x.type = 'button';
    x.className = 'pap-consent-close';
    x.setAttribute('aria-label', 'Chiudi senza accettare');
    x.innerHTML = '&times;';
    x.addEventListener('click', function () { decline.click(); });
    box.appendChild(x);
  }
  check();
  new MutationObserver(check).observe(document.documentElement, { childList: true, subtree: true });
})();
