(function () {
  'use strict';

  const D = window.LLAMA_DATA || {};
  const FUENTES = Array.isArray(window.LLAMA_FUENTES) ? window.LLAMA_FUENTES : [];
  const BOUNDARY = window.LLAMA_BOUNDARY || null;

  const $ = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));

  const esc = (v) => String(v == null ? '' : v).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const norm = (v) => String(v == null ? '' : v).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  const group = (n) => String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
  const decimalComma = (s) => String(s).replace('.', ',');

  const srcMap = new Map(FUENTES.map((f) => [Number(f.id), f]));
  const galeria = Array.isArray(D.galeria) ? D.galeria : [];
  const galByFile = new Map(galeria.map((g) => [String(g.file || '').split('/').pop(), g]));
  const reducedMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  const EV_LABEL = { documentado: 'Documentado', secundario: 'Secundario', inferido: 'Inferido', tradicion: 'Tradición', vacio: 'Vacío' };
  const EV_CLASSES = ['documentado', 'secundario', 'inferido', 'tradicion', 'vacio'];
  const TYPE_LABEL = {
    'académica': 'Académica', 'oficial': 'Oficial', 'histórica': 'Histórica', 'archivo': 'Archivo',
    'prensa': 'Prensa', 'blog': 'Blog', 'cartografía abierta': 'Cartografía abierta',
    'geográfica': 'Geográfica', 'imagen': 'Imagen', 'wiki': 'Wiki'
  };
  const TYPE_ORDER = ['académica', 'oficial', 'histórica', 'archivo', 'prensa', 'blog', 'cartografía abierta', 'geográfica', 'imagen', 'wiki'];

  const ERAS = {
    prehispanico: { label: 'Prehispánico', range: 'Siglo XV' },
    colonia: { label: 'Colonia', range: '' },
    independencia: { label: 'Independencia', range: '' },
    republica: { label: 'República', range: '' },
    siglo_xx: { label: 'Siglo XX', range: '' },
    siglo_xxi: { label: 'Siglo XXI', range: '' }
  };
  const ERA_ORDER = ['prehispanico', 'colonia', 'independencia', 'republica', 'siglo_xx', 'siglo_xxi'];

  const PLACE_TYPE = {
    pueblo: 'Pueblo · capital', cerro: 'Cerro', central: 'Central hidroeléctrica',
    centro_poblado: 'Centro poblado', caserio: 'Caserío', puente: 'Puente', contexto: 'Contexto provincial'
  };

  const evLabel = (ev) => EV_LABEL[ev] || ev || 'Vacío';
  const evClass = (ev) => (EV_CLASSES.includes(ev) ? ev : 'vacio');
  const typeLabel = (t) => TYPE_LABEL[t] || t || '';
  const badge = (ev) => `<span class="badge badge--${evClass(ev)}">${esc(evLabel(ev))}</span>`;
  const placeTypeLabel = (t) => PLACE_TYPE[t] || t || '';

  function sourceChips(ids, label = 'Fuentes') {
    const list = Array.isArray(ids) ? ids.filter((id) => srcMap.has(Number(id))) : [];
    if (!list.length) return '';
    return `<div class="source-chips"><span class="source-chips__label">${esc(label)}</span>${list.map((id) => `<button class="src-chip" type="button" data-source="${Number(id)}" aria-label="Abrir fuente ${Number(id)}">[${Number(id)}]</button>`).join('')}</div>`;
  }

  function withRefs(text) {
    return esc(text).replace(/\[(\d+)\]/g, (m, id) => (srcMap.has(Number(id)) ? `<button class="src-chip" type="button" data-source="${Number(id)}" aria-label="Abrir fuente ${Number(id)}">[${id}]</button>` : m));
  }

  function formatDateEs(iso) {
    const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(iso || ''));
    if (!m) return String(iso || '');
    const months = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
    const day = parseInt(m[3], 10);
    const month = months[parseInt(m[2], 10) - 1] || m[2];
    return `${day} de ${month} de ${m[1]}`;
  }

  /* ================= Toast + clipboard + share ================= */
  let toastTimer = null;
  function showToast(msg) {
    const t = $('#toast');
    if (!t) return;
    t.textContent = msg;
    t.classList.add('is-visible');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => t.classList.remove('is-visible'), 2800);
  }

  async function copyText(text) {
    try {
      if (navigator.clipboard && window.isSecureContext) {
        await navigator.clipboard.writeText(text);
        return true;
      }
    } catch (e) { /* fallback */ }
    try {
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.setAttribute('readonly', '');
      ta.style.position = 'fixed';
      ta.style.top = '-1200px';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      ta.setSelectionRange(0, ta.value.length);
      const ok = document.execCommand('copy');
      ta.remove();
      return ok;
    } catch (e) {
      return false;
    }
  }

  async function sharePage() {
    const url = window.location.href;
    if (navigator.share) {
      try {
        await navigator.share({
          title: document.title,
          text: 'Llama (Chota, Cajamarca): archivo vivo, historia, mapa y fuentes.',
          url
        });
        return;
      } catch (err) {
        if (err && err.name === 'AbortError') return;
      }
    }
    const ok = await copyText(url);
    showToast(ok ? 'Enlace copiado al portapapeles' : 'No se pudo copiar el enlace; copia la dirección de la barra');
  }

  /* ================= Source modal ================= */
  let modalReturnFocus = null;

  function openSourceModal(id, opener) {
    const f = srcMap.get(Number(id));
    if (!f) return;
    const modalWrap = $('#source-modal');
    const modal = $('.modal', modalWrap);
    if (!modalWrap || !modal) return;
    modalReturnFocus = opener || document.activeElement;

    $('#modal-kicker').textContent = `Fuente ${String(f.id).padStart(2, '0')} · ${typeLabel(f.tipo)}`;
    $('#modal-title').textContent = f.titulo || ('Fuente ' + f.id);

    const meta = [
      `<span class="source-card__id">#${String(f.id).padStart(2, '0')}</span>`,
      `<span class="source-card__type">${esc(typeLabel(f.tipo))}</span>`,
      badge(f.nivel),
      f.anio ? `<span class="meta-year">${esc(f.anio)}</span>` : ''
    ].filter(Boolean).join('');
    $('#modal-meta').innerHTML = meta;

    const quotesEl = $('#modal-quotes');
    const quotes = Array.isArray(f.quotes) ? f.quotes.filter(Boolean) : [];
    if (quotes.length) {
      const quoteHtml = (q, i) => `<blockquote class="modal-quote"><span class="modal-quote__label">Cita literal ${i + 1} de ${quotes.length}</span><p>${esc(q)}</p></blockquote>`;
      const preview = quotes.slice(0, 3);
      const rest = quotes.slice(3);
      let html = preview.map(quoteHtml).join('');
      if (rest.length) {
        html += `<button class="btn-text modal__more" type="button" id="modal-more" aria-expanded="false" aria-controls="modal-quotes-extra">Ver las ${rest.length} citas restantes</button>
          <div class="modal__quotes-extra" id="modal-quotes-extra" hidden>${rest.map((q, i) => quoteHtml(q, i + 3)).join('')}</div>`;
      }
      quotesEl.innerHTML = html;
      const more = $('#modal-more', quotesEl);
      const extra = $('#modal-quotes-extra', quotesEl);
      if (more && extra) {
        more.addEventListener('click', () => {
          const open = more.getAttribute('aria-expanded') === 'true';
          more.setAttribute('aria-expanded', String(!open));
          extra.hidden = open;
          more.textContent = open ? `Ver las ${rest.length} citas restantes` : 'Mostrar menos citas';
        });
      }
    } else {
      quotesEl.innerHTML = '<p class="modal__uso">Esta fuente no tiene citas literales registradas. Consulta el uso declarado y el enlace original.</p>';
    }

    const usoParts = [];
    if (f.uso) usoParts.push(`<strong>Uso en la investigación</strong>${esc(f.uso)}`);
    if (f.nota) usoParts.push(`<p class="modal__note">${esc(f.nota)}</p>`);
    if (f.estado === 'error') usoParts.push('<p class="modal__note">Intento sin acceso: no respalda afirmaciones del sitio.</p>');
    $('#modal-uso').innerHTML = usoParts.join('');

    const link = $('#modal-link');
    link.href = f.url || '#';
    link.target = '_blank';
    link.rel = 'noopener noreferrer';
    link.style.display = f.url ? '' : 'none';
    modal.dataset.sourceId = String(f.id);

    modalWrap.hidden = false;
    modalWrap.classList.add('is-open');
    document.body.classList.add('modal-open');
    requestAnimationFrame(() => modal.focus());
  }

  function closeSourceModal() {
    const modalWrap = $('#source-modal');
    if (!modalWrap || modalWrap.hidden) return;
    modalWrap.hidden = true;
    modalWrap.classList.remove('is-open');
    document.body.classList.remove('modal-open');
    const target = modalReturnFocus;
    modalReturnFocus = null;
    if (target && typeof target.focus === 'function' && target.isConnected) target.focus();
  }

  function citationText(f) {
    const quotes = Array.isArray(f.quotes) ? f.quotes.filter(Boolean) : [];
    const head = quotes.map((q, i) => (quotes.length > 1 ? `“${q}” [${i + 1}]` : `“${q}”`)).join('\n\n');
    const ref = `${f.titulo || 'Fuente'} (${f.anio || 's. f.'}). ${f.url || ''}`.trim();
    return head ? `${head}\n\n— ${ref}` : ref;
  }

  function trapFocus(e, container) {
    if (e.key !== 'Tab') return;
    const sel = 'a[href],button:not([disabled]),input:not([disabled]),select:not([disabled]),textarea:not([disabled]),[tabindex]:not([tabindex="-1"])';
    const nodes = Array.from(container.querySelectorAll(sel)).filter((el) => el.getClientRects().length > 0 && !el.hidden);
    if (!nodes.length) { e.preventDefault(); container.focus(); return; }
    const first = nodes[0];
    const last = nodes[nodes.length - 1];
    const active = document.activeElement;
    if (e.shiftKey && (active === first || active === container)) { e.preventDefault(); last.focus(); }
    else if (!e.shiftKey && active === last) { e.preventDefault(); first.focus(); }
  }

  /* ================= Hero ================= */
  function initHero() {
    const id = D.identidad || {};
    const set = (sel, val) => { const el = $(sel); if (el && val) el.textContent = val; };
    if (id.altitud_m != null) set('#hero-altitud', group(id.altitud_m) + ' m');
    if (id.superficie_km2 != null) set('#hero-superficie', decimalComma(id.superficie_km2) + ' km²');
    if (id.creacion_distrital && id.creacion_distrital.fecha) {
      const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(id.creacion_distrital.fecha);
      if (m) set('#hero-creacion', `${m[3]}.${m[2]}.${m[1]}`);
    }
    if (id.primera_mencion && id.primera_mencion.texto) set('#hero-mencion', id.primera_mencion.texto);
  }

  /* ================= Toponimia ================= */
  function initToponymy() {
    const tabsEl = $('#toponymy-tabs');
    const panel = $('#toponymy-panel');
    const items = Array.isArray(D.toponimia) ? D.toponimia : [];
    if (!tabsEl || !panel || !items.length) return;

    const VERDICT = ['Verosímil, no acreditada', 'Sin prueba documental', 'Sin nexo local documentado', 'Sin respaldo documental', 'Sin respaldo'];
    tabsEl.setAttribute('role', 'tablist');
    tabsEl.innerHTML = items.map((it, i) => `<button class="tab" type="button" role="tab" id="topo-tab-${i}" aria-controls="topo-panel" aria-selected="${i === 0 ? 'true' : 'false'}" tabindex="${i === 0 ? '0' : '-1'}" data-index="${i}"><span class="tab__idx">${String(i + 1).padStart(2, '0')}</span><span>${esc(it.hipotesis)}</span></button>`).join('');
    panel.id = 'topo-panel';
    panel.setAttribute('role', 'tabpanel');
    panel.setAttribute('aria-labelledby', 'topo-tab-0');

    function activate(i, focusTab) {
      const tabs = $$('.tab', tabsEl);
      tabs.forEach((t, idx) => {
        const on = idx === i;
        t.setAttribute('aria-selected', String(on));
        t.tabIndex = on ? 0 : -1;
      });
      if (focusTab && tabs[i]) tabs[i].focus();
      panel.setAttribute('aria-labelledby', `topo-tab-${i}`);
      const it = items[i];
      const isCamellid = i === 0;
      panel.innerHTML = `
        <div class="panel__top">
          <span class="panel__origen">${esc(it.origen)}</span>
          <span class="panel__num">Hipótesis ${String(i + 1).padStart(2, '0')} / ${String(items.length).padStart(2, '0')}</span>
        </div>
        <h3 class="panel__title">${esc(it.hipotesis)}</h3>
        <p class="panel__detail">${esc(it.detalle)}</p>
        <div class="panel__verdict">
          <span class="badge badge--${isCamellid ? 'inferido' : 'inferido'}">${esc(VERDICT[i] || 'Sin respaldo documental')}</span>
          <p><strong>Valoración:</strong> ${esc(it.valoracion)}.</p>
        </div>
        ${sourceChips(it.fuente_ids, 'Fuentes de la hipótesis')}
      `;
    }

    tabsEl.addEventListener('click', (e) => {
      const tab = e.target.closest('.tab');
      if (tab) activate(Number(tab.dataset.index), false);
    });

    tabsEl.addEventListener('keydown', (e) => {
      const tabs = $$('.tab', tabsEl);
      const current = tabs.indexOf(document.activeElement);
      if (current < 0) return;
      let next = -1;
      if (e.key === 'ArrowRight' || e.key === 'ArrowDown') next = (current + 1) % tabs.length;
      else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') next = (current - 1 + tabs.length) % tabs.length;
      else if (e.key === 'Home') next = 0;
      else if (e.key === 'End') next = tabs.length - 1;
      if (next >= 0) { e.preventDefault(); activate(next, true); }
    });

    activate(0, false);
  }

  /* ================= Timeline ================= */
  const TL = (Array.isArray(D.timeline) ? D.timeline.slice() : []).sort((a, b) => (Number(a.anio) || 0) - (Number(b.anio) || 0));
  const tlState = { era: 'all', onlyDoc: false };
  let tlItems = [];
  let tlListEl = null;

  function eraRange(era) {
    if (era === 'prehispanico') return 'Siglo XV';
    const evs = TL.filter((e) => e.era === era);
    if (!evs.length) return '';
    const min = evs[0];
    const max = evs[evs.length - 1];
    const a = min.anio_texto || min.anio;
    const b = max.anio_texto || max.anio;
    return a === b ? String(a) : `${a} – ${b}`;
  }

  function initTimeline() {
    const filtersEl = $('#era-filters');
    const listEl = $('#timeline-list');
    const emptyEl = $('#tl-empty');
    const liveEl = $('#tl-live');
    const onlyDocEl = $('#only-documented');
    if (!filtersEl || !listEl) return;
    tlListEl = listEl;

    const eraCounts = {};
    TL.forEach((e) => { eraCounts[e.era] = (eraCounts[e.era] || 0) + 1; });
    filtersEl.innerHTML = `<button class="chip" type="button" data-era="all" aria-pressed="true">Todo <span class="chip__n">${TL.length}</span></button>` +
      ERA_ORDER.filter((k) => eraCounts[k]).map((k) => `<button class="chip" type="button" data-era="${k}" aria-pressed="false">${esc(ERAS[k].label)} <span class="chip__n">${eraCounts[k]}</span></button>`).join('');

    function render() {
      const filtered = TL.filter((e) => (tlState.era === 'all' || e.era === tlState.era) && (!tlState.onlyDoc || e.evidencia === 'documentado'));
      $$('.chip', filtersEl).forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.era === tlState.era)));

      if (!filtered.length) {
        listEl.innerHTML = '';
        listEl.hidden = true;
        if (emptyEl) emptyEl.hidden = false;
        tlItems = [];
        $('#tl-current-era').textContent = tlState.era === 'all' ? '—' : (ERAS[tlState.era] ? ERAS[tlState.era].label : '—');
        $('#tl-current-year').textContent = '—';
        $('#tl-counter').textContent = 'evento 0 / 0';
        $('#mtl-era').textContent = tlState.era === 'all' ? '—' : (ERAS[tlState.era] ? ERAS[tlState.era].label : '—');
        $('#mtl-year').textContent = '—';
        $('#mtl-count').textContent = '0 / 0';
        $('#tl-track-fill').style.height = '0%';
        if (liveEl) liveEl.textContent = '0 eventos con esos filtros';
        return;
      }

      listEl.hidden = false;
      if (emptyEl) emptyEl.hidden = true;

      let lastEra = null;
      const parts = [];
      filtered.forEach((e) => {
        if (e.era !== lastEra) {
          lastEra = e.era;
          const era = ERAS[e.era] || { label: e.era, range: '' };
          parts.push(`<div class="era-divider" data-era-divider="${esc(e.era)}"><span class="era-divider__label">${esc(era.label)}</span><span class="era-divider__range">${esc(eraRange(e.era))}</span><span class="era-divider__band" aria-hidden="true"></span></div>`);
        }
        const yearText = e.anio_texto || e.anio;
        const detailId = `detail-${e.id}`;
        parts.push(`
          <article class="tl-item" id="tl-${esc(e.id)}" data-evidence="${esc(e.evidencia)}" data-era="${esc(e.era)}" data-anio="${esc(e.anio)}" data-anio-texto="${esc(yearText)}">
            <div class="tl-card">
              <div class="tl-card__top">
                <span class="tl-year">${esc(yearText)}</span>
                ${badge(e.evidencia)}
              </div>
              <h3 class="tl-card__title">${esc(e.titulo)}</h3>
              <p class="tl-card__summary">${esc(e.resumen)}</p>
              <button class="tl-toggle" type="button" aria-expanded="false" aria-controls="${detailId}">
                <span class="tl-toggle__label">Abrir ficha</span>
                <svg aria-hidden="true"><use href="#i-chevron"/></svg>
              </button>
              <div class="tl-card__detail" id="${detailId}" hidden>
                ${e.detalle ? `<p class="tl-detail-text">${esc(e.detalle)}</p>` : ''}
                ${e.cita ? `<blockquote class="tl-quote"><p>${esc(e.cita)}</p><cite>${esc(e.anio_texto || e.anio)} · Cita textual registrada en las fuentes</cite></blockquote>` : ''}
                ${sourceChips(e.fuente_ids, 'Fuentes del evento')}
              </div>
            </div>
          </article>`);
      });
      listEl.innerHTML = parts.join('');
      tlItems = $$('.tl-item', listEl);
      if (liveEl) liveEl.textContent = `${filtered.length} ${filtered.length === 1 ? 'evento visible' : 'eventos visibles'}`;
      updateTimelineIndicator();
    }

    filtersEl.addEventListener('click', (e) => {
      const btn = e.target.closest('.chip');
      if (!btn) return;
      const era = btn.dataset.era;
      if (era === 'all') {
        tlState.era = 'all';
        tlState.onlyDoc = false;
        if (onlyDocEl) onlyDocEl.checked = false;
      } else {
        tlState.era = era;
      }
      render();
      onScroll();
    });

    if (onlyDocEl) onlyDocEl.addEventListener('change', () => { tlState.onlyDoc = onlyDocEl.checked; render(); onScroll(); });

    function resetFilters() {
      tlState.era = 'all';
      tlState.onlyDoc = false;
      if (onlyDocEl) onlyDocEl.checked = false;
      render();
      onScroll();
    }
    const clearBtn = $('#tl-clear');
    if (clearBtn) clearBtn.addEventListener('click', resetFilters);
    const emptyReset = $('#tl-empty-reset');
    if (emptyReset) emptyReset.addEventListener('click', resetFilters);

    listEl.addEventListener('click', (e) => {
      const btn = e.target.closest('.tl-toggle');
      if (!btn) return;
      const detail = document.getElementById(btn.getAttribute('aria-controls'));
      if (!detail) return;
      const isOpen = btn.getAttribute('aria-expanded') === 'true';
      const nextOpen = !isOpen;
      btn.setAttribute('aria-expanded', String(nextOpen));
      const label = $('.tl-toggle__label', btn);
      if (label) label.textContent = nextOpen ? 'Cerrar ficha' : 'Abrir ficha';
      detail.hidden = !nextOpen;
      const card = btn.closest('.tl-card');
      if (card) card.classList.toggle('is-open', nextOpen);
    });

    render();
    updateTimelineIndicator();
  }

  function updateTimelineIndicator() {
    const fill = $('#tl-track-fill');
    if (!tlListEl) return;
    const eraEl = $('#tl-current-era');
    const yearEl = $('#tl-current-year');
    const countEl = $('#tl-counter');
    if (!eraEl || !yearEl || !countEl) return;
    const mEra = $('#mtl-era');
    const mYear = $('#mtl-year');
    const mCount = $('#mtl-count');

    if (!tlItems.length) {
      if (fill) fill.style.height = '0%';
      return;
    }

    const refY = Math.max(window.innerHeight * 0.42, 180);
    let idx = 0;
    for (let i = 0; i < tlItems.length; i++) {
      if (tlItems[i].getBoundingClientRect().top <= refY) idx = i; else break;
    }
    const item = tlItems[idx];
    const eraKey = item.getAttribute('data-era');
    const eraLabel = ERAS[eraKey] ? ERAS[eraKey].label : eraKey;
    const year = item.getAttribute('data-anio-texto') || item.getAttribute('data-anio');
    eraEl.textContent = eraLabel;
    yearEl.textContent = year;
    yearEl.dataset.len = year.length > 6 ? 'long' : 'short';
    countEl.textContent = `evento ${idx + 1} / ${tlItems.length}`;
    if (mEra) mEra.textContent = eraLabel;
    if (mYear) mYear.textContent = year;
    if (mCount) mCount.textContent = `${idx + 1} / ${tlItems.length}`;

    if (fill) {
      const rect = tlListEl.getBoundingClientRect();
      const raw = (refY - rect.top) / (rect.height || 1);
      const progress = Math.max(0, Math.min(1, raw));
      fill.style.height = `${(progress * 100).toFixed(1)}%`;
    }
  }

  /* ================= Fundación ================= */
  function initFoundation() {
    const grid = $('#foundation-grid');
    const items = Array.isArray(D.fundacion) ? D.fundacion : [];
    if (!grid) return;
    if (!items.length) { const sec = $('.foundation'); if (sec) sec.hidden = true; return; }
    grid.innerHTML = items.map((f) => `
      <article class="f-card">
        <div class="f-card__year">${esc(f.anio)}</div>
        <div class="f-card__fecha">${esc(f.fecha)}</div>
        <h4 class="f-card__title">${esc(f.titulo)}</h4>
        <p class="f-card__text">${esc(f.texto)}</p>
        <div class="f-card__foot">
          ${badge(f.evidencia)}
          ${sourceChips(f.fuente_ids, 'Fuente')}
        </div>
      </article>`).join('');
  }

  /* ================= Territorio + Mapa ================= */
  function haversineKm(lat1, lon1, lat2, lon2) {
    const R = 6371;
    const toRad = (d) => d * Math.PI / 180;
    const dLat = toRad(lat2 - lat1);
    const dLon = toRad(lon2 - lon1);
    const a = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2;
    return 2 * R * Math.asin(Math.min(1, Math.sqrt(a)));
  }

  function fmtKm(km) {
    const fixed = km < 10 ? km.toFixed(2) : km.toFixed(1);
    return fixed.replace('.', ',');
  }

  function initTerritory() {
    const dl = $('#territory-dl');
    const id = D.identidad || {};
    if (dl) {
      const lim = id.limites || {};
      dl.innerHTML = `
        <div><dt>Distrito</dt><dd>${esc(id.nombre || 'Llama')} · ubigeo 060411</dd></div>
        <div><dt>Provincia y región</dt><dd>${esc(id.provincia || 'Chota')}, ${esc(id.departamento || 'Cajamarca')}</dd></div>
        <div><dt>Altitud de la capital</dt><dd>${id.altitud_m != null ? esc(group(id.altitud_m)) + ' m s. n. m.' : '—'}</dd></div>
        <div><dt>Superficie</dt><dd>${id.superficie_km2 != null ? esc(decimalComma(id.superficie_km2)) + ' km²' : '—'}</dd></div>
        <div><dt>Límites referenciales</dt><dd>Norte: ${esc(lim.norte || '—')}. Sur: ${esc(lim.sur || '—')}. Este: ${esc(lim.este || '—')}. Oeste: ${esc(lim.oeste || '—')}.</dd></div>
        <div><dt>Polígono</dt><dd>OpenStreetMap relación 1901140 · 1 170 puntos · ODbL. No es cartografía oficial.</dd></div>
        <div><dt>Fuentes</dt><dd>${sourceChips([13, 48, 43, 55], 'Ver')}</dd></div>
      `;
    }

    try { initMap(); } catch (err) { initMapFallback(); }
  }

  function initMapFallback() {
    const fallback = $('#map-fallback');
    if (fallback) fallback.hidden = false;
    const svg = $('#district-map');
    if (svg && !svg.querySelector('.map-boundary')) {
      svg.innerHTML = '<path class="map-boundary" d="M400 90 C 520 90, 640 180, 650 300 C 660 430, 560 540, 430 550 C 300 560, 170 480, 150 350 C 130 220, 260 90, 400 90 Z"/>';
    }
    ['map-zoom-in', 'map-zoom-out', 'map-reset'].forEach((id) => { const b = document.getElementById(id); if (b) b.disabled = true; });
  }

  function markerShape(type) {
    switch (type) {
      case 'pueblo': return '<circle class="map-marker__shape" r="7"/><circle r="2" fill="#0E1C1A"/>';
      case 'cerro': return '<path class="map-marker__shape" d="M0 -9 L8.5 6 L-8.5 6 Z"/>';
      case 'central': return '<path class="map-marker__shape" d="M1.5 -10 L-6 1 L-0.5 1 L-2 10 L6 -2 L0.5 -2 Z"/>';
      case 'centro_poblado': return '<circle class="map-marker__shape" r="5.5"/>';
      case 'caserio': return '<circle class="map-marker__shape map-marker__shape--hollow" r="5"/>';
      case 'puente': return '<path class="map-marker__shape--line" d="M-9 5 Q0 -9 9 5 M-9 5 L-9 8 M9 5 L9 8 M-3 5 L-3 8 M3 5 L3 8"/>';
      default: return '<circle class="map-marker__shape" r="5"/>';
    }
  }

  function markerIcon(type) {
    switch (type) {
      case 'pueblo': return '<svg viewBox="0 0 16 16" aria-hidden="true"><circle cx="8" cy="8" r="5" fill="currentColor"/></svg>';
      case 'cerro': return '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M8 2 L14 13 H2 Z" fill="currentColor"/></svg>';
      case 'central': return '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M9 1 L3 9 H7 L6 15 L13 6 H8 Z" fill="currentColor"/></svg>';
      case 'centro_poblado': return '<svg viewBox="0 0 16 16" aria-hidden="true"><circle cx="8" cy="8" r="4.5" fill="currentColor"/></svg>';
      case 'caserio': return '<svg viewBox="0 0 16 16" aria-hidden="true"><circle cx="8" cy="8" r="4.5" fill="none" stroke="currentColor" stroke-width="1.6"/></svg>';
      case 'puente': return '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M1 10 Q8 2 15 10 M2 10 L2 13 M8 10 L8 13 M14 10 L14 13" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/></svg>';
      default: return '<svg viewBox="0 0 16 16" aria-hidden="true"><circle cx="8" cy="8" r="4" fill="currentColor"/></svg>';
    }
  }

  function initMap() {
    const svg = $('#district-map');
    const fallback = $('#map-fallback');
    if (!svg) return;

    let ring = null;
    try {
      if (BOUNDARY && Array.isArray(BOUNDARY.features)) {
        for (const feat of BOUNDARY.features) {
          const g = feat && feat.geometry;
          if (!g) continue;
          if (g.type === 'Polygon' && g.coordinates && g.coordinates[0]) { ring = g.coordinates[0]; break; }
          if (g.type === 'MultiPolygon' && g.coordinates && g.coordinates.length) {
            ring = g.coordinates.reduce((a, b) => ((a && a.length >= b.length) ? a : b), [])[0];
            break;
          }
        }
      }
    } catch (e) { ring = null; }

    const W = 800, H = 640;
    const padX = 64, padTop = 66, padBottom = 66;
    let project = null;
    let boundaryD = '';
    let contours = '';
    let scaleMarkup = '';
    let pxPerKm = 0;

    if (ring && ring.length > 2) {
      let minLon = Infinity, maxLon = -Infinity, minLat = Infinity, maxLat = -Infinity;
      for (const pt of ring) {
        const lon = Number(pt[0]); const lat = Number(pt[1]);
        if (!Number.isFinite(lon) || !Number.isFinite(lat)) continue;
        if (lon < minLon) minLon = lon;
        if (lon > maxLon) maxLon = lon;
        if (lat < minLat) minLat = lat;
        if (lat > maxLat) maxLat = lat;
      }
      const lat0 = (minLat + maxLat) / 2;
      const cos = Math.cos(lat0 * Math.PI / 180);
      const rawW = (maxLon - minLon) * cos;
      const rawH = (maxLat - minLat);
      const availW = W - padX * 2;
      const availH = H - padTop - padBottom;
      const scale = Math.min(availW / rawW, availH / rawH);
      const offX = (W - rawW * scale) / 2;
      const offY = padTop + (availH - rawH * scale) / 2;

      project = (lon, lat) => [
        offX + (lon - minLon) * cos * scale,
        offY + (maxLat - lat) * scale
      ];

      const pts = [];
      for (const pt of ring) {
        const lon = Number(pt[0]); const lat = Number(pt[1]);
        if (!Number.isFinite(lon) || !Number.isFinite(lat)) continue;
        const p = project(lon, lat);
        pts.push([p[0], p[1]]);
      }
      if (pts.length > 2) {
        boundaryD = 'M' + pts.map((p) => `${p[0].toFixed(1)} ${p[1].toFixed(1)}`).join(' L') + ' Z';
        // centroide aproximado
        let cx = 0, cy = 0;
        pts.forEach((p) => { cx += p[0]; cy += p[1]; });
        cx /= pts.length; cy /= pts.length;
        const factors = [0.9, 0.78, 0.66, 0.54, 0.42, 0.3, 0.18];
        contours = factors.map((f, i) => {
          const d = 'M' + pts.filter((_, idx) => idx % 2 === 0).map((p) => `${(cx + (p[0] - cx) * f + (1 - f) * (i % 2 ? 6 : -4)).toFixed(1)} ${(cy + (p[1] - cy) * f + (1 - f) * (i % 2 ? -5 : 4)).toFixed(1)}`).join(' L') + ' Z';
          return `<path class="map-contour" d="${d}" style="opacity:${(0.5 + i * 0.06).toFixed(2)}"/>`;
        }).join('');
        pxPerKm = scale / 111.32;
        const candidates = [1, 2, 5, 10, 15, 20];
        let km = candidates[0];
        for (const c of candidates) { if (c * pxPerKm <= 118) km = c; }
        const len = km * pxPerKm;
        const x0 = 46, y0 = H - 30;
        scaleMarkup = `<g class="map-scale"><line class="map-scale-line" x1="${x0}" y1="${y0}" x2="${(x0 + len).toFixed(1)}" y2="${y0}"/><line class="map-scale-line" x1="${x0}" y1="${y0 - 4}" x2="${x0}" y2="${y0 + 4}"/><line class="map-scale-line" x1="${(x0 + len).toFixed(1)}" y1="${y0 - 4}" x2="${(x0 + len).toFixed(1)}" y2="${y0 + 4}"/><text class="map-scale-text" x="${x0}" y="${y0 - 8}">${km} km</text></g>`;
      }
    }

    if (!boundaryD) {
      initMapFallback();
      renderPlaceLists(null, null);
      selectPlace('llama', null);
      return;
    }

    if (fallback) fallback.hidden = true;

    let grid = '';
    for (let x = 80; x < W; x += 80) grid += `<line class="map-grid-line" x1="${x}" y1="0" x2="${x}" y2="${H}"/>`;
    for (let y = 80; y < H; y += 80) grid += `<line class="map-grid-line" x1="0" y1="${y}" x2="${W}" y2="${y}"/>`;

    svg.innerHTML = `
      <defs><clipPath id="map-clip"><path d="${boundaryD}"/></clipPath></defs>
      <g class="map-grid" aria-hidden="true">${grid}</g>
      <g id="map-viewport">
        <g clip-path="url(#map-clip)" aria-hidden="true">${contours}</g>
        <path class="map-boundary" d="${boundaryD}"/>
        ${scaleMarkup}
        <g id="map-markers"></g>
      </g>`;

    const markersLayer = $('#map-markers', svg);
    const mainPlaces = (Array.isArray(D.lugares) ? D.lugares : []).filter((p) => p.tipo !== 'contexto' && Number.isFinite(Number(p.lat)) && Number.isFinite(Number(p.lon)));
    const labelPos = {
      llama: { dx: 13, dy: -20, anchor: 'start' },
      cerro_llipta: { dx: -16, dy: 20, anchor: 'end' },
      carhuaquero: { dx: 0, dy: 44, anchor: 'middle' },
      carniche_bajo: { dx: 0, dy: -20, anchor: 'middle' },
      checopon: { dx: 12, dy: -9, anchor: 'start' },
      puente_cumbil: { dx: 12, dy: 17, anchor: 'start' }
    };

    const markers = [];
    const parser = new DOMParser();
    function parseSvgNode(markup) {
      const doc = parser.parseFromString(`<svg xmlns="http://www.w3.org/2000/svg">${markup}</svg>`, 'image/svg+xml');
      return doc.documentElement.firstElementChild;
    }

    mainPlaces.forEach((p, i) => {
      const [x, y] = project(Number(p.lon), Number(p.lat));
      const lp = labelPos[p.id] || { dx: 12, dy: -10, anchor: 'start' };
      const markup = `<g class="map-marker" tabindex="0" role="button" data-place-id="${esc(p.id)}" aria-label="${esc(p.nombre + ', ' + placeTypeLabel(p.tipo))}" transform="translate(${x.toFixed(1)} ${y.toFixed(1)}) scale(1)">
        <circle class="map-marker__hit" r="26"/>
        ${markerShape(p.tipo)}
        <text class="map-marker__label" x="${lp.dx}" y="${lp.dy}" text-anchor="${lp.anchor}">${esc(p.nombre.replace(/\s*\(.*?\)\s*/g, ''))}</text>
      </g>`;
      const node = parseSvgNode(markup);
      if (!node) return;
      markersLayer.appendChild(node);
      markers.push({ id: p.id, el: node, x, y });
      setTimeout(() => node.classList.add('is-in'), reducedMotion ? 0 : 160 + i * 90);
    });

    let zoom = 1;
    const ZOOM_MIN = 1, ZOOM_MAX = 3.6;
    function applyZoom() {
      const w = W / zoom, h = H / zoom;
      const x = (W - w) / 2, y = (H - h) / 2;
      svg.setAttribute('viewBox', `${x.toFixed(2)} ${y.toFixed(2)} ${w.toFixed(2)} ${h.toFixed(2)}`);
      markers.forEach((m) => {
        m.el.setAttribute('transform', `translate(${m.x.toFixed(1)} ${m.y.toFixed(1)}) scale(${(1 / zoom).toFixed(3)})`);
      });
    }

    const zin = $('#map-zoom-in'), zout = $('#map-zoom-out'), zreset = $('#map-reset');
    if (zin) zin.addEventListener('click', () => { zoom = Math.min(ZOOM_MAX, zoom * 1.38); applyZoom(); });
    if (zout) zout.addEventListener('click', () => { zoom = Math.max(ZOOM_MIN, zoom / 1.38); applyZoom(); });
    if (zreset) zreset.addEventListener('click', () => { zoom = 1; applyZoom(); });

    markersLayer.addEventListener('click', (e) => {
      const m = e.target.closest('.map-marker');
      if (!m) return;
      let best = m;
      let bestDist = Infinity;
      markersLayer.querySelectorAll('.map-marker').forEach((el) => {
        const hit = el.querySelector('.map-marker__hit');
        if (!hit) return;
        const r = hit.getBoundingClientRect();
        const d = Math.hypot(e.clientX - (r.left + r.width / 2), e.clientY - (r.top + r.height / 2));
        if (d < bestDist) { bestDist = d; best = el; }
      });
      selectPlace(best.getAttribute('data-place-id'), markers);
    });
    markersLayer.addEventListener('keydown', (e) => {
      if (e.key !== 'Enter' && e.key !== ' ') return;
      const m = e.target.closest('.map-marker');
      if (m) { e.preventDefault(); selectPlace(m.getAttribute('data-place-id'), markers); }
    });

    renderPlaceLists(mainPlaces, markers);
    selectPlace('llama', markers);
    applyZoom();
  }

  let currentPlaceId = null;

  function renderPlaceLists(mainPlaces, markers) {
    const placeList = $('#place-list');
    const contextChips = $('#context-chips');
    const allPlaces = Array.isArray(D.lugares) ? D.lugares : [];

    if (placeList) {
      const list = (mainPlaces || allPlaces.filter((p) => p.tipo !== 'contexto' && Number.isFinite(Number(p.lat)) && Number.isFinite(Number(p.lon))));
      placeList.setAttribute('role', 'group');
      placeList.setAttribute('aria-label', 'Lugares del distrito de Llama');
      placeList.innerHTML = list.map((p) => `<button class="place-btn" type="button" data-place-id="${esc(p.id)}"><span class="place-btn__icon">${markerIcon(p.tipo)}</span><span>${esc(p.nombre)}</span><span class="place-btn__type">${esc(placeTypeLabel(p.tipo))}</span></button>`).join('');
      placeList.addEventListener('click', (e) => {
        const b = e.target.closest('.place-btn');
        if (b) selectPlace(b.getAttribute('data-place-id'), markers || null);
      });
    }
    if (contextChips) {
      const ctx = allPlaces.filter((p) => p.tipo === 'contexto' && Number.isFinite(Number(p.lat)) && Number.isFinite(Number(p.lon)));
      contextChips.innerHTML = ctx.map((p) => `<button class="context-chip" type="button" data-place-id="${esc(p.id)}">${esc(p.nombre)}</button>`).join('');
      contextChips.addEventListener('click', (e) => {
        const b = e.target.closest('.context-chip');
        if (b) selectPlace(b.getAttribute('data-place-id'), markers || null);
      });
    }
  }

  function selectPlace(id, markers) {
    const allPlaces = Array.isArray(D.lugares) ? D.lugares : [];
    const p = allPlaces.find((x) => x.id === id);
    if (!p) return;
    currentPlaceId = id;

    $$('.place-btn').forEach((b) => b.classList.toggle('is-active', b.getAttribute('data-place-id') === id));
    $$('.context-chip').forEach((b) => b.classList.toggle('is-active', b.getAttribute('data-place-id') === id));
    if (markers) markers.forEach((m) => m.el.classList.toggle('is-active', m.id === id));

    const detail = $('#place-detail');
    if (!detail) return;

    const hasCoords = Number.isFinite(Number(p.lat)) && Number.isFinite(Number(p.lon));
    const metaBits = [];
    if (hasCoords) metaBits.push(`Lat ${Number(p.lat).toFixed(5)} · Lon ${Number(p.lon).toFixed(5)}`);
    metaBits.push(esc(placeTypeLabel(p.tipo)));

    let distanceLine = '';
    const llama = allPlaces.find((x) => x.id === 'llama');
    if (hasCoords && llama && id !== 'llama' && Number.isFinite(Number(llama.lat)) && Number.isFinite(Number(llama.lon))) {
      const km = haversineKm(Number(llama.lat), Number(llama.lon), Number(p.lat), Number(p.lon));
      distanceLine = `<p class="place-detail__distance">A ${fmtKm(km)} km de Llama (pueblo) en línea recta, calculado desde coordenadas.</p>`;
    }

    let photoHtml = '';
    if (p.foto) {
      const gal = galByFile.get(p.foto);
      if (gal) {
        const isLocal = !!gal.es_de_llama;
        const src = 'assets/img/' + p.foto;
        photoHtml = `<figure class="place-photo">
          <img src="${esc(src)}" width="${Number(gal.ancho) || 800}" height="${Number(gal.alto) || 600}" alt="${esc(gal.alt || gal.titulo || '')}" loading="lazy" decoding="async">
          <figcaption>${esc(gal.credito || gal.autor || '')} · ${isLocal ? 'Imagen del distrito de Llama' : 'Contexto regional; no es Llama'} · <a href="${esc(gal.url_pagina || '#')}" target="_blank" rel="noopener noreferrer">Ver ficha en Commons <svg class="ico-ext" aria-hidden="true"><use href="#i-external"/></svg></a></figcaption>
        </figure>`;
      }
    }

    detail.innerHTML = `
      <p class="place-detail__type">${esc(placeTypeLabel(p.tipo))}</p>
      <h3>${esc(p.nombre)}</h3>
      <div>${badge(p.evidencia)}</div>
      <p class="place-detail__summary">${esc(p.resumen || '')}</p>
      ${p.detalle ? `<p class="place-detail__detail">${esc(p.detalle)}</p>` : ''}
      <div class="place-detail__meta">${metaBits.map((m) => `<span>${m}</span>`).join('')}</div>
      ${distanceLine}
      ${sourceChips(p.fuente_ids, 'Fuentes del lugar')}
      ${photoHtml}
    `;
  }

  /* ================= Cifras ================= */
  function initCifras() {
    const id = D.identidad || {};
    const dl = $('#identity-dl');
    if (dl) {
      const lim = id.limites || {};
      const cre = id.creacion_distrital || {};
      const pm = id.primera_mencion || {};
      const rows = [];
      rows.push(`<div><dt>Distrito</dt><dd>${esc(id.nombre || 'Llama')} <small>Ubigeo 060411 · ${esc(id.categoria || 'Distrito')}</small></dd></div>`);
      rows.push(`<div><dt>Provincia</dt><dd>${esc(id.provincia || 'Chota')}</dd></div>`);
      rows.push(`<div><dt>Región</dt><dd>${esc(id.departamento || 'Cajamarca')} <small>${esc(id.pais || 'Perú')}</small></dd></div>`);
      rows.push(`<div><dt>Capital</dt><dd>${esc(id.capital || 'Llama')}</dd></div>`);
      rows.push(`<div><dt>Altitud</dt><dd>${id.altitud_m != null ? esc(group(id.altitud_m)) + ' m s. n. m.' : '—'} <small>${esc(id.altitud_nota || '')}</small></dd></div>`);
      rows.push(`<div><dt>Superficie</dt><dd>${id.superficie_km2 != null ? esc(decimalComma(id.superficie_km2)) + ' km²' : '—'} <small>${esc(id.superficie_nota || '')}</small></dd></div>`);
      rows.push(`<div><dt>Creación distrital</dt><dd>${esc(formatDateEs(cre.fecha))} <small>${esc(cre.norma || '')} ${cre.nota ? '· ' + esc(cre.nota) : ''}</small> ${sourceChips(cre.fuente_ids, 'Fuentes')}</dd></div>`);
      rows.push(`<div><dt>Primera mención</dt><dd>${esc(pm.texto || '—')} <small>${esc(pm.nota || '')}</small> ${pm.fuente_id ? sourceChips([pm.fuente_id], 'Fuente') : ''}</dd></div>`);
      rows.push(`<div><dt>Límites</dt><dd>Norte: ${esc(lim.norte || '—')}. Sur: ${esc(lim.sur || '—')}. Este: ${esc(lim.este || '—')}. Oeste: ${esc(lim.oeste || '—')}. <small>${esc(id.limites_nota || '')}</small> ${id.limites_fuente_id ? sourceChips([id.limites_fuente_id], 'Fuente') : ''}</dd></div>`);
      if (Array.isArray(id.coords) && id.coords.length === 2) {
        rows.push(`<div><dt>Coordenadas</dt><dd>${esc(Number(id.coords[0]).toFixed(4))}, ${esc(Number(id.coords[1]).toFixed(4))} <small>${esc(id.coords_nota || '')}</small></dd></div>`);
      }
      dl.innerHTML = rows.join('');
    }

    // Presente: números verificados
    const cifras = Array.isArray(D.cifras) ? D.cifras : [];
    const findCifra = (key) => cifras.find((c) => c.id === key);
    const presentIds = ['carhuaquero_iv', 'titulos_2025', 'pobreza_2018', 'idh_2019'];
    const pn = $('#presente-numbers');
    if (pn) {
      pn.innerHTML = presentIds.map((key) => {
        const c = findCifra(key);
        if (!c) return '';
        let value = c.valor;
        if (key === 'idh_2019') value = decimalComma(value);
        const unit = c.unidad === 'índice 0–1' ? 'IDH 2019 · índice 0–1' : (c.unidad || '');
        return `<div class="pnum">
          <span class="pnum__value">${esc(value)}</span>
          <span class="pnum__unit">${esc(unit)}</span>
          <span class="pnum__label">${esc(c.label)}</span>
          ${c.nota ? `<span class="pnum__note">${esc(c.nota)}</span>` : ''}
          <span class="pnum__source">${sourceChips([c.fuente_id], 'Fuente')}</span>
        </div>`;
      }).join('');
    }

    const ecoEl = $('#economy-list');
    const eco = Array.isArray(D.economia) ? D.economia : [];
    if (ecoEl) {
      ecoEl.innerHTML = eco.map((e, i) => `
        <article class="eco-item">
          <span class="eco-item__num">${String(i + 1).padStart(2, '0')} / ${String(eco.length).padStart(2, '0')}</span>
          <h4>${esc(e.titulo)}</h4>
          <p>${esc(e.texto)}</p>
          ${sourceChips(e.fuente_ids, 'Fuentes')}
        </article>`).join('');
    }

    initPopulationChart();
  }

  let chartData = [];
  let chartTooltipHide = null;

  function initPopulationChart() {
    const svg = $('#pop-chart');
    const wrap = $('#pop-chart-wrap');
    const tooltip = $('#chart-tooltip');
    const tableEl = $('#pop-table');
    const sourceEl = $('#pop-source');
    if (!svg || !wrap) return;
    chartData = (Array.isArray(D.poblacion) ? D.poblacion.slice() : []).sort((a, b) => (Number(a.anio) || 0) - (Number(b.anio) || 0));
    if (!chartData.length) return;

    let chartSeen = reducedMotion || typeof IntersectionObserver === 'undefined';
    if (!chartSeen) {
      const co = new IntersectionObserver((entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          chartSeen = true;
          svg.classList.add('in-view');
          co.disconnect();
        }
      }, { threshold: 0.25 });
      co.observe(wrap);
    }

    // Tabla accesible
    if (tableEl) {
      const rows = chartData.map((p) => `<tr><td class="num">${esc(p.anio)}</td><td class="num">${esc(group(p.habitantes))}</td><td>${esc(p.nota || '')}</td><td>${sourceChips([p.fuente_id], 'Fuente')}</td></tr>`).join('');
      tableEl.innerHTML = `<table><thead><tr><th>Año</th><th>Habitantes</th><th>Nota</th><th>Fuente</th></tr></thead><tbody>${rows}</tbody></table>`;
    }
    if (sourceEl) {
      const ids = Array.from(new Set(chartData.map((p) => p.fuente_id))).filter((x) => srcMap.has(Number(x)));
      sourceEl.innerHTML = `Población por censo · solo años con dato, sin interpolaciones. Fuentes: ${sourceChips(ids, 'Ver')}`;
    }

    function render() {
      const w = Math.max(300, Math.floor(wrap.clientWidth || 700));
      const h = w < 520 ? 300 : 360;
      svg.setAttribute('viewBox', `0 0 ${w} ${h}`);
      svg.setAttribute('width', w);
      svg.setAttribute('height', h);

      const left = w < 420 ? 36 : 46;
      const right = w < 420 ? 8 : 20;
      const top = 34;
      const bottom = 40;
      const plotW = w - left - right;
      const plotH = h - top - bottom;
      const maxVal = 9000;
      const n = chartData.length;
      const band = plotW / n;
      const barW = Math.max(12, Math.min(58, band * 0.56));

      let out = '';
      const ticks = [0, 3000, 6000, 9000];
      ticks.forEach((t) => {
        const y = top + plotH * (1 - t / maxVal);
        out += `<line class="chart-grid-line" x1="${left}" y1="${y.toFixed(1)}" x2="${(w - right).toFixed(1)}" y2="${y.toFixed(1)}"/>`;
        out += `<text class="chart-axis-label" x="${(left - 7).toFixed(1)}" y="${(y + 3.5).toFixed(1)}" text-anchor="end">${t === 0 ? '0' : group(t)}</text>`;
      });

      let maxIdx = 0;
      chartData.forEach((p, i) => { if (p.habitantes > chartData[maxIdx].habitantes) maxIdx = i; });

      chartData.forEach((p, i) => {
        const cx = left + band * (i + 0.5);
        const val = Number(p.habitantes) || 0;
        const barH = Math.max(1, plotH * (val / maxVal));
        const y = top + plotH - barH;
        const label = `${p.anio}: ${group(val)} habitantes. ${p.nota || ''}`;
        out += `<g class="chart-bar-group" tabindex="0" role="img" aria-label="${esc(label)}" data-index="${i}">
          <rect class="chart-hit" x="${(cx - band / 2).toFixed(1)}" y="${top}" width="${band.toFixed(1)}" height="${(plotH + 10).toFixed(1)}"/>
          <rect class="chart-bar${i === maxIdx ? ' chart-bar--max' : ''}" x="${(cx - barW / 2).toFixed(1)}" y="${y.toFixed(1)}" width="${barW.toFixed(1)}" height="${barH.toFixed(1)}" rx="1.5" style="transition-delay:${i * 65}ms"/>
          <text class="chart-value" x="${cx.toFixed(1)}" y="${Math.max(14, y - 6).toFixed(1)}" text-anchor="middle">${group(val)}</text>
          <text class="chart-year" x="${cx.toFixed(1)}" y="${(top + plotH + 20).toFixed(1)}" text-anchor="middle">${p.anio}</text>
        </g>`;
      });

      svg.innerHTML = out;
      if (chartSeen) requestAnimationFrame(() => svg.classList.add('in-view'));
    }

    let activeIdx = -1;
    function showTooltip(i, groupEl) {
      if (!tooltip || i < 0 || i >= chartData.length || !groupEl) return;
      activeIdx = i;
      $$('.chart-bar-group', svg).forEach((g) => g.classList.toggle('is-active', Number(g.dataset.index) === i));
      const p = chartData[i];
      tooltip.innerHTML = `<strong>${esc(group(p.habitantes))} habitantes</strong>Censo ${esc(p.anio)}${p.nota ? `<small>${esc(p.nota)}</small>` : ''}<small>Fuente [${esc(p.fuente_id)}]</small>`;
      const w = Math.max(300, wrap.clientWidth || 700);
      const vb = svg.viewBox && svg.viewBox.baseVal ? svg.viewBox.baseVal.width : w;
      const h = svg.viewBox && svg.viewBox.baseVal ? svg.viewBox.baseVal.height : 360;
      const n = chartData.length;
      const left = w < 420 ? 36 : 46;
      const right = w < 420 ? 8 : 20;
      const top = 34;
      const bottom = 40;
      const plotW = w - left - right;
      const plotH = h - top - bottom;
      const band = plotW / n;
      const cx = left + band * (i + 0.5);
      const val = Number(p.habitantes) || 0;
      const y = top + plotH * (1 - val / 9000);
      const scaleX = wrap.clientWidth / vb;
      const scaleY = svg.clientHeight / h;
      tooltip.style.left = `${Math.max(40, Math.min(wrap.clientWidth - 40, cx * scaleX))}px`;
      tooltip.style.top = `${Math.max(70, y * scaleY)}px`;
      tooltip.hidden = false;
    }
    function hideTooltip() {
      if (!tooltip) return;
      tooltip.hidden = true;
      activeIdx = -1;
      $$('.chart-bar-group', svg).forEach((g) => g.classList.remove('is-active'));
    }
    chartTooltipHide = hideTooltip;

    svg.addEventListener('pointerover', (e) => {
      if (e.pointerType === 'touch') return;
      const g = e.target.closest && e.target.closest('.chart-bar-group');
      if (g) showTooltip(Number(g.dataset.index), g);
    });
    svg.addEventListener('pointerout', (e) => {
      if (e.pointerType === 'touch') return;
      const to = e.relatedTarget;
      if (to && to.closest && to.closest('.chart-bar-group')) return;
      hideTooltip();
    });
    svg.addEventListener('focusin', (e) => {
      const g = e.target.closest && e.target.closest('.chart-bar-group');
      if (g) showTooltip(Number(g.dataset.index), g);
    });
    svg.addEventListener('focusout', () => hideTooltip());
    svg.addEventListener('click', (e) => {
      const g = e.target.closest && e.target.closest('.chart-bar-group');
      if (!g) { hideTooltip(); return; }
      showTooltip(Number(g.dataset.index), g);
    });
    svg.addEventListener('keydown', (e) => {
      const g = e.target.closest && e.target.closest('.chart-bar-group');
      if (!g) return;
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        const i = Number(g.dataset.index);
        if (!(activeIdx === i && tooltip && !tooltip.hidden)) showTooltip(i, g);
      } else if (e.key === 'Escape') hideTooltip();
    });

    render();
    if (typeof ResizeObserver !== 'undefined') {
      let roTimer = null;
      const ro = new ResizeObserver(() => {
        clearTimeout(roTimer);
        roTimer = setTimeout(() => { hideTooltip(); render(); }, 120);
      });
      ro.observe(wrap);
    } else {
      window.addEventListener('resize', () => { hideTooltip(); render(); });
    }
  }

  /* ================= Cultura ================= */
  function initCultura() {
    const featureEl = $('#culture-feature');
    const gridEl = $('#culture-grid');
    const contextEl = $('#context-grid');
    const destacada = Array.isArray(D.galeria_destacada) ? D.galeria_destacada : [];
    const cards = Array.isArray(D.cultura) ? D.cultura : [];

    if (featureEl) {
      const file = destacada[0] || 'puente_cumbil_llama.jpg';
      const gal = galByFile.get(file);
      if (gal) {
        featureEl.innerHTML = `
          <figure class="feature-figure">
            <div class="feature-figure__img">
              <span class="feature-tag">Imagen del distrito</span>
              <img src="assets/img/${esc(file)}" width="${Number(gal.ancho) || 640}" height="${Number(gal.alto) || 480}" alt="${esc(gal.alt || gal.titulo || '')}" loading="lazy" decoding="async">
            </div>
            <figcaption class="feature-caption">
              <span>${esc(gal.titulo || '')}.</span>
              <span>${esc(gal.autor || '')} / <a href="${esc(gal.licencia_url || '#')}" target="_blank" rel="noopener noreferrer">${esc(gal.licencia || 'Licencia')}</a> / <a href="${esc(gal.url_pagina || '#')}" target="_blank" rel="noopener noreferrer">Wikimedia Commons <svg class="ico-ext" aria-hidden="true"><use href="#i-external"/></svg></a></span>
              <button class="src-chip" type="button" data-source="${esc(gal.fuente_id || 61)}" aria-label="Abrir fuente ${esc(gal.fuente_id || 61)}">[${esc(gal.fuente_id || 61)}]</button>
            </figcaption>
          </figure>
          <div class="feature-panel">
            <p class="kicker">La única imagen local verificada</p>
            <h3 class="display-md">El puente Cumbil, puerta de la carretera de penetración</h3>
            <p>${esc(gal.descripcion || '')}</p>
            <div class="feature-panel__meta">
              ${sourceChips([gal.fuente_id || 61], 'Fuente de la imagen')}
            </div>
          </div>`;
      } else {
        featureEl.innerHTML = `
          <div class="feature-panel">
            <p class="kicker">Lo que se hereda sin acta</p>
            <h3 class="display-md">Fiestas, cerro y palabra</h3>
            <p>El patrimonio de Llama se sostiene en el calendario, la tradición oral y un cerro con ficha oficial. No hay fotografía libre del pueblo: esta web no finge una.</p>
          </div>
          <div class="feature-panel">
            <p class="kicker">Advertencia de imagen</p>
            <p>La única imagen descargada del distrito es el puente Cumbil. Las fotografías de Chota, Cochabamba y San Juan de Licupís se muestran abajo como contexto regional, nunca como Llama.</p>
          </div>`;
      }
    }

    if (gridEl) {
      gridEl.innerHTML = cards.map((c, i) => `
        <article class="culture-card">
          <div class="culture-card__num">
            <span>${String(i + 1).padStart(2, '0')} / ${String(cards.length).padStart(2, '0')}</span>
            ${badge(c.etiqueta)}
          </div>
          <h3>${esc(c.titulo)}</h3>
          <p>${esc(c.texto)}</p>
          ${sourceChips(c.fuente_ids, 'Fuentes')}
        </article>`).join('');
    }

    if (contextEl) {
      const contextFiles = destacada.slice(1);
      contextEl.innerHTML = contextFiles.map((file) => {
        const gal = galByFile.get(file);
        if (!gal) return '';
        return `
          <article class="context-card">
            <figure>
              <div class="context-card__img">
                <span class="context-card__badge">Contexto regional · no es Llama</span>
                <img src="assets/img/${esc(file)}" width="${Number(gal.ancho) || 1600}" height="${Number(gal.alto) || 900}" alt="${esc(gal.alt || gal.titulo || '')}" loading="lazy" decoding="async">
              </div>
              <figcaption>
                <span class="context-card__title">${esc(gal.titulo || '')}</span>
                <span class="context-card__credit">${esc(gal.lugar || '')} · ${esc(gal.autor || '')} / <a href="${esc(gal.licencia_url || '#')}" target="_blank" rel="noopener noreferrer">${esc(gal.licencia || 'Licencia')}</a> / <a href="${esc(gal.url_pagina || '#')}" target="_blank" rel="noopener noreferrer">Wikimedia Commons <svg class="ico-ext" aria-hidden="true"><use href="#i-external"/></svg></a></span>
                <div class="context-card__src">${sourceChips([gal.fuente_id], 'Fuente')}</div>
              </figcaption>
            </figure>
          </article>`;
      }).join('');
    }
  }

  /* ================= Archivo ================= */
  const archiveState = { q: '', type: 'all', shown: 12 };
  let archiveOk = [];
  let archiveTypes = [];

  function initArchive() {
    archiveOk = FUENTES.filter((f) => f.estado !== 'error');
    const errors = FUENTES.filter((f) => f.estado === 'error');
    const filtersEl = $('#source-filters');
    const searchEl = $('#source-search');
    const gridEl = $('#source-grid');
    const emptyEl = $('#source-empty');
    const moreEl = $('#source-more');
    const countEl = $('#source-count');
    const errorsList = $('#errors-list');

    archiveTypes = TYPE_ORDER.filter((t) => archiveOk.some((f) => f.tipo === t));
    archiveOk.forEach((f) => { if (!archiveTypes.includes(f.tipo)) archiveTypes.push(f.tipo); });

    if (filtersEl) {
      filtersEl.innerHTML = `<button class="chip" type="button" data-type="all" aria-pressed="true">Todas <span class="chip__n">${archiveOk.length}</span></button>` +
        archiveTypes.map((t) => `<button class="chip" type="button" data-type="${esc(t)}" aria-pressed="false">${esc(typeLabel(t))} <span class="chip__n">${archiveOk.filter((f) => f.tipo === t).length}</span></button>`).join('');
      filtersEl.addEventListener('click', (e) => {
        const btn = e.target.closest('.chip');
        if (!btn) return;
        archiveState.type = btn.dataset.type;
        archiveState.shown = 12;
        renderSources();
      });
    }

    if (searchEl) {
      searchEl.addEventListener('input', () => {
        archiveState.q = searchEl.value;
        archiveState.shown = 12;
        renderSources();
      });
    }

    function clearAll(focus) {
      archiveState.q = '';
      archiveState.type = 'all';
      archiveState.shown = 12;
      if (searchEl) searchEl.value = '';
      renderSources();
      if (focus && searchEl) searchEl.focus();
    }
    const clearBtn = $('#source-clear');
    if (clearBtn) clearBtn.addEventListener('click', () => clearAll(false));
    const emptyClear = $('#source-empty-clear');
    if (emptyClear) emptyClear.addEventListener('click', () => clearAll(true));

    if (moreEl) moreEl.addEventListener('click', () => { archiveState.shown += 12; renderSources(); });

    if (errorsList) {
      errorsList.innerHTML = errors.map((f) => `<li><span class="err-id">#${String(f.id).padStart(2, '0')} · ${esc(typeLabel(f.tipo))}${f.fecha ? ' · ' + esc(f.fecha) : ''} · sin acceso</span><a href="${esc(f.url || '#')}" target="_blank" rel="noopener noreferrer">${esc(f.titulo || 'Fuente ' + f.id)}</a>${f.nota ? `<br>${esc(f.nota)}` : ''}</li>`).join('');
    }

    function renderSources() {
      const q = norm(archiveState.q.trim());
      const filtered = archiveOk.filter((f) => {
        if (archiveState.type !== 'all' && f.tipo !== archiveState.type) return false;
        if (!q) return true;
        const haystack = norm([f.titulo, (f.quotes || []).join(' '), f.uso || '', f.tipo || ''].join(' '));
        return haystack.includes(q);
      });
      const total = filtered.length;
      const visible = filtered.slice(0, archiveState.shown);

      if (filtersEl) $$('.chip', filtersEl).forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.type === archiveState.type)));

      if (countEl) {
        const hasFilter = q || archiveState.type !== 'all';
        if (!hasFilter) countEl.textContent = `${archiveOk.length} fuentes con contenido extraído · ${errors.length} intentos sin acceso al final`;
        else countEl.textContent = `${total} ${total === 1 ? 'fuente coincide' : 'fuentes coinciden'} · mostrando ${Math.min(visible.length, total)}`;
      }

      if (!gridEl) return;
      if (!total) {
        gridEl.innerHTML = '';
        if (emptyEl) emptyEl.hidden = false;
        if (moreEl) moreEl.hidden = true;
        return;
      }
      if (emptyEl) emptyEl.hidden = true;
      gridEl.innerHTML = visible.map((f) => {
        const quote = (Array.isArray(f.quotes) ? f.quotes.find(Boolean) : '') || '';
        const excerpt = quote || f.uso || f.nota || '';
        const excerptClass = quote ? 'source-card__quote' : 'source-card__excerpt';
        return `
          <article class="source-card" data-id="${f.id}">
            <div class="source-card__top">
              <span class="source-card__id">#${String(f.id).padStart(2, '0')}</span>
              <span class="source-card__type">${esc(typeLabel(f.tipo))}</span>
              ${badge(f.nivel)}
              <span class="source-card__year">${esc(f.anio || 's. f.')}</span>
            </div>
            <h3 class="source-card__title">${esc(f.titulo || '')}</h3>
            <p class="${excerptClass}">${esc(excerpt)}</p>
            <div class="source-card__actions">
              <button class="source-card__open" type="button" data-open-source="${f.id}" aria-label="Ver ficha de la fuente ${f.id}: ${esc(f.titulo || '')}">Ver ficha</button>
              <a class="source-card__link" href="${esc(f.url || '#')}" target="_blank" rel="noopener noreferrer">Abrir fuente <svg aria-hidden="true"><use href="#i-external"/></svg></a>
            </div>
          </article>`;
      }).join('');

      if (moreEl) {
        const rest = total - visible.length;
        if (rest > 0) {
          moreEl.hidden = false;
          moreEl.textContent = `Mostrar más fuentes (${rest} restantes)`;
        } else {
          moreEl.hidden = true;
        }
      }
    }

    renderSources();
  }

  /* ================= Vacíos + FAQ ================= */
  function initVacios() {
    const grid = $('#vacios-grid');
    const vacios = Array.isArray(D.vacios) ? D.vacios : [];
    if (grid) {
      grid.innerHTML = vacios.map((v, i) => `
        <article class="vacio-card">
          <div class="vacio-card__top">
            <span class="vacio-card__num">Vacío ${String(i + 1).padStart(2, '0')}</span>
            <span class="vacio-card__stamp">Sin documento</span>
          </div>
          <h3>${esc(v.titulo)}</h3>
          <p>${esc(v.texto)}</p>
          <div class="vacio-card__clue"><b>Pista de archivo</b>${esc(v.pista)}</div>
        </article>`).join('');
    }

    const faq = $('#faq-list');
    const faqs = Array.isArray(D.faq) ? D.faq : [];
    if (faq) {
      faq.innerHTML = faqs.map((q, i) => `
        <details${i === 0 ? ' open' : ''}>
          <summary><span>${esc(q.pregunta)}</span><svg aria-hidden="true"><use href="#i-chevron"/></svg></summary>
          <div class="faq__answer"><p>${withRefs(q.respuesta)}</p></div>
        </details>`).join('');
    }
  }

  /* ================= Header, menu, scroll, modal events, reveal ================= */
  let scrollQueued = false;

  function onScroll() {
    const y = window.scrollY || document.documentElement.scrollTop || 0;
    const max = document.documentElement.scrollHeight - window.innerHeight;
    const bar = $('#reading-progress-bar');
    if (bar) bar.style.width = `${Math.max(0, Math.min(100, max > 0 ? (y / max) * 100 : 0))}%`;

    const header = $('#site-header');
    if (header) header.classList.toggle('is-scrolled', y > 40);

    const headerH = parseInt(getComputedStyle(document.documentElement).getPropertyValue('--header-h'), 10) || 72;
    const ids = ['origen', 'palabra', 'historia', 'territorio', 'cifras', 'cultura', 'archivo', 'vacios'];
    let current = '';
    const probe = y + headerH + Math.min(window.innerHeight * 0.28, 220);
    ids.forEach((id) => {
      const el = document.getElementById(id);
      if (el && el.offsetTop <= probe) current = id;
    });
    $$('.main-nav a').forEach((a) => {
      const active = a.getAttribute('data-nav') === current;
      a.classList.toggle('is-active', active);
      if (active) a.setAttribute('aria-current', 'location'); else a.removeAttribute('aria-current');
    });
    $$('.mobile-nav a').forEach((a) => {
      const active = a.getAttribute('href') === `#${current}`;
      a.classList.toggle('is-active', active);
      if (active) a.setAttribute('aria-current', 'location'); else a.removeAttribute('aria-current');
    });

    const hist = document.getElementById('historia');
    const mbar = $('#mobile-tl-bar');
    if (hist && mbar) {
      const r = hist.getBoundingClientRect();
      const inView = r.top < window.innerHeight * 0.55 && r.bottom > 160;
      mbar.classList.toggle('is-visible', inView);
    }

    updateTimelineIndicator();
    if (chartTooltipHide) chartTooltipHide();
  }

  function requestScrollUpdate() {
    if (scrollQueued) return;
    scrollQueued = true;
    requestAnimationFrame(() => { scrollQueued = false; onScroll(); });
  }

  function initChrome() {
    const header = $('#site-header');
    const menuBtn = $('#menu-btn');
    const menu = $('#mobile-menu');

    function closeMenu(returnFocus) {
      if (!menu || menu.hidden) return;
      menu.hidden = true;
      document.body.classList.remove('menu-open');
      if (menuBtn) {
        menuBtn.setAttribute('aria-expanded', 'false');
        const label = $('.menu-btn__text', menuBtn);
        if (label) label.textContent = 'Menú';
        if (returnFocus) menuBtn.focus();
      }
    }
    function openMenu() {
      if (!menu || !menuBtn) return;
      menu.hidden = false;
      document.body.classList.add('menu-open');
      menuBtn.setAttribute('aria-expanded', 'true');
      const label = $('.menu-btn__text', menuBtn);
      if (label) label.textContent = 'Cerrar';
      onScroll();
      const first = $('a', menu);
      if (first) first.focus();
    }
    if (menuBtn && menu) {
      menuBtn.addEventListener('click', () => {
        if (menu.hidden) openMenu(); else closeMenu(true);
      });
      $$('a', menu).forEach((a) => a.addEventListener('click', () => closeMenu(false)));
    }

    window.addEventListener('scroll', requestScrollUpdate, { passive: true });
    window.addEventListener('resize', () => {
      requestScrollUpdate();
      if (window.innerWidth > 980 && menu && !menu.hidden) closeMenu(false);
    });

    // Share buttons
    ['share-btn', 'share-btn-closing'].forEach((id) => {
      const b = document.getElementById(id);
      if (b) b.addEventListener('click', sharePage);
    });

    // Back to top
    const back = $('#back-to-top');
    if (back) back.addEventListener('click', () => {
      window.scrollTo({ top: 0, behavior: reducedMotion ? 'auto' : 'smooth' });
      const brand = $('.brand');
      if (brand) brand.focus({ preventScroll: true });
    });

    // Global source modal triggers
    document.addEventListener('click', (e) => {
      const srcTrigger = e.target.closest('[data-source]');
      if (srcTrigger) {
        e.preventDefault();
        openSourceModal(srcTrigger.getAttribute('data-source'), srcTrigger);
        return;
      }
      const openTrigger = e.target.closest('[data-open-source]');
      if (openTrigger) {
        e.preventDefault();
        openSourceModal(openTrigger.getAttribute('data-open-source'), openTrigger);
      }
    });

    const modalWrap = $('#source-modal');
    const modal = modalWrap ? $('.modal', modalWrap) : null;
    const modalClose = $('#modal-close');
    if (modalWrap) {
      modalWrap.addEventListener('click', (e) => {
        if (e.target === modalWrap) closeSourceModal();
      });
    }
    if (modalClose) modalClose.addEventListener('click', closeSourceModal);
    const modalCopy = $('#modal-copy');
    if (modalCopy) modalCopy.addEventListener('click', async () => {
      const id = Number(modal && modal.dataset ? modal.dataset.sourceId : 0);
      const f = srcMap.get(id);
      if (!f) return;
      const ok = await copyText(citationText(f));
      showToast(ok ? 'Cita copiada al portapapeles' : 'No se pudo copiar; selecciona la cita manualmente');
    });

    document.addEventListener('keydown', (e) => {
      if (modalWrap && !modalWrap.hidden) {
        if (e.key === 'Escape') { e.preventDefault(); closeSourceModal(); return; }
        if (modal) trapFocus(e, modal);
        return;
      }
      if (menu && !menu.hidden) {
        if (e.key === 'Escape') { e.preventDefault(); closeMenu(true); return; }
        if (e.key === 'Tab') {
          const headerFocusables = header ? Array.from(header.querySelectorAll('a[href],button:not([disabled])')).filter((el) => el.getClientRects().length > 0) : [];
          const menuFocusables = Array.from(menu.querySelectorAll('a[href],button:not([disabled])')).filter((el) => el.getClientRects().length > 0);
          const all = headerFocusables.concat(menuFocusables);
          if (!all.length) return;
          const first = all[0], last = all[all.length - 1];
          if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
          else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
        }
      }
    });

    // Reveal on scroll
    const reveals = $$('.reveal');
    if (reducedMotion || typeof IntersectionObserver === 'undefined') {
      reveals.forEach((el) => el.classList.add('is-visible'));
    } else {
      const io = new IntersectionObserver((entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add('is-visible');
            io.unobserve(entry.target);
          }
        });
      }, { threshold: 0.1, rootMargin: '0px 0px -6% 0px' });
      reveals.forEach((el) => io.observe(el));
    }
  }

  /* ================= Init ================= */
  function init() {
    initHero();
    initToponymy();
    initTimeline();
    initFoundation();
    initTerritory();
    initCifras();
    initCultura();
    initArchive();
    initVacios();
    initChrome();
    onScroll();
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
