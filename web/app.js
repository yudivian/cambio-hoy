(function () {
  'use strict';

  const CURS = ['USD', 'EUR'];
  const CUR_NAMES = { USD: 'Dólar estadounidense', EUR: 'Euro' };
  const CUR_BADGE = { USD: '$', EUR: '€' };
  const MONTHS = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
  const DAYS_MS = 86400000;

  const state = {
    data: null,
    analysis: null,
    tab: 'hoy',
    syncing: false,
    loadError: null,
    initialAutoSync: false,
    chartCur: 'USD',
    chartMode: 'levels',
    chartPeriod: 90,
    conv: { raw: '100', from: 'USD', to: 'CUP' },
    primaryPromptDone: false,
  };
  let syncTimer = null;
  let toastTimer = null;

  // ── utilidades ────────────────────────────────────────────────────────────
  function $(id) { return document.getElementById(id); }

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  // Formato de números en español: punto para miles y coma para decimales (970,00 · 1.010,00).
  function fmt(v, dec) {
    if (v == null || !isFinite(v)) return '—';
    const d = dec == null ? 2 : Math.max(0, Math.min(6, dec));
    const neg = v < -1e-12;
    const fixed = Math.abs(v).toFixed(d);
    const parts = fixed.split('.');
    const intPart = parts[0].replace(/\B(?=(\d{3})+(?!\d))/g, '.');
    const out = intPart + (d > 0 ? ',' + parts[1] : '');
    return (neg ? '−' : '') + out;
  }
  function signed(v, dec) {
    if (v == null || !isFinite(v)) return '—';
    const d = dec == null ? 2 : dec;
    if (Math.abs(v) < 0.005) return fmt(0, d);
    return (v > 0 ? '+' : '−') + fmt(Math.abs(v), d);
  }
  function avg(arr) {
    if (!arr.length) return null;
    return arr.reduce(function (a, b) { return a + b; }, 0) / arr.length;
  }

  // ── fuentes y referencia principal elegida ────────────────────────────────
  const SOURCES = {
    et: { name: 'El Toque', label: 'El Toque · TRMI', shortName: 'El Toque', color: '#2DD4BF' },
    bcc: { name: 'BCC Seg. III', label: 'BCC · Segmento III', shortName: 'BCC Seg. III', color: '#F59E0B' },
  };
  function primaryKey() {
    const p = state.data && state.data.prefs && state.data.prefs.primary;
    return p === 'bcc' ? 'bcc' : 'et';
  }
  function secondaryKey() { return primaryKey() === 'et' ? 'bcc' : 'et'; }
  function srcVal(a, key) { return key === 'et' ? (a.latestEt ? a.latestEt.v : null) : (a.latestBcc ? a.latestBcc.es : null); }
  function srcDate(a, key) { return key === 'et' ? (a.latestEt ? a.latestEt.d : null) : (a.latestBcc ? a.latestBcc.d : null); }
  function srcChange(a, key) { return key === 'et' ? a.etChange : a.bccChange; }
  function srcChangePct(a, key) { return key === 'et' ? a.etChangePct : a.bccChangePct; }
  function srcStreak(a, key) { return key === 'et' ? a.streakEt : a.streakBcc; }
  function primarySelectorHtml(id) {
    const p = primaryKey();
    return '<div class="card primary-card">' +
      '<div class="primary-head"><span class="field-label">Referencia principal</span><span class="primary-hint">Elige qué tasa va primero</span></div>' +
      '<div class="seg" id="' + id + '" role="group" aria-label="Referencia principal">' +
        '<button type="button" data-set-primary="et" class="' + (p === 'et' ? 'active' : '') + '" aria-pressed="' + (p === 'et') + '">El Toque · TRMI</button>' +
        '<button type="button" data-set-primary="bcc" class="' + (p === 'bcc' ? 'active' : '') + '" aria-pressed="' + (p === 'bcc') + '">BCC · Seg. III</button>' +
      '</div>' +
    '</div>';
  }
  /** Traduce errores técnicos a una frase corta para la pantalla de Fuentes. */
  function friendlyError(err) {
    if (!err) return '';
    const t = String(err).toLowerCase();
    if (t.indexOf('403') >= 0 || t.indexOf('cloudflare') >= 0 || t.indexOf('captcha') >= 0) return 'No disponible (bloqueado)';
    if (t.indexOf('timeout') >= 0 || t.indexOf('timed out') >= 0 || t.indexOf('tiempo') >= 0) return 'Sin conexión (tiempo agotado)';
    if (t.indexOf('connect') >= 0 || t.indexOf('reset') >= 0 || t.indexOf('unreachable') >= 0 || t.indexOf('unknownhost') >= 0 || t.indexOf('unable to resolve') >= 0 || t.indexOf('certificate') >= 0 || t.indexOf('ssl') >= 0) return 'Sin conexión';
    if (t.indexOf('http ') >= 0) return 'No disponible';
    return 'No disponible';
  }

  function parseISO(iso) {
    const p = String(iso).split('-').map(Number);
    return new Date(p[0], p[1] - 1, p[2]);
  }
  function shortDate(iso, withYear) {
    if (!iso || iso.length < 10) return '—';
    const y = Number(iso.slice(0, 4)), m = Number(iso.slice(5, 7)), d = Number(iso.slice(8, 10));
    let s = d + ' ' + MONTHS[Math.max(0, Math.min(11, m - 1))];
    if (withYear) s += ' ' + y;
    return s;
  }
  // Hora local del teléfono para mostrar «actualizado»; las fechas de los datos siguen siendo las de la fuente (La Habana).
  function localTime(ms) {
    const d = new Date(ms);
    const pad = function (n) { return String(n).padStart(2, '0'); };
    return {
      date: d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()),
      time: pad(d.getHours()) + ':' + pad(d.getMinutes())
    };
  }
  function fmtSync(ms) {
    if (!ms) return '—';
    const h = localTime(ms);
    return shortDate(h.date, true) + ' · ' + h.time;
  }

  // ── análisis local (todo se calcula con los datos ya descargados) ───────────
  function changeSince(rows, key, days) {
    if (!rows || !rows.length) return null;
    const last = rows[rows.length - 1];
    const target = parseISO(last.d).getTime() - days * DAYS_MS;
    let pick = null;
    for (let i = rows.length - 2; i >= 0; i--) {
      if (parseISO(rows[i].d).getTime() <= target) { pick = rows[i]; break; }
    }
    if (!pick || !pick[key]) return null;
    const abs = last[key] - pick[key];
    return { abs: abs, pct: (abs / pick[key]) * 100, from: pick.d, days: days };
  }

  function streakCount(rows, key, eps) {
    if (!rows || !rows.length) return 0;
    const v = rows[rows.length - 1][key];
    let n = 0;
    for (let i = rows.length - 1; i >= 0 && Math.abs(rows[i][key] - v) < eps; i--) n++;
    return n;
  }

  function computeAnalysis(data) {
    const out = {};
    for (const cur of CURS) {
      const et = ((data.eltoque && data.eltoque[cur]) || []).slice().sort(function (a, b) { return a.d < b.d ? -1 : a.d > b.d ? 1 : 0; });
      const bccAll = ((data.bcc && data.bcc[cur]) || []).slice().sort(function (a, b) { return a.d < b.d ? -1 : a.d > b.d ? 1 : 0; });
      const bcc = bccAll.filter(function (r) { return r && r.es != null; });
      const etMap = new Map();
      et.forEach(function (r) { etMap.set(r.d, r); });
      const bccMap = new Map();
      bcc.forEach(function (r) { bccMap.set(r.d, r); });

      const common = [];
      et.forEach(function (r) {
        const b = bccMap.get(r.d);
        if (b) {
          const gap = r.v - b.es;
          common.push({ d: r.d, et: r.v, bcc: b.es, gap: gap, gapPct: (gap / b.es) * 100 });
        }
      });

      const latestEt = et.length ? et[et.length - 1] : null;
      const prevEt = et.length > 1 ? et[et.length - 2] : null;
      const latestBcc = bcc.length ? bcc[bcc.length - 1] : null;
      const prevBcc = bcc.length > 1 ? bcc[bcc.length - 2] : null;
      const etChange = latestEt && prevEt ? latestEt.v - prevEt.v : null;
      const etChangePct = latestEt && prevEt && prevEt.v ? ((latestEt.v - prevEt.v) / prevEt.v) * 100 : null;
      const bccChange = latestBcc && prevBcc ? latestBcc.es - prevBcc.es : null;
      const bccChangePct = latestBcc && prevBcc && prevBcc.es ? ((latestBcc.es - prevBcc.es) / prevBcc.es) * 100 : null;

      const lc = common.length ? common[common.length - 1] : null;
      const last30 = common.slice(-30);
      const etLast30 = et.slice(-30);
      const etVals30 = etLast30.map(function (r) { return r.v; });
      const bccVals30 = bcc.slice(-30).map(function (r) { return r.es; });
      const avgGap30 = last30.length ? avg(last30.map(function (x) { return x.gap; })) : null;
      const minGap30 = last30.length ? Math.min.apply(null, last30.map(function (x) { return x.gap; })) : null;
      const maxGap30 = last30.length ? Math.max.apply(null, last30.map(function (x) { return x.gap; })) : null;
      const avgGapPct30 = last30.length ? avg(last30.map(function (x) { return x.gapPct; })) : null;

      let bccLastChangeDate = null;
      if (latestBcc) {
        for (let i = bcc.length - 1; i >= 0; i--) {
          if (i === 0 || Math.abs(bcc[i - 1].es - latestBcc.es) > 1e-6) { bccLastChangeDate = bcc[i].d; break; }
        }
      }

      out[cur] = {
        et: et, bcc: bcc, bccAll: bccAll, etMap: etMap, bccMap: bccMap, common: common,
        latestEt: latestEt, prevEt: prevEt, latestBcc: latestBcc, prevBcc: prevBcc,
        etChange: etChange, etChangePct: etChangePct, bccChange: bccChange, bccChangePct: bccChangePct,
        lc: lc,
        avgGap30: avgGap30, minGap30: minGap30, maxGap30: maxGap30, avgGapPct30: avgGapPct30,
        minEt30: etVals30.length ? Math.min.apply(null, etVals30) : null,
        maxEt30: etVals30.length ? Math.max.apply(null, etVals30) : null,
        avgEt30: avg(etVals30),
        minBcc30: bccVals30.length ? Math.min.apply(null, bccVals30) : null,
        maxBcc30: bccVals30.length ? Math.max.apply(null, bccVals30) : null,
        avgBcc30: avg(bccVals30),
        et7: changeSince(et, 'v', 7), et30: changeSince(et, 'v', 30),
        bcc7: changeSince(bcc, 'es', 7), bcc30: changeSince(bcc, 'es', 30),
        streakEt: streakCount(et, 'v', 1e-9),
        streakBcc: streakCount(bcc, 'es', 1e-6),
        bccLastChangeDate: bccLastChangeDate,
      };
    }
    return out;
  }

  function hasAnyData() {
    if (!state.data) return false;
    for (const cur of CURS) {
      const a = state.analysis && state.analysis[cur];
      if (a && (a.et.length || a.bcc.length)) return true;
    }
    return false;
  }

  function latestDataDate() {
    if (!state.analysis) return null;
    let max = null;
    for (const cur of CURS) {
      const a = state.analysis[cur];
      [a.latestEt && a.latestEt.d, a.latestBcc && a.latestBcc.d].forEach(function (d) {
        if (d && (!max || d > max)) max = d;
      });
    }
    return max;
  }

  // ── carga y sincronización ────────────────────────────────────────────────
  function loadData() {
    return fetch('/api/data', { cache: 'no-store' })
      .then(function (res) { return res.json(); })
      .then(function (data) {
        if (data && data.fatal) throw new Error(data.fatal);
        if (data && data.prefs && !(window.CambioNative && typeof window.CambioNative.setPrimary === 'function')) {
          try {
            const localP = localStorage.getItem('cambiohoy_primary');
            if (localP === 'et' || localP === 'bcc') { data.prefs.primary = localP; data.prefs.primaryChosen = true; }
          } catch (e) {}
        }
        state.data = data;
        state.analysis = computeAnalysis(data);
        state.loadError = null;
        renderAll();
        maybeAutoSync();
      })
      .catch(function (err) {
        state.loadError = String((err && err.message) || err);
        renderAll();
      });
  }

  function maybeAutoSync() {
    if (!state.data) return;
    const sync = state.data.sync || {};
    if (!hasAnyData() && sync.status === 'never' && !state.initialAutoSync) {
      state.initialAutoSync = true;
      syncNow();
    }
  }

  function shorten(s, n) {
    s = String(s || '');
    return s.length > n ? s.slice(0, n - 1) + '…' : s;
  }

  function syncNow() {
    if (state.syncing) return;
    state.syncing = true;
    if (!hasAnyData()) renderAll(); else renderStatus();
    if (window.CambioNative && typeof window.CambioNative.syncNow === 'function') {
      try {
        window.CambioNative.syncNow();
      } catch (e) {
        finishSync({ ok: false, status: 'error', error: String(e) });
        return;
      }
      clearTimeout(syncTimer);
      syncTimer = setTimeout(function () {
        if (state.syncing) finishSync({ ok: false, status: 'partial', error: 'La actualización tardó demasiado; vuelve a intentarlo.' });
      }, 150000);
    } else {
      // Navegador / pruebas sin puente nativo
      setTimeout(function () {
        state.syncing = false;
        loadData().then(function () { toast('Datos recargados'); });
      }, 450);
    }
  }

  window.__onSyncDone = function (res) {
    finishSync(res || {});
  };
  window.__onResume = function () {
    if (!state.syncing) loadData();
  };

  function finishSync(res) {
    clearTimeout(syncTimer);
    state.syncing = false;
    let msg;
    if (res.ok) msg = 'Tasas actualizadas';
    else if (res.status === 'partial') msg = 'Actualización parcial';
    else msg = 'Sin conexión';
    toast(msg);
    loadData();
  }

  // ── estado global / banner ────────────────────────────────────────────────
  function statusLabel(status) {
    if (status === 'ok') return 'Correcta';
    if (status === 'partial') return 'Parcial';
    if (status === 'error') return 'Error';
    return 'Sin sincronizar';
  }

  function renderStatus() {
    const dot = $('statusDot'), txt = $('statusText'), btn = $('btnRefresh'), banner = $('banner');
    if (!dot || !txt || !btn || !banner) return;
    btn.classList.toggle('spinning', state.syncing);
    btn.disabled = state.syncing;

    if (state.syncing) {
      dot.className = 'dot busy';
      txt.textContent = 'Actualizando tasas…';
    } else if (!state.data) {
      dot.className = 'dot';
      txt.textContent = state.loadError ? 'Sin conexión con la app' : 'Cargando…';
    } else {
      const s = state.data.sync || {};
      const today = state.data.todayHavana;
      const ldd = latestDataDate();
      const h = s.lastAttempt ? localTime(s.lastAttempt) : null;
      const deviceToday = localTime(Date.now()).date;
      const hTime = h ? (h.date === deviceToday ? h.time : shortDate(h.date) + ' ' + h.time) : '';
      if (s.status === 'never') {
        dot.className = 'dot';
        txt.textContent = 'Sin datos todavía';
      } else if (s.status === 'ok') {
        const todayOk = s.etLastDate === today && s.bccLastDate === today;
        if (todayOk) {
          dot.className = 'dot ok';
          txt.textContent = 'Al día · ' + shortDate(today) + (hTime ? ', ' + hTime : '');
        } else {
          dot.className = 'dot warn';
          txt.textContent = 'Datos al ' + shortDate(ldd || today) + (hTime ? ' · act. ' + hTime : '');
        }
      } else if (s.status === 'partial') {
        dot.className = 'dot warn';
        txt.textContent = 'Actualización parcial' + (hTime ? ' · ' + hTime : '');
      } else {
        dot.className = 'dot err';
        txt.textContent = 'Sin actualizar' + (hTime ? ' · ' + hTime : '');
      }
    }

    let b = null;
    if (state.syncing && state.data && hasAnyData()) {
      b = { type: 'info', text: 'Actualizando tasas…' };
    } else if (state.data) {
      const s = state.data.sync || {};
      const today = state.data.todayHavana;
      if (s.status === 'partial' || s.status === 'error') {
        b = { type: s.status === 'error' ? 'err' : 'warn', text: 'No se pudo actualizar. Mostrando los últimos datos guardados.', retry: true };
      } else if (s.status === 'ok' && (s.etLastDate !== today || s.bccLastDate !== today)) {
        let text;
        if (s.etLastDate !== today && s.bccLastDate !== today) text = 'Aún no hay datos de hoy. Mostrando los últimos disponibles.';
        else if (s.etLastDate !== today) text = 'El Toque aún no ha publicado hoy. Mostrando el último dato disponible.';
        else text = 'El BCC aún no ha publicado hoy. Mostrando el último dato disponible.';
        b = { type: 'warn', text: text };
      }
    } else if (state.loadError) {
      b = { type: 'err', text: 'No se pudieron cargar los datos.', retry: true };
    }
    if (!b) {
      banner.className = 'banner hidden';
      banner.innerHTML = '';
    } else {
      banner.className = 'banner ' + b.type;
      banner.innerHTML = '<div class="banner-main">' + esc(b.text) + '</div>' +
        (b.retry ? '<button class="banner-btn" type="button" data-banner-retry>Reintentar</button>' : '');
    }
  }

  function emptyHtml() {
    if (state.syncing) {
      return '<div class="card"><div class="loading-box"><div class="spinner"></div>' +
        '<div><b>Actualizando tasas…</b><br>Descargando El Toque y el BCC. La primera vez tarda unos segundos.</div></div></div>';
    }
    const sm = state.data && state.data.sync ? state.data.sync : null;
    const hasErr = !!(state.loadError || (sm && (sm.error || sm.status === 'error' || sm.status === 'partial')));
    const msg = hasErr ? 'No se pudo conectar con las fuentes. Comprueba tu conexión e inténtalo de nuevo.' : 'Pulsa Actualizar para descargar las tasas del día.';
    return '<div class="card"><div class="loading-box"><div style="font-size:15px;font-weight:700;color:var(--text)">Aún no hay datos</div>' +
      '<div>' + esc(msg) + '</div>' +
      '<button class="btn" id="btnEmptyRetry" type="button" style="max-width:220px">Actualizar ahora</button></div></div>';
  }

  // ── HOY ───────────────────────────────────────────────────────────────────
  function deltaInfo(diff, pct) {
    if (diff == null) return { cls: 'flat', text: '—', sub: 'sin comparación' };
    if (Math.abs(diff) < 0.005) return { cls: 'flat', text: '— ' + fmt(0), sub: 'sin cambios' };
    if (diff > 0) return { cls: 'up', text: '▲ ' + fmt(diff), sub: '+' + fmt(Math.abs(pct), 2) + ' %' };
    return { cls: 'down', text: '▼ ' + fmt(-diff), sub: '−' + fmt(Math.abs(pct), 2) + ' %' };
  }

  function sourceSentence(a, key) {
    if (key === 'et') {
      if (!a.latestEt) return 'El Toque aún no tiene datos.';
      let t = 'El Toque en <b>' + fmt(a.latestEt.v) + '</b> CUP';
      if (a.etChange != null) {
        if (Math.abs(a.etChange) < 0.005) {
          t += ' (sin cambios' + (a.streakEt > 1 ? ', ' + a.streakEt + ' días seguidos' : '') + ')';
        } else {
          t += ' (' + (a.etChange > 0 ? 'sube ' : 'baja ') + fmt(Math.abs(a.etChange)) + ' CUP, ' +
            (a.etChange > 0 ? '+' : '−') + fmt(Math.abs(a.etChangePct), 1) + ' %)';
        }
      }
      return t + '.';
    }
    if (!a.latestBcc) return 'El BCC aún no tiene datos.';
    let t = 'BCC Seg. III en <b>' + fmt(a.latestBcc.es) + '</b> CUP';
    if (a.bccChange != null) {
      if (Math.abs(a.bccChange) < 0.005) {
        t += ' (sin cambios' + (a.streakBcc > 1 && a.bccLastChangeDate ? ' desde el ' + shortDate(a.bccLastChangeDate) : '') + ')';
      } else {
        t += ' (' + (a.bccChange > 0 ? 'sube ' : 'baja ') + fmt(Math.abs(a.bccChange)) + ' CUP)';
      }
    }
    return t + '.';
  }

  function buildReading(cur) {
    const a = state.analysis[cur];
    if (!a || (!a.latestEt && !a.latestBcc)) return 'Aún no hay datos para esta moneda.';
    const p = primaryKey(), s = secondaryKey();
    const parts = [sourceSentence(a, p), sourceSentence(a, s)];
    if (a.lc) {
      let t = 'Brecha de <b>' + fmt(a.lc.gap) + ' CUP</b> (' + fmt(a.lc.gapPct, 1) + ' % sobre el BCC)';
      if (a.avgGap30 != null) {
        const d = a.lc.gap - a.avgGap30;
        if (Math.abs(d) < 0.75) t += ', en línea con el promedio de 30 días';
        else t += ', ' + fmt(Math.abs(d)) + ' CUP ' + (d > 0 ? 'por encima' : 'por debajo') + ' del promedio de 30 días (' + fmt(a.avgGap30) + ')';
      }
      parts.push(t + '.');
    } else {
      parts.push('Todavía no hay una fecha común reciente para calcular la brecha.');
    }
    return parts.join(' ');
  }

  function changeSub(change, dateIso, withDate) {
    const d = dateIso ? shortDate(dateIso) : '';
    if (change == null) return { text: d ? 'Dato del ' + d : 'Sin comparación', cls: '' };
    if (Math.abs(change) < 0.005) return { text: 'sin cambios' + (withDate && d ? ' · ' + d : ''), cls: '' };
    const txt = (change > 0 ? '▲ +' : '▼ −') + fmt(Math.abs(change)) + ' CUP';
    return { text: withDate && d ? txt + ' · ' + d : txt, cls: change > 0 ? 'pos' : 'neg' };
  }

  function currencyCard(cur) {
    const a = state.analysis[cur];
    if (!a || (!a.latestEt && !a.latestBcc)) return '';
    const p = primaryKey(), s = secondaryKey();
    const pVal = srcVal(a, p), sVal = srcVal(a, s);
    const pDate = srcDate(a, p), sDate = srcDate(a, s);
    const pChange = srcChange(a, p), pPct = srcChangePct(a, p);
    const sChange = srcChange(a, s), sPct = srcChangePct(a, s);
    const d = deltaInfo(pChange, pPct);
    const gapVal = a.lc ? fmt(a.lc.gap) + ' <small>CUP</small>' : '—';
    const gapPct = a.lc ? '(' + fmt(a.lc.gapPct, 1) + ' %)' : '';
    let gapSub = '';
    if (a.lc && a.avgGap30 != null) gapSub = 'prom. 30d: ' + fmt(a.avgGap30) + ' CUP';
    else if (a.lc) gapSub = 'Fecha común: ' + shortDate(a.lc.d);
    const nNote = p === 'et' && a.latestEt && a.latestEt.n != null
      ? 'Mediana de ' + a.latestEt.n + ' anuncios'
      : 'Referencia principal: ' + SOURCES[p].name;
    const sSub = changeSub(sChange, sDate, true);

    return '<article class="card cc">' +
      '<div class="cc-head">' +
        '<div class="cc-badge ' + cur.toLowerCase() + '">' + CUR_BADGE[cur] + '</div>' +
        '<div><div class="cc-name">' + CUR_NAMES[cur] + '</div><div class="cc-code">' + cur + ' / CUP</div></div>' +
        '<div class="cc-date">' + (pDate ? shortDate(pDate) : '—') + '</div>' +
      '</div>' +
      '<div class="cc-main">' +
        '<div>' +
          '<div class="cc-value">' + (pVal != null ? fmt(pVal) : '—') + '<small>CUP</small></div>' +
          '<div class="cc-source"><i style="background:' + SOURCES[p].color + '"></i>' + SOURCES[p].label + '</div>' +
        '</div>' +
        '<div class="cc-delta">' +
          '<span class="delta ' + d.cls + '">' + d.text + '</span>' +
          '<div class="delta-sub">' + d.sub + '</div>' +
        '</div>' +
      '</div>' +
      '<div class="divider"></div>' +
      '<div class="cc-stats">' +
        '<div class="stat-box">' +
          '<div class="stat-label"><i style="background:' + SOURCES[s].color + '"></i>' + SOURCES[s].shortName + '</div>' +
          '<div class="stat-value">' + (sVal != null ? fmt(sVal) : '—') + ' <small>CUP</small></div>' +
          '<div class="stat-sub ' + sSub.cls + '">' + sSub.text + '</div>' +
        '</div>' +
        '<div class="stat-box">' +
          '<div class="stat-label">Brecha</div>' +
          '<div class="stat-value">' + gapVal + ' <small>' + gapPct + '</small></div>' +
          '<div class="stat-sub">' + gapSub + '</div>' +
        '</div>' +
      '</div>' +
      '<details class="reading"><summary><span class="tag">Lectura de hoy</span>' + '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 9l6 6 6-6"/></svg>' + '</summary><div class="reading-body">' + buildReading(cur) + '</div></details>' +
      '<div class="cc-meta"><span>' + esc(nNote) + '</span><span>' + (a.lc ? 'Brecha al ' + shortDate(a.lc.d) : 'Sin fecha común') + '</span></div>' +
    '</article>';
  }

  function renderHoy() {
    const el = $('tab-hoy');
    if (!state.data || !hasAnyData()) {
      el.innerHTML = emptyHtml();
      return;
    }
    let html = primarySelectorHtml('hoyPrimarySeg');
    for (const cur of CURS) html += currencyCard(cur);
    html += '<button class="btn secondary" id="btnShareBig" type="button">' +
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
      '<circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/>' +
      '<path d="M8.6 13.5l6.8 4M15.4 6.5l-6.8 4"/></svg>Compartir resumen del día</button>' +
      '<p class="footnote">Datos: elTOQUE (CC BY 4.0) y Banco Central de Cuba. La referencia principal la eliges tú; la otra fuente queda como secundaria y ambas se usan para calcular la brecha. No se imputan días sin publicación.</p>';
    el.innerHTML = html;
  }

  // ── GRÁFICO ───────────────────────────────────────────────────────────────
  function niceScale(min, max, count) {
    const span = (max - min) || 1;
    const step0 = span / count;
    const mag = Math.pow(10, Math.floor(Math.log10(step0)));
    const norm = step0 / mag;
    const step = mag * (norm <= 1 ? 1 : norm <= 2 ? 2 : norm <= 2.5 ? 2.5 : norm <= 5 ? 5 : 10);
    const lo = Math.floor(min / step) * step;
    const hi = Math.ceil(max / step) * step;
    const ticks = [];
    for (let v = lo; v <= hi + step * 1e-6; v += step) ticks.push(Math.round(v * 1e9) / 1e9);
    return { lo: lo, hi: hi, step: step, ticks: ticks };
  }

  function segButtons(items, active, dataAttr) {
    return items.map(function (it) {
      return '<button type="button" data-' + dataAttr + '="' + it.v + '" class="' + (it.v === active ? 'active' : '') + '" aria-pressed="' + (it.v === active) + '">' + it.label + '</button>';
    }).join('');
  }

  function renderGrafico() {
    const el = $('tab-grafico');
    if (!state.data || !hasAnyData()) {
      el.innerHTML = emptyHtml();
      return;
    }
    const cur = state.chartCur, a = state.analysis[cur];
    const periods = [{ v: 30, label: '1M' }, { v: 90, label: '3M' }, { v: 180, label: '6M' }, { v: 365, label: '1A' }];
    const pk = primaryKey();
    const srcName = SOURCES[pk].name;
    const p7 = pk === 'et' ? a.et7 : a.bcc7;
    const p30 = pk === 'et' ? a.et30 : a.bcc30;
    const pMin = pk === 'et' ? a.minEt30 : a.minBcc30;
    const pMax = pk === 'et' ? a.maxEt30 : a.maxBcc30;
    const pCount = pk === 'et' ? a.et.length : a.bcc.length;
    function varTile(label, ch) {
      if (!ch) return '<div class="stat-tile"><div class="k">' + label + '</div><div class="v">—</div><div class="s">Sin comparación</div></div>';
      const cls = ch.abs > 0.005 ? 'pos' : ch.abs < -0.005 ? 'neg' : '';
      return '<div class="stat-tile"><div class="k">' + label + '</div>' +
        '<div class="v ' + cls + '">' + signed(ch.abs) + ' <small style="font-size:11px;color:var(--muted);font-weight:550">CUP</small></div>' +
        '<div class="s">' + (ch.pct > 0 ? '+' : ch.pct < 0 ? '−' : '') + fmt(Math.abs(ch.pct), 1) + ' % desde ' + shortDate(ch.from) + '</div></div>';
    }
    const et7 = varTile('Var. 7 días · ' + srcName, p7);
    const et30 = varTile('Var. 30 días · ' + srcName, p30);
    const range = pMin != null
      ? '<div class="stat-tile"><div class="k">Rango 30 días · ' + srcName + '</div><div class="v">' + fmt(pMin) + ' – ' + fmt(pMax) + '</div><div class="s">CUP · ' + Math.min(30, pCount) + ' últimos datos</div></div>'
      : '<div class="stat-tile"><div class="k">Rango 30 días · ' + srcName + '</div><div class="v">—</div><div class="s">Sin datos</div></div>';
    let gapTile;
    if (a.lc) {
      gapTile = '<div class="stat-tile"><div class="k">Brecha actual · ' + shortDate(a.lc.d) + '</div>' +
        '<div class="v">' + fmt(a.lc.gap) + ' <small style="font-size:11px;color:var(--muted);font-weight:550">CUP · ' + fmt(a.lc.gapPct, 1) + ' %</small></div>' +
        '<div class="s">' + (a.avgGap30 != null ? 'Media 30d: ' + fmt(a.avgGap30) + ' CUP · mín ' + fmt(a.minGap30) + ' · máx ' + fmt(a.maxGap30) : 'Sin media de 30 días') + '</div></div>';
    } else {
      gapTile = '<div class="stat-tile"><div class="k">Brecha actual</div><div class="v">—</div><div class="s">Sin fecha común</div></div>';
    }

    el.innerHTML =
      '<div class="card">' +
        '<div class="seg" id="chartCurSeg" role="group" aria-label="Moneda">' +
          segButtons([{ v: 'USD', label: 'USD' }, { v: 'EUR', label: 'EUR' }], cur, 'cur') +
        '</div>' +
        '<div class="seg" id="chartModeSeg" style="margin-top:8px" role="group" aria-label="Modo">' +
          segButtons([{ v: 'levels', label: 'Niveles' }, { v: 'gap', label: 'Brecha' }, { v: 'gapPct', label: 'Brecha %' }], state.chartMode, 'mode') +
        '</div>' +
      '</div>' +
      '<div class="card">' +
        '<div class="chart-top"><div><div class="chart-title" id="chartTitle">' + cur + '/CUP</div><div class="chart-sub" id="chartSub"></div></div></div>' +
        '<div class="chart-wrap"><div id="chartSvg"></div><div class="chart-tip" id="chartTip"></div></div>' +
        '<div class="legend" id="chartLegend"></div>' +
        '<div class="chips" id="chartPeriods" role="group" aria-label="Periodo">' +
          periods.map(function (p) { return '<button type="button" class="chip ' + (p.v === state.chartPeriod ? 'active' : '') + '" data-period="' + p.v + '">' + p.label + '</button>'; }).join('') +
        '</div>' +
      '</div>' +
      '<div class="stats-grid">' + et7 + et30 + range + gapTile + '</div>' +
      '<p class="footnote">Cada punto es un día publicado. Si una fuente no publicó un día, no se rellena ni se imputa. Desliza sobre el gráfico para ver valores.</p>';

    const curSeg = $('chartCurSeg');
    if (curSeg) curSeg.addEventListener('click', function (e) {
      const b = e.target.closest('button[data-cur]'); if (!b) return;
      state.chartCur = b.dataset.cur; renderGrafico();
    });
    const modeSeg = $('chartModeSeg');
    if (modeSeg) modeSeg.addEventListener('click', function (e) {
      const b = e.target.closest('button[data-mode]'); if (!b) return;
      state.chartMode = b.dataset.mode; renderGrafico();
    });
    const perWrap = $('chartPeriods');
    if (perWrap) perWrap.addEventListener('click', function (e) {
      const b = e.target.closest('button[data-period]'); if (!b) return;
      state.chartPeriod = Number(b.dataset.period); renderGrafico();
    });
    drawChart();
  }

  function drawChart() {
    const host = $('chartSvg');
    const a = state.analysis && state.analysis[state.chartCur];
    if (!host || !a) return;
    const cur = state.chartCur, mode = state.chartMode, period = state.chartPeriod;
    const modeLabels = { levels: 'Niveles', gap: 'Brecha (CUP)', gapPct: 'Brecha (%)' };
    const titleEl = $('chartTitle'), subEl = $('chartSub'), legendEl = $('chartLegend');
    if (titleEl) titleEl.textContent = cur + '/CUP · ' + modeLabels[mode];

    const etEnd = a.et.length ? a.et[a.et.length - 1].d : null;
    const bccEnd = a.bcc.length ? a.bcc[a.bcc.length - 1].d : null;
    const endIso = mode === 'levels'
      ? (etEnd && bccEnd ? (etEnd > bccEnd ? etEnd : bccEnd) : (etEnd || bccEnd))
      : (a.lc ? a.lc.d : null);
    if (!endIso) {
      host.innerHTML = '<div class="loading-box">Sin datos para graficar.</div>';
      if (subEl) subEl.textContent = '';
      if (legendEl) legendEl.innerHTML = '';
      return;
    }

    const end = parseISO(endIso).getTime();
    const start = end - period * DAYS_MS;
    function inWin(d) { const t = parseISO(d).getTime(); return t >= start && t <= end; }
    const etWin = a.et.filter(function (r) { return inWin(r.d); });
    const bccWin = a.bcc.filter(function (r) { return inWin(r.d); });
    const commonWin = a.common.filter(function (r) { return inWin(r.d); });
    const etWinMap = new Map(etWin.map(function (r) { return [r.d, r]; }));
    const bccWinMap = new Map(bccWin.map(function (r) { return [r.d, r]; }));
    const comWinMap = new Map(commonWin.map(function (r) { return [r.d, r]; }));

    let series = [], legend = [], hoverRows = [];
    if (mode === 'levels') {
      const sEt = { name: 'El Toque', color: '#2DD4BF', pts: etWin.map(function (r) { return { t: parseISO(r.d).getTime(), y: r.v, d: r.d }; }) };
      const sBcc = { name: 'BCC Seg. III', color: '#F59E0B', pts: bccWin.map(function (r) { return { t: parseISO(r.d).getTime(), y: r.es, d: r.d }; }) };
      const etFirst = primaryKey() === 'et';
      series = etFirst ? [sEt, sBcc] : [sBcc, sEt];
      legend = etFirst
        ? [{ name: 'El Toque', color: '#2DD4BF' }, { name: 'BCC Seg. III', color: '#F59E0B' }]
        : [{ name: 'BCC Seg. III', color: '#F59E0B' }, { name: 'El Toque', color: '#2DD4BF' }];
      const dates = Array.from(new Set(etWin.map(function (r) { return r.d; }).concat(bccWin.map(function (r) { return r.d; })))).sort();
      hoverRows = dates.map(function (d) {
        const e = etWinMap.get(d), b = bccWinMap.get(d), c = comWinMap.get(d);
        return { t: parseISO(d).getTime(), d: d, et: e ? e.v : null, bcc: b ? b.es : null, gap: c ? c.gap : null, gapPct: c ? c.gapPct : null };
      });
    } else {
      const isPct = mode === 'gapPct';
      const color = isPct ? '#A78BFA' : '#2DD4BF';
      series = [{ name: modeLabels[mode], color: color, fill: true, pts: commonWin.map(function (c) { return { t: parseISO(c.d).getTime(), y: isPct ? c.gapPct : c.gap, d: c.d }; }) }];
      legend = [{ name: isPct ? 'Brecha % = (El Toque − BCC) ÷ BCC' : 'Brecha = El Toque − BCC Seg. III', color: color }];
      hoverRows = commonWin.map(function (c) { return { t: parseISO(c.d).getTime(), d: c.d, et: c.et, bcc: c.bcc, gap: c.gap, gapPct: c.gapPct }; });
    }
    if (legendEl) {
      legendEl.innerHTML = legend.map(function (l) {
        return '<span><i style="background:' + l.color + '"></i>' + esc(l.name) + '</span>';
      }).join('');
    }

    const allPts = series.reduce(function (acc, s) { return acc.concat(s.pts); }, []);
    if (!allPts.length) {
      host.innerHTML = '<div class="loading-box">Sin datos en este periodo.</div>';
      if (subEl) subEl.textContent = '';
      return;
    }
    const firstIso = hoverRows[0].d, lastIso = hoverRows[hoverRows.length - 1].d;
    if (subEl) subEl.textContent = shortDate(firstIso, true) + ' – ' + shortDate(lastIso, true) + ' · ' + hoverRows.length + ' fechas';

    const W = 360, H = 224, PL = 48, PR = 12, PT = 14, PB = 28;
    let minY = Math.min.apply(null, allPts.map(function (p) { return p.y; }));
    let maxY = Math.max.apply(null, allPts.map(function (p) { return p.y; }));
    if (minY === maxY) { minY -= 1; maxY += 1; }
    const pad = (maxY - minY) * 0.08;
    const nice = niceScale(minY - pad, maxY + pad, 4);
    const yMin = nice.lo, yMax = nice.hi;
    const X = function (t) { return PL + ((t - start) / (end - start || 1)) * (W - PL - PR); };
    const Y = function (v) { return PT + ((yMax - v) / (yMax - yMin || 1)) * (H - PT - PB); };
    const yDec = nice.step >= 1 ? (Math.abs(nice.step - Math.round(nice.step)) < 1e-6 ? 0 : 1) : (nice.step >= 0.1 ? 1 : 2);

    let grid = '';
    nice.ticks.forEach(function (t) {
      const y = Y(t).toFixed(1);
      grid += '<line x1="' + PL + '" y1="' + y + '" x2="' + (W - PR) + '" y2="' + y + '" stroke="#1E293B" stroke-width="1"/>';
      grid += '<text x="' + (PL - 6) + '" y="' + (Number(y) + 3.2).toFixed(1) + '" text-anchor="end" fill="#64748B" font-size="9.5">' + fmt(t, yDec) + '</text>';
    });
    if (yMin < 0 && yMax > 0) {
      grid += '<line x1="' + PL + '" y1="' + Y(0).toFixed(1) + '" x2="' + (W - PR) + '" y2="' + Y(0).toFixed(1) + '" stroke="#475569" stroke-width="1" stroke-dasharray="3 3"/>';
    }
    grid += '<line x1="' + PL + '" y1="' + (H - PB) + '" x2="' + (W - PR) + '" y2="' + (H - PB) + '" stroke="#1E293B" stroke-width="1"/>';
    [0, 1, 2].forEach(function (i) {
      const t = start + ((end - start) * i) / 2;
      const dt = new Date(t);
      const iso = dt.getFullYear() + '-' + String(dt.getMonth() + 1).padStart(2, '0') + '-' + String(dt.getDate()).padStart(2, '0');
      const anchor = i === 0 ? 'start' : i === 1 ? 'middle' : 'end';
      const x = i === 0 ? PL : i === 1 ? PL + (W - PL - PR) / 2 : W - PR;
      grid += '<text x="' + x + '" y="' + (H - 8) + '" text-anchor="' + anchor + '" fill="#64748B" font-size="9.5">' + shortDate(iso) + '</text>';
    });

    let defs = '', paths = '';
    series.forEach(function (s, si) {
      if (!s.pts.length) return;
      const pts = s.pts.map(function (p) { return X(p.t).toFixed(1) + ',' + Y(p.y).toFixed(1); });
      const dLine = 'M' + pts.join(' L');
      if (s.fill) {
        defs += '<linearGradient id="g' + si + '" x1="0" y1="0" x2="0" y2="1">' +
          '<stop offset="0" stop-color="' + s.color + '" stop-opacity=".34"/>' +
          '<stop offset="1" stop-color="' + s.color + '" stop-opacity="0"/></linearGradient>';
        const baseY = (H - PB).toFixed(1);
        const first = s.pts[0], last = s.pts[s.pts.length - 1];
        paths += '<path d="' + dLine + ' L' + X(last.t).toFixed(1) + ',' + baseY + ' L' + X(first.t).toFixed(1) + ',' + baseY + ' Z" fill="url(#g' + si + ')"/>';
      }
      paths += '<path d="' + dLine + '" fill="none" stroke="' + s.color + '" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/>';
      if (s.pts.length === 1) {
        paths += '<circle cx="' + X(s.pts[0].t).toFixed(1) + '" cy="' + Y(s.pts[0].y).toFixed(1) + '" r="3.4" fill="' + s.color + '" stroke="#0E1C30" stroke-width="1.5"/>';
      } else {
        const last = s.pts[s.pts.length - 1];
        paths += '<circle cx="' + X(last.t).toFixed(1) + '" cy="' + Y(last.y).toFixed(1) + '" r="3.2" fill="' + s.color + '" stroke="#0E1C30" stroke-width="1.5"/>';
      }
    });

    const hoverSvg = '<line id="chHover" x1="0" y1="' + PT + '" x2="0" y2="' + (H - PB) + '" stroke="#94A3B8" stroke-width="1" stroke-dasharray="3 3" visibility="hidden"/>' +
      '<rect id="chHit" x="' + PL + '" y="' + PT + '" width="' + (W - PL - PR) + '" height="' + (H - PT - PB) + '" fill="transparent"/>';

    host.innerHTML = '<svg viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="Serie histórica de ' + cur + '/CUP, modo ' + modeLabels[mode] + '">' +
      '<defs>' + defs + '</defs>' + grid + paths + hoverSvg + '</svg>';

    const svg = host.querySelector('svg');
    const tip = $('chartTip');
    if (!svg || !tip) return;
    const hoverEl = svg.querySelector('#chHover');

    function tipHtml(r) {
      let h = '<div class="t-d">' + shortDate(r.d, true) + '</div>';
      if (mode === 'levels') {
        const rowEt = r.et != null ? '<div class="t-row"><i style="background:#2DD4BF"></i>El Toque: <b>' + fmt(r.et) + '</b></div>' : '';
        const rowBcc = r.bcc != null ? '<div class="t-row"><i style="background:#F59E0B"></i>BCC Seg. III: <b>' + fmt(r.bcc) + '</b></div>' : '';
        h += primaryKey() === 'et' ? rowEt + rowBcc : rowBcc + rowEt;
        if (r.gap != null) h += '<div class="t-row"><i style="background:#64748B"></i>Brecha: <b>' + fmt(r.gap) + ' CUP</b> (' + fmt(r.gapPct, 1) + ' %)</div>';
      } else if (mode === 'gap') {
        h += '<div class="t-row"><i style="background:#2DD4BF"></i>Brecha: <b>' + fmt(r.gap) + ' CUP</b> (' + fmt(r.gapPct, 1) + ' %)</div>';
        h += '<div class="t-row" style="color:#94A3B8">ET ' + fmt(r.et) + ' · BCC ' + fmt(r.bcc) + '</div>';
      } else {
        h += '<div class="t-row"><i style="background:#A78BFA"></i>Brecha: <b>' + fmt(r.gapPct, 2) + ' %</b></div>';
        h += '<div class="t-row" style="color:#94A3B8">' + fmt(r.gap) + ' CUP · ET ' + fmt(r.et) + ' · BCC ' + fmt(r.bcc) + '</div>';
      }
      return h;
    }

    function hideTip() {
      hoverEl.setAttribute('visibility', 'hidden');
      tip.classList.remove('show');
    }
    function showAt(clientX) {
      const rect = svg.getBoundingClientRect();
      if (!rect.width) return;
      const px = ((clientX - rect.left) / rect.width) * W;
      let best = hoverRows[0], bestD = Infinity;
      for (let i = 0; i < hoverRows.length; i++) {
        const d = Math.abs(X(hoverRows[i].t) - px);
        if (d < bestD) { bestD = d; best = hoverRows[i]; }
      }
      const x = X(best.t);
      hoverEl.setAttribute('x1', x.toFixed(1));
      hoverEl.setAttribute('x2', x.toFixed(1));
      hoverEl.setAttribute('visibility', 'visible');
      tip.innerHTML = tipHtml(best);
      tip.classList.add('show');
      const wrap = host.parentElement;
      const wrapRect = wrap.getBoundingClientRect();
      const cssX = (rect.left - wrapRect.left) + (x / W) * rect.width;
      tip.style.left = '0px';
      tip.style.right = 'auto';
      const tipW = tip.offsetWidth || 170;
      let left = cssX + 10;
      if (left + tipW > wrapRect.width - 4) left = cssX - tipW - 10;
      if (left < 4) left = 4;
      tip.style.left = left.toFixed(0) + 'px';
    }
    svg.addEventListener('pointerdown', function (e) { showAt(e.clientX); });
    svg.addEventListener('pointermove', function (e) {
      if (e.pointerType === 'mouse' || e.buttons || e.pressure > 0) showAt(e.clientX);
    });
    svg.addEventListener('pointerleave', hideTip);
    svg.addEventListener('pointercancel', hideTip);
  }

  // ── CONVERSOR ─────────────────────────────────────────────────────────────
  const CHIPS = { USD: [1, 5, 10, 20, 50, 100], EUR: [1, 5, 10, 20, 50, 100], CUP: [100, 500, 1000, 5000, 10000] };

  function sourceRates(kind) {
    if (!state.analysis) return null;
    const a = state.analysis;
    if (kind === 'et') {
      return {
        USD: a.USD.latestEt ? a.USD.latestEt.v : null,
        EUR: a.EUR.latestEt ? a.EUR.latestEt.v : null,
        date: state.data.sync ? state.data.sync.etLastDate : null
      };
    }
    return {
      USD: a.USD.latestBcc ? a.USD.latestBcc.es : null,
      EUR: a.EUR.latestBcc ? a.EUR.latestBcc.es : null,
      date: state.data.sync ? state.data.sync.bccLastDate : null
    };
  }

  function fmtRate(r) {
    if (r == null) return '—';
    return Math.abs(r) >= 1 ? fmt(r, 2) : fmt(r, 4);
  }
  function fmtAdaptive(v, cur) {
    if (v == null || !isFinite(v)) return '—';
    if (cur === 'CUP') return fmt(v, 2);
    const a = Math.abs(v);
    if (a >= 1) return fmt(v, 2);
    if (a >= 0.01) return fmt(v, 4);
    return fmt(v, 6);
  }
  function convert(amount, from, to, rates) {
    if (!rates || amount == null || !isFinite(amount)) return null;
    if (from === to) return { value: amount, rate: 'Misma moneda' };
    if (to === 'CUP') {
      if (rates[from] == null) return null;
      return { value: amount * rates[from], rate: '1 ' + from + ' = ' + fmtRate(rates[from]) + ' CUP' };
    }
    if (from === 'CUP') {
      if (rates[to] == null) return null;
      return { value: amount / rates[to], rate: '1 ' + to + ' = ' + fmtRate(rates[to]) + ' CUP' };
    }
    if (rates[from] == null || rates[to] == null) return null;
    return {
      value: (amount * rates[from]) / rates[to],
      rate: 'Vía CUP: 1 ' + from + ' = ' + fmtRate(rates[from]) + ' CUP · 1 ' + to + ' = ' + fmtRate(rates[to]) + ' CUP'
    };
  }

  function parsedAmount() {
    const s = String(state.conv.raw || '').replace(',', '.').trim();
    if (!s || s === '.') return null;
    const v = Number(s);
    return isFinite(v) && v >= 0 ? v : null;
  }

  function renderConverterChips() {
    const wrap = $('convChips');
    if (!wrap) return;
    const from = state.conv.from;
    const amount = parsedAmount();
    wrap.innerHTML = (CHIPS[from] || []).map(function (n) {
      const on = amount != null && Math.abs(amount - n) < 1e-9;
      return '<button type="button" class="chip ' + (on ? 'active' : '') + '" data-amount="' + n + '">' + fmt(n, 0) + '</button>';
    }).join('');
  }

  function updateConverter() {
    const box = $('convResults');
    const chips = $('convChips');
    if (!box) return;
    if (chips) {
      const amount = parsedAmount();
      const btns = chips.querySelectorAll('button[data-amount]');
      for (const b of btns) {
        const on = amount != null && Math.abs(amount - Number(b.dataset.amount)) < 1e-9;
        b.classList.toggle('active', on);
      }
    }
    if (!state.data || !state.analysis || !hasAnyData()) {
      box.innerHTML = '<div class="conv-empty">Sin datos todavía. Actualiza las tasas para convertir.</div>';
      return;
    }
    const from = state.conv.from, to = state.conv.to;
    const amount = parsedAmount();
    if (amount == null) {
      box.innerHTML = '<div class="conv-empty">Ingresa una cantidad para convertir.</div>';
      return;
    }
    const etRates = sourceRates('et');
    const bccRates = sourceRates('bcc');
    const rEt = convert(amount, from, to, etRates);
    const rBcc = convert(amount, from, to, bccRates);
    const pk = primaryKey();
    function line(res, rates, name, color, key) {
      const pill = key === pk ? ' <span class="pill">Principal</span>' : '';
      if (!res) {
        return '<div class="conv-result"><span class="src-dot" style="background:' + color + '"></span>' +
          '<div class="r-main"><div class="r-src">' + name + pill + '</div><div class="r-val">—</div>' +
          '<div class="r-rate">Sin dato disponible para esta moneda.</div></div></div>';
      }
      return '<div class="conv-result"><span class="src-dot" style="background:' + color + '"></span>' +
        '<div class="r-main"><div class="r-src">' + name + pill + '</div>' +
        '<div class="r-val">' + fmtAdaptive(res.value, to) + '<small>' + to + '</small></div>' +
        '<div class="r-rate">' + esc(res.rate) + (rates && rates.date ? ' · dato del ' + shortDate(rates.date) : '') + '</div></div></div>';
    }
    let diff;
    if (rEt && rBcc) diff = '<b>' + fmtAdaptive(Math.abs(rEt.value - rBcc.value), to) + ' ' + to + '</b>';
    else diff = '<b>—</b>';
    const etLine = line(rEt, etRates, 'El Toque · TRMI', '#2DD4BF', 'et');
    const bccLine = line(rBcc, bccRates, 'BCC · Segmento III', '#F59E0B', 'bcc');
    box.innerHTML = (pk === 'et' ? etLine + bccLine : bccLine + etLine) +
      '<div class="conv-diff"><span>Diferencia entre fuentes</span>' + diff + '</div>';
  }

  function initConverter() {
    const amountEl = $('convAmount'), fromEl = $('convFrom'), toEl = $('convTo'), swapEl = $('convSwap'), chipsEl = $('convChips');
    if (!amountEl || !fromEl || !toEl || !swapEl || !chipsEl) return;
    fromEl.value = state.conv.from;
    toEl.value = state.conv.to;
    amountEl.value = state.conv.raw;

    function syncSelects() {
      fromEl.value = state.conv.from;
      toEl.value = state.conv.to;
    }

    amountEl.addEventListener('input', function () {
      let v = amountEl.value.replace(/[^\d.,]/g, '');
      const first = v.search(/[.,]/);
      if (first >= 0) v = v.slice(0, first + 1) + v.slice(first + 1).replace(/[.,]/g, '');
      if (amountEl.value !== v) amountEl.value = v;
      state.conv.raw = v;
      updateConverter();
    });

    fromEl.addEventListener('change', function () {
      const nv = fromEl.value;
      if (nv === state.conv.from) return;
      const old = state.conv.from;
      state.conv.from = nv;
      if (nv === state.conv.to) state.conv.to = old;
      syncSelects();
      renderConverterChips();
      updateConverter();
    });

    toEl.addEventListener('change', function () {
      const nv = toEl.value;
      if (nv === state.conv.to) return;
      const old = state.conv.to;
      state.conv.to = nv;
      if (nv === state.conv.from) state.conv.from = old;
      syncSelects();
      renderConverterChips();
      updateConverter();
    });

    swapEl.addEventListener('click', function () {
      const f = state.conv.from;
      state.conv.from = state.conv.to;
      state.conv.to = f;
      syncSelects();
      renderConverterChips();
      updateConverter();
    });

    chipsEl.addEventListener('click', function (e) {
      const b = e.target.closest('button[data-amount]');
      if (!b) return;
      const raw = b.dataset.amount;
      state.conv.raw = raw;
      amountEl.value = raw;
      renderConverterChips();
      updateConverter();
    });

    renderConverterChips();
    updateConverter();
  }

  // ── FUENTES ───────────────────────────────────────────────────────────────
  function renderFuentes() {
    const el = $('tab-fuentes');
    if (!state.data || !hasAnyData()) {
      el.innerHTML = emptyHtml();
      return;
    }
    const d = state.data, s = d.sync || {};
    const aU = state.analysis.USD, aE = state.analysis.EUR;
    const bU = aU.latestBcc, bE = aE.latestBcc;
    function srcRow(name, color, lastSuccess, lastDate, error, warning) {
      return '<div class="src-row"><span class="src-dot-lg" style="background:' + color + '"></span><div>' +
        '<div class="src-name">' + name + '</div>' +
        '<div class="src-info">Último dato: <b>' + (lastDate ? shortDate(lastDate, true) : '—') + '</b> · Última descarga: <b>' + (lastSuccess ? fmtSync(lastSuccess) : '—') + '</b>' +
        (error ? '<span class="src-error">' + esc(error) + '</span>' : '') +
        (!error && warning ? '<span class="src-warning">' + esc(warning) + '</span>' : '') +
        '</div></div></div>';
    }
    function segRow(label, field, vU, vE, main) {
      return '<tr><td><b>' + label + '</b>' + (main ? '<span class="pill">Brecha</span>' : '') + '<br><span style="color:var(--faint)">' + field + '</span></td>' +
        '<td class="num">' + (vU != null ? fmt(vU) : '—') + '</td>' +
        '<td class="num">' + (vE != null ? fmt(vE) : '—') + '</td></tr>';
    }
    el.innerHTML =
      primarySelectorHtml('fuentesPrimarySeg') +
      '<div class="card">' +
        '<div class="card-title">Estado de la actualización</div>' +
        srcRow('El Toque (TRMI)', '#2DD4BF', s.etLastSuccess, s.etLastDate, friendlyError(s.etError), s.etWarning) +
        srcRow('Banco Central de Cuba', '#F59E0B', s.bccLastSuccess, s.bccLastDate, friendlyError(s.bccError)) +
        '<div class="src-attempt">Último intento: ' + (s.lastAttempt ? fmtSync(s.lastAttempt) : '—') + ' · Estado: ' + statusLabel(s.status) +
          (s.lastSuccess ? '<br>Última sincronización completa: ' + fmtSync(s.lastSuccess) : '') + '</div>' +
        '<button class="btn" id="btnSyncFuentes" type="button" style="margin-top:12px"' + (state.syncing ? ' disabled' : '') + '>' +
          (state.syncing ? 'Actualizando…' : 'Actualizar ahora') + '</button>' +
      '</div>' +
      '<details class="card prose fold"><summary>Qué estás viendo' + '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 9l6 6 6-6"/></svg>' + '</summary><div class="fold-body">' +
        '<p><b>El Toque · TRMI:</b> tasa representativa del mercado informal. Es la mediana de los precios de compraventa anunciados en redes sociales, recogidos y filtrados por elTOQUE.</p>' +
        '<p><b>BCC · Segmento III (<code>tasaEspecial</code>):</b> tasa de Población y FGNE del Banco Central. Es la referencia “oficial” que comparamos con El Toque. El BCC publica tres segmentos:</p>' +
        '<table class="seg-table"><thead><tr><th>Segmento</th><th class="num">USD hoy</th><th class="num">EUR hoy</th></tr></thead><tbody>' +
          segRow('I · Tasa Estatal', 'tasaOficial', bU ? bU.of : null, bE ? bE.of : null, false) +
          segRow('II · Tasa Especial', 'tasaPublica', bU ? bU.pu : null, bE ? bE.pu : null, false) +
          segRow('III · Población y FGNE', 'tasaEspecial', bU ? bU.es : null, bE ? bE.es : null, true) +
        '</tbody></table>' +
        '<p style="margin-top:8px"><b>Brecha</b> = El Toque − BCC Seg. III. <b>Brecha %</b> = brecha ÷ BCC Seg. III. Solo se calcula en fechas con ambos datos; no se imputan valores faltantes.</p>' +
        '<p>Referencia principal actual: <b>' + SOURCES[primaryKey()].label + '</b>. La otra fuente queda como secundaria; la brecha se calcula igual con ambas.</p>' +
      '</div></details>' +
      '<details class="card prose fold"><summary>Fuentes y licencia' + '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 9l6 6 6-6"/></svg>' + '</summary><div class="fold-body">' +
        '<p><button class="link-btn" type="button" data-open-url="https://eltoque.com/tasas-de-cambio-cuba">elTOQUE · Tasas de cambio en Cuba</button> — valor del día e histórico diario (gráfico público y «Descargar TRMI»). Datos bajo licencia CC BY 4.0.</p>' +
        '<p><button class="link-btn" type="button" data-open-url="https://www.bc.gob.cu/tasas-de-cambio">Banco Central de Cuba · Tasa de cambio</button> — API pública de tasas históricas.</p>' +
        '<p>El histórico de El Toque se rellena con la serie diaria del gráfico; si la app se sincronizó ese día, prevalece el valor publicado en la página.</p>' +
        '<p>Información referencial; no constituye asesoría financiera. Cambio Hoy ' + esc(d.appVersion || '0.3') + '.</p>' +
      '</div></details>';
  }

  // ── COMPARTIR ─────────────────────────────────────────────────────────────
  function buildShareText() {
    const d = state.data, a = state.analysis;
    if (!d || !a) return 'Cambio Hoy';
    const lines = ['Cambio Hoy · ' + shortDate(d.todayHavana, true)];
    const pk = primaryKey(), sk = secondaryKey();
    for (const cur of CURS) {
      const x = a[cur];
      if (!x.latestEt && !x.latestBcc) continue;
      const parts = [];
      const pv = srcVal(x, pk), sv = srcVal(x, sk);
      if (pv != null) parts.push(SOURCES[pk].name + ' ' + fmt(pv));
      if (sv != null) parts.push(SOURCES[sk].name + ' ' + fmt(sv));
      if (x.lc) parts.push('brecha ' + fmt(x.lc.gap) + ' CUP (' + fmt(x.lc.gapPct, 1) + ' %)');
      const pchg = srcChange(x, pk);
      if (pchg != null) parts.push('var. ' + signed(pchg) + ' CUP');
      lines.push(cur + ': ' + parts.join(' | '));
    }
    lines.push('Datos: elTOQUE (CC BY 4.0) y Banco Central de Cuba');
    return lines.join('\n');
  }

  function shareSummary() {
    const text = buildShareText();
    if (window.CambioNative && typeof window.CambioNative.share === 'function') {
      window.CambioNative.share(text, 'Cambio Hoy');
      return;
    }
    if (navigator.share) {
      navigator.share({ title: 'Cambio Hoy', text: text }).catch(function () {});
      return;
    }
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(function () { toast('Resumen copiado'); }).catch(function () { toast('No se pudo compartir'); });
    } else {
      toast('No se pudo compartir');
    }
  }

  function openUrl(url) {
    if (!url) return;
    if (window.CambioNative && typeof window.CambioNative.openUrl === 'function') {
      window.CambioNative.openUrl(url);
      return;
    }
    window.open(url, '_blank', 'noopener');
  }

  // ── UI general ────────────────────────────────────────────────────────────
  function hidePrimaryModal() {
    const m = $('primaryModal');
    if (m) m.classList.add('hidden');
  }
  function maybeShowPrimaryModal() {
    const m = $('primaryModal');
    if (!m) return;
    const d = state.data;
    const show = !!(d && d.prefs && !d.prefs.primaryChosen && !state.primaryPromptDone);
    m.classList.toggle('hidden', !show);
  }
  function choosePrimary(v) {
    v = v === 'bcc' ? 'bcc' : 'et';
    if (!state.data) return;
    if (window.CambioNative && typeof window.CambioNative.setPrimary === 'function') {
      try { window.CambioNative.setPrimary(v); } catch (e) {}
    } else {
      try { localStorage.setItem('cambiohoy_primary', v); } catch (e) {}
    }
    if (!state.data.prefs) state.data.prefs = {};
    state.data.prefs.primary = v;
    state.data.prefs.primaryChosen = true;
    state.primaryPromptDone = true;
    hidePrimaryModal();
    renderAll();
    toast(v === 'bcc' ? 'Referencia principal: BCC Seg. III' : 'Referencia principal: El Toque');
  }

  function toast(msg) {
    const el = $('toast');
    if (!el) return;
    el.textContent = msg;
    el.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { el.classList.remove('show'); }, 2600);
  }

  function renderAll() {
    const ok = state.data && hasAnyData();
    if (!ok) {
      $('tab-hoy').innerHTML = emptyHtml();
      $('tab-grafico').innerHTML = emptyHtml();
      $('tab-fuentes').innerHTML = emptyHtml();
    } else {
      renderHoy();
      renderGrafico();
      renderFuentes();
    }
    updateConverter();
    renderStatus();
    maybeShowPrimaryModal();
  }

  function activateTab(tab) {
    state.tab = tab;
    const btns = document.querySelectorAll('.tabbtn');
    for (const b of btns) {
      const on = b.dataset.tab === tab;
      b.classList.toggle('active', on);
      if (on) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current');
    }
    const tabs = document.querySelectorAll('.tab');
    for (const t of tabs) t.classList.toggle('active', t.id === 'tab-' + tab);
    if (tab === 'grafico' && state.data && hasAnyData()) renderGrafico();
    window.scrollTo(0, 0);
  }

  function init() {
    const refresh = $('btnRefresh'), share = $('btnShare');
    if (refresh) refresh.addEventListener('click', syncNow);
    if (share) share.addEventListener('click', shareSummary);
    const btns = document.querySelectorAll('.tabbtn');
    for (const b of btns) b.addEventListener('click', function () { activateTab(b.dataset.tab); });
    const main = $('main');
    if (main) main.addEventListener('click', function (e) {
      const retry = e.target.closest('#btnEmptyRetry, #btnSyncFuentes');
      if (retry) { syncNow(); return; }
      const sh = e.target.closest('#btnShareBig');
      if (sh) { shareSummary(); return; }
      const link = e.target.closest('[data-open-url]');
      if (link) { openUrl(link.dataset.openUrl); return; }
      const prim = e.target.closest('[data-set-primary]');
      if (prim) { choosePrimary(prim.dataset.setPrimary); }
    });
    const modal = $('primaryModal');
    if (modal) modal.addEventListener('click', function (e) {
      const b = e.target.closest('[data-primary-choice]');
      if (b) choosePrimary(b.dataset.primaryChoice);
    });
    const banner = $('banner');
    if (banner) banner.addEventListener('click', function (e) {
      if (e.target.closest('[data-banner-retry]')) syncNow();
    });
    initConverter();
    loadData();
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
