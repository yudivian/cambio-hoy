(function () {
  'use strict';

  const CURS = ['USD', 'EUR'];
  const DAYS_MS = 86400000;
  const MONTHS = {
    es: ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'],
    en: ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'],
  };

  // ── textos en español e inglés ─────────────────────────────────────────────
  const I18N = {
    es: {
      status_loading: 'Cargando…', status_updating: 'Actualizando tasas…', status_app_offline: 'Sin conexión con la app',
      status_never: 'Sin datos todavía', status_today: 'Al día · {date}, {time}', status_data_at: 'Datos al {date} · act. {time}',
      status_data_at_notime: 'Datos al {date}', status_partial: 'Actualización parcial', status_error: 'Sin actualizar',
      share_aria: 'Compartir resumen del día', share_title: 'Compartir resumen', refresh_aria: 'Actualizar tasas ahora', refresh_title: 'Actualizar',
      tab_hoy: 'Hoy', tab_grafico: 'Gráfico', tab_conversor: 'Conversor', tab_fuentes: 'Fuentes',
      conv_tengo: 'Tengo', conv_quiero: 'Quiero', conv_edit_hint: 'Toca la cifra para cambiarla',
      conv_footnote: 'Cálculo referencial con la última tasa disponible de cada fuente (cada una con su fecha). La diferencia entre fuentes solo se muestra si ambas tasas son de la misma fecha. Toca una cantidad rápida para cambiarla.',
      conv_aria_from: 'Moneda que tengo', conv_aria_to: 'Moneda que quiero', conv_aria_amount: 'Cantidad a convertir',
      conv_aria_chips: 'Cantidades rápidas', conv_swap_aria: 'Invertir monedas',
      modal_title: '¿Cuál quieres como referencia principal?',
      modal_text: 'Elige qué tasa se muestra primero y en grande en la portada, el conversor, el gráfico y los widgets. La otra queda como referencia secundaria para calcular la brecha. Puedes cambiarla cuando quieras.',
      primary_et_btn: 'El Toque · TRMI', primary_bcc_btn: 'BCC · Seg. III',
      modal_et_desc: 'Mediana del mercado informal', modal_bcc_desc: 'Tasa de Población y FGNE (tasaEspecial)',
      primary_card_title: 'Referencia principal', primary_hint: 'Elige qué tasa va primero',
      settings_title: 'Apariencia e idioma', theme_label: 'Tema', theme_system: 'Sistema', theme_light: 'Claro', theme_dark: 'Oscuro',
      lang_label: 'Idioma', lang_es: 'Español', lang_en: 'English',
      updating_short: 'Actualizando tasas…',
      banner_partial_err: 'No se pudo actualizar. Mostrando los últimos datos guardados.',
      banner_et_fail: 'No se pudo actualizar El Toque. Mostrando el último dato guardado.',
      banner_bcc_fail: 'No se pudo actualizar el BCC. Mostrando el último dato guardado.',
      et_page_warning: 'La página de El Toque no respondió; el valor de hoy y el histórico se tomaron de su serie oficial TRMI, que coincide con la publicada.',
      banner_no_today_all: 'Aún no hay datos de hoy. Mostrando los últimos disponibles.',
      banner_no_today_et: 'El Toque aún no ha publicado hoy. Mostrando el último dato disponible.',
      banner_no_today_bcc: 'El BCC aún no ha publicado hoy. Mostrando el último dato disponible.',
      banner_load_err: 'No se pudieron cargar los datos.', retry: 'Reintentar',
      empty_title: 'Aún no hay datos', empty_conn_err: 'No se pudo conectar con las fuentes. Comprueba tu conexión e inténtalo de nuevo.',
      empty_hint: 'Pulsa Actualizar para descargar las tasas del día.', empty_updating_title: 'Actualizando tasas…',
      empty_updating_sub: 'Descargando El Toque y el BCC. La primera vez tarda unos segundos.', update_now: 'Actualizar ahora', updating_now: 'Actualizando…',
      toast_updated: 'Tasas actualizadas', toast_partial: 'Actualización parcial', toast_offline: 'Sin conexión', toast_reloaded: 'Datos recargados',
      toast_copied: 'Resumen copiado', toast_share_fail: 'No se pudo compartir',
      toast_primary_et: 'Referencia principal: El Toque', toast_primary_bcc: 'Referencia principal: BCC Seg. III',
      toast_lang: 'Idioma: Español', share_subject: 'Cambio Hoy',
      cur_USD: 'Dólar estadounidense', cur_EUR: 'Euro',
      src_et_name: 'El Toque', src_et_label: 'El Toque · TRMI', src_et_short: 'El Toque',
      src_bcc_name: 'BCC Seg. III', src_bcc_label: 'BCC · Segmento III', src_bcc_short: 'BCC Seg. III', src_bcc_line: 'BCC · Segmento III',
      src_bcc_seg_line: 'BCC Seg. III',
      tag_reading: 'Lectura', gap_label: 'Brecha', gap_word: 'brecha', gap_cap: 'Brecha',
      no_data_currency: 'Aún no hay datos para esta moneda.', et_no_data: 'El Toque aún no tiene datos.', bcc_no_data: 'El BCC aún no tiene datos.',
      sr_et_base: 'El Toque en <b>{v}</b> CUP, dato del {date}', sr_bcc_base: 'BCC Seg. III en <b>{v}</b> CUP, dato del {date}',
      sr_flat_streak: '(sin cambios, {n} días seguidos)', sr_flat: '(sin cambios)', sr_flat_since: '(sin cambios desde el {date})',
      sr_up_et: '(sube {d} CUP, +{p} %)', sr_down_et: '(baja {d} CUP, −{p} %)', sr_up_bcc: '(sube {d} CUP)', sr_down_bcc: '(baja {d} CUP)',
      gap_sentence: 'Brecha de <b>{gap} CUP</b> ({pct} % sobre el BCC) al {date}, última fecha con datos de ambas fuentes', gap_inline: ', en línea con el promedio de 30 días',
      gap_above: ', {d} CUP por encima del promedio de 30 días ({avg})', gap_below: ', {d} CUP por debajo del promedio de 30 días ({avg})',
      no_common: 'No hay ninguna fecha con datos de ambas fuentes; no se muestra brecha.',
      unchanged: 'sin cambios', no_comp: 'sin comparación', data_of: 'Dato del {date}', no_comp_short: 'Sin comparación', vs_date: 'vs {date}',
      avg30_sub: 'prom. 30d: {v} CUP', common_date: 'Fecha común: {date}', median_ads: 'Mediana de {n} anuncios',
      main_ref: 'Referencia principal: {name}', gap_at: 'Brecha al {date}', no_common_short: 'Sin fecha común', no_data_short: 'Sin dato',
      primary_pill: 'Principal', cta_share: 'Compartir resumen del día',
      hoy_footnote: 'Datos: elTOQUE (CC BY 4.0) y Banco Central de Cuba. La referencia principal la eliges tú; la otra fuente queda como secundaria. La brecha se calcula solo en la última fecha con datos de ambas fuentes y se muestra con esa fecha. No se imputan días sin publicación.',
      mode_levels: 'Niveles', mode_gap: 'Brecha', mode_gapPct: 'Brecha %', mode_levels_title: 'Niveles', mode_gap_title: 'Brecha (CUP)',
      mode_gapPct_title: 'Brecha (%)', legend_gap: 'Brecha = El Toque − BCC Seg. III', legend_gap_pct: 'Brecha % = (El Toque − BCC) ÷ BCC',
      var7: 'Var. 7 días · {src}', var30: 'Var. 30 días · {src}', range30: 'Rango 30 días · {src}', chart_no_data: 'Sin datos',
      chart_last_data: 'CUP · {n} últimos datos', gap_current: 'Brecha al {date}', gap_current_nodate: 'Brecha',
      gap_tile_sub: 'Media 30d: {avg} CUP · mín {min} · máx {max}', gap_tile_nomed: 'Sin media de 30 días',
      chart_footnote: 'Cada punto es un dato real publicado. Si una fuente no publicó o no se capturó un día, queda un hueco: no se rellena ni se interpola y la línea se corta. Desliza sobre el gráfico para ver valores.',
      chart_nodata_plot: 'Sin datos para graficar.', chart_nodata_period: 'Sin datos en este periodo.', chart_dates: '{n} fechas',
      chart_from: 'desde {date}', chart_signed: '+{p} %', chart_signed_neg: '−{p} %', chart_aria: 'Serie histórica de {cur}/CUP, modo {mode}',
      tip_gap_short: 'Brecha', tip_et_short: 'ET',
      conv_empty_nodata: 'Sin datos todavía. Actualiza las tasas para convertir.', conv_empty_amount: 'Ingresa una cantidad para convertir.',
      conv_nodata_line: 'Sin dato disponible para esta moneda.', conv_same: 'Misma moneda',
      conv_rate_to_cup: '1 {from} = {rate} CUP', conv_rate_from_cup: '1 {to} = {rate} CUP',
      conv_rate_cross: 'Vía CUP: 1 {from} = {r1} CUP · 1 {to} = {r2} CUP', conv_diff: 'Diferencia entre fuentes',
      conv_data_from: 'dato del {date}', conv_data_from_multi: 'datos del {d1} y del {d2}',
      conv_diff_diffdates: 'Diferencia no disponible: fechas distintas (El Toque {et} · BCC {bcc})',
      et_source_name: 'El Toque (TRMI)', bcc_source_name: 'Banco Central de Cuba', status_card_title: 'Estado de la actualización',
      src_last: 'Último dato: <b>{data}</b> · Última descarga: <b>{download}</b>',
      src_attempt: 'Último intento: {date} · Estado: {status}', src_last_success: 'Última sincronización completa: {date}',
      state_ok: 'Correcta', state_partial: 'Parcial', state_error: 'Error', state_never: 'Sin sincronizar',
      fold_about_title: 'Qué estás viendo', fold_license_title: 'Fuentes y licencia',
      about_et: '<b>El Toque · TRMI:</b> tasa representativa del mercado informal. Es la mediana de los precios de compraventa anunciados en redes sociales, recogidos y filtrados por elTOQUE.',
      about_bcc: '<b>BCC · Segmento III (<code>tasaEspecial</code>):</b> tasa de Población y FGNE del Banco Central. Es la referencia “oficial” que comparamos con El Toque. El BCC publica tres segmentos:',
      table_segment: 'Segmento', table_usd_today: 'USD · BCC', table_eur_today: 'EUR · BCC',
      seg1: 'I · Tasa Estatal', seg2: 'II · Tasa Especial', seg3: 'III · Población y FGNE',
      about_gap: '<b>Brecha</b> = El Toque − BCC Seg. III. <b>Brecha %</b> = brecha ÷ BCC Seg. III. Solo se calcula en fechas con ambos datos y se muestra con la fecha de la última fecha común; no se imputan valores faltantes. Los widgets no muestran brecha.',
      about_primary: 'Referencia principal actual: <b>{name}</b>. La otra fuente queda como secundaria; la brecha se calcula igual con ambas.',
      lic_et: '<button class="link-btn" type="button" data-open-url="https://eltoque.com/tasas-de-cambio-cuba">elTOQUE · Tasas de cambio en Cuba</button> — valor del día e histórico diario (gráfico público y «Descargar TRMI»). Datos bajo licencia CC BY 4.0.',
      lic_bcc: '<button class="link-btn" type="button" data-open-url="https://www.bc.gob.cu/tasas-de-cambio">Banco Central de Cuba · Tasa de cambio</button> — API pública de tasas históricas.',
      lic_hist: 'El histórico de El Toque se construye solo con valores reales publicados por elToque: su página oficial (valor del día) y su serie histórica oficial TRMI, que coincide con la publicada y se usa para rellenar hacia atrás los días que falten. No se interpolan ni sustituyen valores. El BCC se descarga completo de su API pública.',
      lic_footer: 'Información referencial; no constituye asesoría financiera. Cambio Hoy {ver}.',
      err_blocked: 'No disponible (bloqueado)', err_timeout: 'Sin conexión (tiempo agotado)', err_offline: 'Sin conexión', err_unavailable: 'No disponible',
      share_header: 'Cambio Hoy · {date}',
      share_line_value: '{src} {v} CUP · {date}',
      share_line_gap: 'Brecha {gap} CUP ({pct} %) al {date}',
      share_line_nogap: 'Brecha: — (sin fecha común)',
      share_line_var: 'Var. {src} {v} CUP vs {date}',
      share_attribution: 'Datos: elTOQUE (CC BY 4.0) y Banco Central de Cuba',
    },
    en: {
      status_loading: 'Loading…', status_updating: 'Updating rates…', status_app_offline: 'App offline',
      status_never: 'No data yet', status_today: 'Up to date · {date}, {time}', status_data_at: 'Data as of {date} · upd. {time}',
      status_data_at_notime: 'Data as of {date}', status_partial: 'Partial update', status_error: 'Not updated',
      share_aria: 'Share today’s summary', share_title: 'Share summary', refresh_aria: 'Update rates now', refresh_title: 'Update',
      tab_hoy: 'Today', tab_grafico: 'Chart', tab_conversor: 'Converter', tab_fuentes: 'Sources',
      conv_tengo: 'I have', conv_quiero: 'I want', conv_edit_hint: 'Tap the amount to edit it',
      conv_footnote: 'Reference calculation using the latest available rate from each source (each with its date). The difference between sources is shown only when both rates share the same date. Tap a quick amount to change it.',
      conv_aria_from: 'Currency I have', conv_aria_to: 'Currency I want', conv_aria_amount: 'Amount to convert',
      conv_aria_chips: 'Quick amounts', conv_swap_aria: 'Swap currencies',
      modal_title: 'Which rate should be your main reference?',
      modal_text: 'Choose which rate is shown first and largest on the home screen, converter, chart and widgets. The other becomes the secondary reference for the gap. You can change it anytime.',
      primary_et_btn: 'El Toque · TRMI', primary_bcc_btn: 'BCC · Seg. III',
      modal_et_desc: 'Informal market median', modal_bcc_desc: 'Population & FGNE rate (tasaEspecial)',
      primary_card_title: 'Main reference', primary_hint: 'Choose which rate comes first',
      settings_title: 'Appearance & language', theme_label: 'Theme', theme_system: 'System', theme_light: 'Light', theme_dark: 'Dark',
      lang_label: 'Language', lang_es: 'Español', lang_en: 'English',
      updating_short: 'Updating rates…',
      banner_partial_err: 'Could not update. Showing the last saved data.',
      banner_et_fail: 'Could not update El Toque. Showing the last saved data.',
      banner_bcc_fail: 'Could not update BCC. Showing the last saved data.',
      et_page_warning: 'El Toque’s page did not respond; today’s value and history were taken from its official TRMI series, which matches the published page.',
      banner_no_today_all: 'No data for today yet. Showing the latest available.',
      banner_no_today_et: 'El Toque has not published today yet. Showing the latest available data.',
      banner_no_today_bcc: 'BCC has not published today yet. Showing the latest available data.',
      banner_load_err: 'Could not load the data.', retry: 'Retry',
      empty_title: 'No data yet', empty_conn_err: 'Could not connect to the sources. Check your connection and try again.',
      empty_hint: 'Tap Update to download today’s rates.', empty_updating_title: 'Updating rates…',
      empty_updating_sub: 'Downloading El Toque and BCC. The first time takes a few seconds.', update_now: 'Update now', updating_now: 'Updating…',
      toast_updated: 'Rates updated', toast_partial: 'Partial update', toast_offline: 'No connection', toast_reloaded: 'Data reloaded',
      toast_copied: 'Summary copied', toast_share_fail: 'Could not share',
      toast_primary_et: 'Main reference: El Toque', toast_primary_bcc: 'Main reference: BCC Seg. III',
      toast_lang: 'Language: English', share_subject: 'Cambio Hoy',
      cur_USD: 'US Dollar', cur_EUR: 'Euro',
      src_et_name: 'El Toque', src_et_label: 'El Toque · TRMI', src_et_short: 'El Toque',
      src_bcc_name: 'BCC Seg. III', src_bcc_label: 'BCC · Segment III', src_bcc_short: 'BCC Seg. III', src_bcc_line: 'BCC · Segment III',
      src_bcc_seg_line: 'BCC Seg. III',
      tag_reading: 'Reading', gap_label: 'Gap', gap_word: 'gap', gap_cap: 'Gap',
      no_data_currency: 'No data yet for this currency.', et_no_data: 'El Toque has no data yet.', bcc_no_data: 'BCC has no data yet.',
      sr_et_base: 'El Toque at <b>{v}</b> CUP, data from {date}', sr_bcc_base: 'BCC Seg. III at <b>{v}</b> CUP, data from {date}',
      sr_flat_streak: '(unchanged, {n} days in a row)', sr_flat: '(unchanged)', sr_flat_since: '(unchanged since {date})',
      sr_up_et: '(up {d} CUP, +{p} %)', sr_down_et: '(down {d} CUP, −{p} %)', sr_up_bcc: '(up {d} CUP)', sr_down_bcc: '(down {d} CUP)',
      gap_sentence: 'Gap of <b>{gap} CUP</b> ({pct}% over BCC) as of {date}, the latest date with data from both sources', gap_inline: ', in line with the 30-day average',
      gap_above: ', {d} CUP above the 30-day average ({avg})', gap_below: ', {d} CUP below the 30-day average ({avg})',
      no_common: 'There is no date with data from both sources; no gap is shown.',
      unchanged: 'unchanged', no_comp: 'no comparison', data_of: 'Data from {date}', no_comp_short: 'No comparison', vs_date: 'vs {date}',
      avg30_sub: '30d avg: {v} CUP', common_date: 'Common date: {date}', median_ads: 'Median of {n} listings',
      main_ref: 'Main reference: {name}', gap_at: 'Gap as of {date}', no_common_short: 'No common date', no_data_short: 'No data',
      primary_pill: 'Main', cta_share: 'Share today’s summary',
      hoy_footnote: 'Data: elTOQUE (CC BY 4.0) and Banco Central de Cuba. You choose the main reference; the other source is secondary. The gap is calculated only on the latest date with data from both sources and shown with that date. Days without publication are not imputed.',
      mode_levels: 'Levels', mode_gap: 'Gap', mode_gapPct: 'Gap %', mode_levels_title: 'Levels', mode_gap_title: 'Gap (CUP)',
      mode_gapPct_title: 'Gap (%)', legend_gap: 'Gap = El Toque − BCC Seg. III', legend_gap_pct: 'Gap % = (El Toque − BCC) ÷ BCC',
      var7: '7-day change · {src}', var30: '30-day change · {src}', range30: '30-day range · {src}', chart_no_data: 'No data',
      chart_last_data: 'CUP · last {n} data points', gap_current: 'Gap as of {date}', gap_current_nodate: 'Gap',
      gap_tile_sub: '30d avg: {avg} CUP · min {min} · max {max}', gap_tile_nomed: 'No 30-day average',
      chart_footnote: 'Each point is a real published data point. If a source did not publish or was not captured on a day, it stays a gap: it is neither filled nor interpolated, and the line breaks. Drag over the chart to see values.',
      chart_nodata_plot: 'No data to plot.', chart_nodata_period: 'No data in this period.', chart_dates: '{n} dates',
      chart_from: 'from {date}', chart_signed: '+{p} %', chart_signed_neg: '−{p} %', chart_aria: 'Historical series for {cur}/CUP, {mode} mode',
      tip_gap_short: 'Gap', tip_et_short: 'ET',
      conv_empty_nodata: 'No data yet. Update rates to convert.', conv_empty_amount: 'Enter an amount to convert.',
      conv_nodata_line: 'No data available for this currency.', conv_same: 'Same currency',
      conv_rate_to_cup: '1 {from} = {rate} CUP', conv_rate_from_cup: '1 {to} = {rate} CUP',
      conv_rate_cross: 'Via CUP: 1 {from} = {r1} CUP · 1 {to} = {r2} CUP', conv_diff: 'Difference between sources',
      conv_data_from: 'data from {date}', conv_data_from_multi: 'data from {d1} and {d2}',
      conv_diff_diffdates: 'Difference unavailable: different dates (El Toque {et} · BCC {bcc})',
      et_source_name: 'El Toque (TRMI)', bcc_source_name: 'Central Bank of Cuba', status_card_title: 'Update status',
      src_last: 'Last data: <b>{data}</b> · Last download: <b>{download}</b>',
      src_attempt: 'Last attempt: {date} · Status: {status}', src_last_success: 'Last full sync: {date}',
      state_ok: 'OK', state_partial: 'Partial', state_error: 'Error', state_never: 'Never synced',
      fold_about_title: 'What you are seeing', fold_license_title: 'Sources & license',
      about_et: '<b>El Toque · TRMI:</b> representative informal-market rate. Median of buy/sell prices posted on social media, collected and filtered by elTOQUE.',
      about_bcc: '<b>BCC · Segment III (<code>tasaEspecial</code>):</b> the Central Bank’s Population &amp; FGNE rate. This is the “official” reference we compare with El Toque. BCC publishes three segments:',
      table_segment: 'Segment', table_usd_today: 'USD · BCC', table_eur_today: 'EUR · BCC',
      seg1: 'I · State Rate', seg2: 'II · Special Rate', seg3: 'III · Population &amp; FGNE',
      about_gap: '<b>Gap</b> = El Toque − BCC Seg. III. <b>Gap %</b> = gap ÷ BCC Seg. III. It is calculated only on dates with both data points and shown with the date of the latest common date; missing values are not imputed. Widgets do not show the gap.',
      about_primary: 'Current main reference: <b>{name}</b>. The other source is secondary; the gap is still calculated from both.',
      lic_et: '<button class="link-btn" type="button" data-open-url="https://eltoque.com/tasas-de-cambio-cuba">elTOQUE · Cuban exchange rates</button> — daily value and daily history (public chart and “Download TRMI”). Data under CC BY 4.0 license.',
      lic_bcc: '<button class="link-btn" type="button" data-open-url="https://www.bc.gob.cu/tasas-de-cambio">Central Bank of Cuba · Exchange rates</button> — public historical rates API.',
      lic_hist: 'El Toque history is built only from real values published by elTOQUE: its official page (daily value) and its official TRMI historical series, which matches the published page and is used to backfill any missing days. Values are neither interpolated nor replaced. BCC is downloaded in full from its public API.',
      lic_footer: 'Reference information only; not financial advice. Cambio Hoy {ver}.',
      err_blocked: 'Unavailable (blocked)', err_timeout: 'No connection (timed out)', err_offline: 'No connection', err_unavailable: 'Unavailable',
      share_header: 'Cambio Hoy · {date}',
      share_line_value: '{src} {v} CUP · {date}',
      share_line_gap: 'Gap {gap} CUP ({pct}%) as of {date}',
      share_line_nogap: 'Gap: — (no common date)',
      share_line_var: '{src} chg {v} CUP vs {date}',
      share_attribution: 'Data: elTOQUE (CC BY 4.0) and Banco Central de Cuba',
    },
  };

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
    resolvedTheme: 'dark',
    localTheme: null,
    localLang: null,
  };
  let syncTimer = null;
  let toastTimer = null;

  // ── utilidades / idioma ────────────────────────────────────────────────────
  function $(id) { return document.getElementById(id); }

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  function currentLang() {
    const l = state.data && state.data.prefs && state.data.prefs.lang;
    if (l === 'en' || l === 'es') return l;
    if (state.localLang === 'en' || state.localLang === 'es') return state.localLang;
    return 'es';
  }
  function t(key, vars) {
    const lang = currentLang();
    let s = (I18N[lang] && I18N[lang][key]);
    if (s == null) s = I18N.es[key];
    if (s == null) s = key;
    if (vars) {
      s = s.replace(/\{(\w+)\}/g, function (m, k) {
        return Object.prototype.hasOwnProperty.call(vars, k) ? String(vars[k]) : m;
      });
    }
    return s;
  }

  // Formato de números: es → 1.010,00 · en → 1,010.00
  function fmt(v, dec) {
    if (v == null || !isFinite(v)) return '—';
    const d = dec == null ? 2 : Math.max(0, Math.min(6, dec));
    const neg = v < -1e-12;
    const fixed = Math.abs(v).toFixed(d);
    const parts = fixed.split('.');
    const en = currentLang() === 'en';
    const intPart = parts[0].replace(/\B(?=(\d{3})+(?!\d))/g, en ? ',' : '.');
    const out = intPart + (d > 0 ? (en ? '.' : ',') + parts[1] : '');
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

  const SOURCE_COLORS = {
    dark: { et: '#2DD4BF', bcc: '#F59E0B', gap: '#A78BFA', grid: '#1E293B', axis: '#64748B', zero: '#475569', dot: '#0E1C30', muted: '#94A3B8' },
    light: { et: '#0D9488', bcc: '#D97706', gap: '#7C3AED', grid: '#E2E8F0', axis: '#64748B', zero: '#94A3B8', dot: '#FFFFFF', muted: '#64748B' },
  };
  function colors() { return SOURCE_COLORS[state.resolvedTheme === 'light' ? 'light' : 'dark']; }
  function sourceColor(key) { return key === 'et' ? colors().et : colors().bcc; }
  function sourceLabel(key) {
    return key === 'et' ? t('src_et_label') : t('src_bcc_label');
  }
  function sourceShort(key) {
    return key === 'et' ? t('src_et_short') : t('src_bcc_short');
  }
  function primaryKey() {
    const p = state.data && state.data.prefs && state.data.prefs.primary;
    return p === 'bcc' ? 'bcc' : 'et';
  }
  function secondaryKey() { return primaryKey() === 'et' ? 'bcc' : 'et'; }
  function srcVal(a, key) { return key === 'et' ? (a.latestEt ? a.latestEt.v : null) : (a.latestBcc ? a.latestBcc.es : null); }
  function srcDate(a, key) { return key === 'et' ? (a.latestEt ? a.latestEt.d : null) : (a.latestBcc ? a.latestBcc.d : null); }
  function srcChange(a, key) { return key === 'et' ? a.etChange : a.bccChange; }
  function srcChangePct(a, key) { return key === 'et' ? a.etChangePct : a.bccChangePct; }

  function parseISO(iso) {
    const p = String(iso).split('-').map(Number);
    return new Date(p[0], p[1] - 1, p[2]);
  }
  function shortDate(iso, withYear) {
    if (!iso || iso.length < 10) return '—';
    const y = Number(iso.slice(0, 4)), m = Number(iso.slice(5, 7)), d = Number(iso.slice(8, 10));
    const mn = MONTHS[currentLang()][Math.max(0, Math.min(11, m - 1))];
    let s = currentLang() === 'en' ? (mn + ' ' + d) : (d + ' ' + mn);
    if (withYear) s += ' ' + y;
    return s;
  }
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

  // ── tema ───────────────────────────────────────────────────────────────────
  function themeMode() {
    const p = state.data && state.data.prefs && state.data.prefs.theme;
    if (p === 'light' || p === 'dark' || p === 'system') return p;
    if (state.localTheme === 'light' || state.localTheme === 'dark' || state.localTheme === 'system') return state.localTheme;
    return 'system';
  }
  function resolveTheme() {
    const mode = themeMode();
    if (mode === 'light' || mode === 'dark') return mode;
    try { return window.matchMedia('(prefers-color-scheme: light)').matches ? 'light' : 'dark'; } catch (e) { return 'dark'; }
  }
  function applyTheme() {
    const resolved = resolveTheme();
    state.resolvedTheme = resolved;
    document.documentElement.setAttribute('data-theme', resolved);
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute('content', resolved === 'light' ? '#F3F6FB' : '#08111F');
    if (window.CambioNative && typeof window.CambioNative.setResolvedTheme === 'function') {
      try { window.CambioNative.setResolvedTheme(resolved); } catch (e) {}
    }
  }
  function initSystemThemeListener() {
    try {
      const mq = window.matchMedia('(prefers-color-scheme: light)');
      const handler = function () {
        if (themeMode() === 'system') { applyTheme(); renderAll(); }
      };
      if (mq.addEventListener) mq.addEventListener('change', handler);
      else if (mq.addListener) mq.addListener(handler);
    } catch (e) {}
  }

  function applyStaticI18n() {
    document.documentElement.setAttribute('lang', currentLang());
    const nodes = document.querySelectorAll('[data-i18n]');
    for (const n of nodes) n.textContent = t(n.dataset.i18n);
    const aria = document.querySelectorAll('[data-i18n-aria]');
    for (const n of aria) n.setAttribute('aria-label', t(n.dataset.i18nAria));
    const titles = document.querySelectorAll('[data-i18n-title]');
    for (const n of titles) n.setAttribute('title', t(n.dataset.i18nTitle));
  }

  // ── análisis local ─────────────────────────────────────────────────────────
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
    let n = 1;
    for (let i = rows.length - 2; i >= 0; i--) {
      if (Math.abs(rows[i][key] - v) >= eps) break;
      const dayGap = Math.round((parseISO(rows[i + 1].d).getTime() - parseISO(rows[i].d).getTime()) / DAYS_MS);
      if (dayGap !== 1) break; // solo días calendario consecutivos; un hueco corta la racha
      n++;
    }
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
      const etVals30 = et.slice(-30).map(function (r) { return r.v; });
      const bccVals30 = bcc.slice(-30).map(function (r) { return r.es; });
      const avgGap30 = last30.length ? avg(last30.map(function (x) { return x.gap; })) : null;
      const minGap30 = last30.length ? Math.min.apply(null, last30.map(function (x) { return x.gap; })) : null;
      const maxGap30 = last30.length ? Math.max.apply(null, last30.map(function (x) { return x.gap; })) : null;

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
        lc: lc, avgGap30: avgGap30, minGap30: minGap30, maxGap30: maxGap30,
        minEt30: etVals30.length ? Math.min.apply(null, etVals30) : null,
        maxEt30: etVals30.length ? Math.max.apply(null, etVals30) : null,
        minBcc30: bccVals30.length ? Math.min.apply(null, bccVals30) : null,
        maxBcc30: bccVals30.length ? Math.max.apply(null, bccVals30) : null,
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
        if (data && !data.prefs) data.prefs = { primary: 'et', primaryChosen: true, theme: 'system', lang: 'es' };
        const hasBridge = !!(window.CambioNative && typeof window.CambioNative.setPrimary === 'function');
        if (!hasBridge) {
          try {
            const lp = localStorage.getItem('cambiohoy_primary');
            if (lp === 'et' || lp === 'bcc') { data.prefs.primary = lp; data.prefs.primaryChosen = true; }
            const lt = localStorage.getItem('cambiohoy_theme');
            if (lt === 'light' || lt === 'dark' || lt === 'system') data.prefs.theme = lt;
            const ll = localStorage.getItem('cambiohoy_lang');
            if (ll === 'es' || ll === 'en') data.prefs.lang = ll;
          } catch (e) {}
        }
        state.data = data;
        state.analysis = computeAnalysis(data);
        state.loadError = null;
        applyTheme();
        applyStaticI18n();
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

  function syncNow() {
    if (state.syncing) return;
    state.syncing = true;
    if (!hasAnyData()) renderAll(); else renderStatus();
    if (window.CambioNative && typeof window.CambioNative.syncNow === 'function') {
      try {
        window.CambioNative.syncNow();
      } catch (e) {
        finishSync({ ok: false, status: 'error' });
        return;
      }
      clearTimeout(syncTimer);
      syncTimer = setTimeout(function () {
        if (state.syncing) finishSync({ ok: false, status: 'partial' });
      }, 150000);
    } else {
      setTimeout(function () {
        state.syncing = false;
        loadData().then(function () { toast(t('toast_reloaded')); });
      }, 450);
    }
  }

  window.__onSyncDone = function (res) { finishSync(res || {}); };
  window.__onResume = function () { if (!state.syncing) loadData(); };

  function finishSync(res) {
    clearTimeout(syncTimer);
    state.syncing = false;
    let msg;
    if (res.ok) msg = t('toast_updated');
    else if (res.status === 'partial') msg = t('toast_partial');
    else msg = t('toast_offline');
    toast(msg);
    loadData();
  }

  // ── estado global / banner ────────────────────────────────────────────────
  function statusLabel(status) {
    if (status === 'ok') return t('state_ok');
    if (status === 'partial') return t('state_partial');
    if (status === 'error') return t('state_error');
    return t('state_never');
  }

  function renderStatus() {
    const dot = $('statusDot'), txt = $('statusText'), btn = $('btnRefresh'), banner = $('banner');
    if (!dot || !txt || !btn || !banner) return;
    btn.classList.toggle('spinning', state.syncing);
    btn.disabled = state.syncing;

    if (state.syncing) {
      dot.className = 'dot busy';
      txt.textContent = t('status_updating');
    } else if (!state.data) {
      dot.className = 'dot';
      txt.textContent = state.loadError ? t('status_app_offline') : t('status_loading');
    } else {
      const s = state.data.sync || {};
      const today = state.data.todayHavana;
      const ldd = latestDataDate();
      const h = s.lastAttempt ? localTime(s.lastAttempt) : null;
      const deviceToday = localTime(Date.now()).date;
      const hTime = h ? (h.date === deviceToday ? h.time : shortDate(h.date) + ' ' + h.time) : '';
      if (s.status === 'never') {
        dot.className = 'dot';
        txt.textContent = t('status_never');
      } else if (s.status === 'ok') {
        const todayOk = s.etLastDate === today && s.bccLastDate === today;
        if (todayOk) {
          dot.className = 'dot ok';
          txt.textContent = t('status_today', { date: shortDate(today), time: hTime });
        } else {
          dot.className = 'dot warn';
          txt.textContent = hTime
            ? t('status_data_at', { date: shortDate(ldd || today), time: hTime })
            : t('status_data_at_notime', { date: shortDate(ldd || today) });
        }
      } else if (s.status === 'partial') {
        dot.className = 'dot warn';
        txt.textContent = t('status_partial') + (hTime ? ' · ' + hTime : '');
      } else {
        dot.className = 'dot err';
        txt.textContent = t('status_error') + (hTime ? ' · ' + hTime : '');
      }
    }

    let b = null;
    if (state.syncing && state.data && hasAnyData()) {
      b = { type: 'info', text: t('updating_short') };
    } else if (state.data) {
      const s = state.data.sync || {};
      const today = state.data.todayHavana;
      if (s.status === 'partial' || s.status === 'error') {
        const etBad = !!s.etError;
        const bccBad = !!s.bccError;
        let text = t('banner_partial_err');
        if (etBad && !bccBad) text = t('banner_et_fail');
        else if (bccBad && !etBad) text = t('banner_bcc_fail');
        b = { type: s.status === 'error' ? 'err' : 'warn', text: text, retry: true };
      } else if (s.status === 'ok' && (s.etLastDate !== today || s.bccLastDate !== today)) {
        let text;
        if (s.etLastDate !== today && s.bccLastDate !== today) text = t('banner_no_today_all');
        else if (s.etLastDate !== today) text = t('banner_no_today_et');
        else text = t('banner_no_today_bcc');
        b = { type: 'warn', text: text };
      }
    } else if (state.loadError) {
      b = { type: 'err', text: t('banner_load_err'), retry: true };
    }
    if (!b) {
      banner.className = 'banner hidden';
      banner.innerHTML = '';
    } else {
      banner.className = 'banner ' + b.type;
      banner.innerHTML = '<div class="banner-main">' + esc(b.text) + '</div>' +
        (b.retry ? '<button class="banner-btn" type="button" data-banner-retry>' + esc(t('retry')) + '</button>' : '');
    }
  }

  function emptyHtml() {
    if (state.syncing) {
      return '<div class="card"><div class="loading-box"><div class="spinner"></div>' +
        '<div><b>' + esc(t('empty_updating_title')) + '</b><br>' + esc(t('empty_updating_sub')) + '</div></div></div>';
    }
    const sm = state.data && state.data.sync ? state.data.sync : null;
    const hasErr = !!(state.loadError || (sm && (sm.error || sm.status === 'error' || sm.status === 'partial')));
    const msg = hasErr ? t('empty_conn_err') : t('empty_hint');
    return '<div class="card"><div class="loading-box"><div style="font-size:15px;font-weight:700;color:var(--text)">' + esc(t('empty_title')) + '</div>' +
      '<div>' + esc(msg) + '</div>' +
      '<button class="btn" id="btnEmptyRetry" type="button" style="max-width:240px">' + esc(t('update_now')) + '</button></div></div>';
  }

  // ── selectores de referencia, tema e idioma ───────────────────────────────
  function primarySelectorHtml(id) {
    const p = primaryKey();
    return '<div class="card primary-card">' +
      '<div class="primary-head"><span class="field-label">' + esc(t('primary_card_title')) + '</span><span class="primary-hint">' + esc(t('primary_hint')) + '</span></div>' +
      '<div class="seg" id="' + id + '" role="group" aria-label="' + esc(t('primary_card_title')) + '">' +
        '<button type="button" data-set-primary="et" class="' + (p === 'et' ? 'active' : '') + '" aria-pressed="' + (p === 'et') + '">' + esc(t('primary_et_btn')) + '</button>' +
        '<button type="button" data-set-primary="bcc" class="' + (p === 'bcc' ? 'active' : '') + '" aria-pressed="' + (p === 'bcc') + '">' + esc(t('primary_bcc_btn')) + '</button>' +
      '</div>' +
    '</div>';
  }

  function settingsCardHtml() {
    const mode = themeMode(), lang = currentLang();
    function segBtn(attr, v, label, active) {
      return '<button type="button" data-' + attr + '="' + v + '" class="' + (active ? 'active' : '') + '" aria-pressed="' + active + '">' + esc(label) + '</button>';
    }
    return '<div class="card primary-card settings-card">' +
      '<div class="primary-head"><span class="field-label">' + esc(t('settings_title')) + '</span></div>' +
      '<div class="set-row"><div class="set-label">' + esc(t('theme_label')) + '</div>' +
        '<div class="seg" id="themeSeg" role="group" aria-label="' + esc(t('theme_label')) + '">' +
          segBtn('set-theme', 'system', t('theme_system'), mode === 'system') +
          segBtn('set-theme', 'light', t('theme_light'), mode === 'light') +
          segBtn('set-theme', 'dark', t('theme_dark'), mode === 'dark') +
        '</div></div>' +
      '<div class="set-row"><div class="set-label">' + esc(t('lang_label')) + '</div>' +
        '<div class="seg" id="langSeg" role="group" aria-label="' + esc(t('lang_label')) + '">' +
          segBtn('set-lang', 'es', t('lang_es'), lang === 'es') +
          segBtn('set-lang', 'en', t('lang_en'), lang === 'en') +
        '</div></div>' +
    '</div>';
  }

  // ── HOY ───────────────────────────────────────────────────────────────────
  function deltaInfo(diff, pct) {
    if (diff == null) return { cls: 'flat', text: '—', sub: t('no_comp') };
    if (Math.abs(diff) < 0.005) return { cls: 'flat', text: '— ' + fmt(0), sub: t('unchanged') };
    if (diff > 0) return { cls: 'up', text: '▲ ' + fmt(diff), sub: '+' + fmt(Math.abs(pct), 2) + ' %' };
    return { cls: 'down', text: '▼ ' + fmt(-diff), sub: '−' + fmt(Math.abs(pct), 2) + ' %' };
  }

  function changeGapDays(latestIso, prevIso) {
    if (!latestIso || !prevIso) return 0;
    return Math.round((parseISO(latestIso).getTime() - parseISO(prevIso).getTime()) / DAYS_MS);
  }

  function sourceSentence(a, key) {
    if (key === 'et') {
      if (!a.latestEt) return t('et_no_data');
      const v = fmt(a.latestEt.v);
      let s = t('sr_et_base', { v: v, date: shortDate(a.latestEt.d) });
      if (a.etChange != null) {
        if (Math.abs(a.etChange) < 0.005) {
          s += ' ' + (a.streakEt > 1 ? t('sr_flat_streak', { n: a.streakEt }) : t('sr_flat'));
        } else if (a.etChange > 0) {
          s += ' ' + t('sr_up_et', { d: fmt(Math.abs(a.etChange)), p: fmt(Math.abs(a.etChangePct), 1) });
        } else {
          s += ' ' + t('sr_down_et', { d: fmt(Math.abs(a.etChange)), p: fmt(Math.abs(a.etChangePct), 1) });
        }
        const prevD = a.prevEt ? a.prevEt.d : null;
        if (prevD && changeGapDays(a.latestEt.d, prevD) > 1) s += ' ' + t('vs_date', { date: shortDate(prevD) });
      }
      return s + '.';
    }
    if (!a.latestBcc) return t('bcc_no_data');
    let s = t('sr_bcc_base', { v: fmt(a.latestBcc.es), date: shortDate(a.latestBcc.d) });
    let hasSinceDate = false;
    if (a.bccChange != null) {
      if (Math.abs(a.bccChange) < 0.005) {
        if (a.streakBcc > 1 && a.bccLastChangeDate) {
          s += ' ' + t('sr_flat_since', { date: shortDate(a.bccLastChangeDate) });
          hasSinceDate = true;
        } else s += ' ' + t('sr_flat');
      } else if (a.bccChange > 0) {
        s += ' ' + t('sr_up_bcc', { d: fmt(Math.abs(a.bccChange)) });
      } else {
        s += ' ' + t('sr_down_bcc', { d: fmt(Math.abs(a.bccChange)) });
      }
      const prevD = a.prevBcc ? a.prevBcc.d : null;
      if (!hasSinceDate && prevD && changeGapDays(a.latestBcc.d, prevD) > 1) s += ' ' + t('vs_date', { date: shortDate(prevD) });
    }
    return s + '.';
  }

  function buildReading(cur) {
    const a = state.analysis[cur];
    if (!a || (!a.latestEt && !a.latestBcc)) return t('no_data_currency');
    const p = primaryKey(), s = secondaryKey();
    const parts = [sourceSentence(a, p), sourceSentence(a, s)];
    if (a.lc) {
      let g = t('gap_sentence', { gap: fmt(a.lc.gap), pct: fmt(a.lc.gapPct, 1), date: shortDate(a.lc.d) });
      if (a.avgGap30 != null) {
        const d = a.lc.gap - a.avgGap30;
        if (Math.abs(d) < 0.75) g += t('gap_inline');
        else g += (d > 0 ? t('gap_above', { d: fmt(Math.abs(d)), avg: fmt(a.avgGap30) }) : t('gap_below', { d: fmt(Math.abs(d)), avg: fmt(a.avgGap30) }));
      }
      parts.push(g + '.');
    } else {
      parts.push(t('no_common'));
    }
    return parts.join(' ');
  }

  function changeSub(change, dateIso) {
    const d = dateIso ? shortDate(dateIso) : '';
    if (change == null) return { text: d ? t('data_of', { date: d }) : t('no_comp_short'), cls: '' };
    if (Math.abs(change) < 0.005) return { text: t('unchanged') + (d ? ' · ' + d : ''), cls: '' };
    const txt = (change > 0 ? '▲ +' : '▼ −') + fmt(Math.abs(change)) + ' CUP';
    return { text: d ? txt + ' · ' + d : txt, cls: change > 0 ? 'pos' : 'neg' };
  }

  function currencyCard(cur) {
    const a = state.analysis[cur];
    if (!a || (!a.latestEt && !a.latestBcc)) return '';
    const p = primaryKey(), s = secondaryKey();
    const pVal = srcVal(a, p), sVal = srcVal(a, s);
    const pDate = srcDate(a, p), sDate = srcDate(a, s);
    const pChange = srcChange(a, p), pPct = srcChangePct(a, p);
    const sChange = srcChange(a, s);
    const d = deltaInfo(pChange, pPct);
    const gapVal = a.lc ? fmt(a.lc.gap) + ' <small>CUP</small>' : '—';
    const gapPct = a.lc ? '(' + fmt(a.lc.gapPct, 1) + ' %)' : '';
    const gapLabel = a.lc ? t('gap_at', { date: shortDate(a.lc.d) }) : t('gap_label');
    let gapSub = '';
    if (a.lc && a.avgGap30 != null) gapSub = t('avg30_sub', { v: fmt(a.avgGap30) });
    else if (a.lc) gapSub = t('common_date', { date: shortDate(a.lc.d) });
    else gapSub = t('no_common_short');
    const nNote = p === 'et' && a.latestEt && a.latestEt.n != null
      ? t('median_ads', { n: a.latestEt.n })
      : t('main_ref', { name: sourceShort(p) });
    const sSub = changeSub(sChange, sDate);
    const pPrevDate = p === 'et' ? (a.prevEt ? a.prevEt.d : null) : (a.prevBcc ? a.prevBcc.d : null);
    let dSub = d.sub;
    if (pDate && pPrevDate) {
      const dayGap = Math.round((parseISO(pDate).getTime() - parseISO(pPrevDate).getTime()) / DAYS_MS);
      if (dayGap > 1) dSub += ' · ' + t('vs_date', { date: shortDate(pPrevDate) });
    }

    return '<article class="card cc">' +
      '<div class="cc-head">' +
        '<div class="cc-badge ' + cur.toLowerCase() + '">' + (cur === 'USD' ? '$' : '€') + '</div>' +
        '<div><div class="cc-name">' + esc(t('cur_' + cur)) + '</div><div class="cc-code">' + cur + ' / CUP</div></div>' +
        '<div class="cc-date">' + (pDate ? shortDate(pDate) : '—') + '</div>' +
      '</div>' +
      '<div class="cc-main">' +
        '<div>' +
          '<div class="cc-value">' + (pVal != null ? fmt(pVal) : '—') + '<small>CUP</small></div>' +
          '<div class="cc-source"><i style="background:' + sourceColor(p) + '"></i>' + esc(sourceLabel(p)) + '</div>' +
        '</div>' +
        '<div class="cc-delta">' +
          '<span class="delta ' + d.cls + '">' + d.text + '</span>' +
          '<div class="delta-sub">' + esc(dSub) + '</div>' +
        '</div>' +
      '</div>' +
      '<div class="divider"></div>' +
      '<div class="cc-stats">' +
        '<div class="stat-box">' +
          '<div class="stat-label"><i style="background:' + sourceColor(s) + '"></i>' + esc(sourceShort(s)) + '</div>' +
          '<div class="stat-value">' + (sVal != null ? fmt(sVal) : '—') + ' <small>CUP</small></div>' +
          '<div class="stat-sub ' + sSub.cls + '">' + esc(sSub.text) + '</div>' +
        '</div>' +
        '<div class="stat-box">' +
          '<div class="stat-label">' + esc(gapLabel) + '</div>' +
          '<div class="stat-value">' + gapVal + ' <small>' + gapPct + '</small></div>' +
          '<div class="stat-sub">' + esc(gapSub) + '</div>' +
        '</div>' +
      '</div>' +
      '<details class="reading"><summary><span class="tag">' + esc(t('tag_reading')) + '</span>' + chevronSvg() + '</summary>' +
        '<div class="reading-body">' + buildReading(cur) + '</div></details>' +
      '<div class="cc-meta"><span>' + esc(nNote) + '</span><span>' + esc(a.lc ? t('gap_at', { date: shortDate(a.lc.d) }) : t('no_common_short')) + '</span></div>' +
    '</article>';
  }

  function chevronSvg() {
    return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 9l6 6 6-6"/></svg>';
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
      '<path d="M8.6 13.5l6.8 4M15.4 6.5l-6.8 4"/></svg>' + esc(t('cta_share')) + '</button>' +
      '<p class="footnote">' + esc(t('hoy_footnote')) + '</p>';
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
      return '<button type="button" data-' + dataAttr + '="' + it.v + '" class="' + (it.v === active ? 'active' : '') + '" aria-pressed="' + (it.v === active) + '">' + esc(it.label) + '</button>';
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
    const srcName = sourceShort(pk);
    const p7 = pk === 'et' ? a.et7 : a.bcc7;
    const p30 = pk === 'et' ? a.et30 : a.bcc30;
    const pMin = pk === 'et' ? a.minEt30 : a.minBcc30;
    const pMax = pk === 'et' ? a.maxEt30 : a.maxBcc30;
    const pCount = pk === 'et' ? a.et.length : a.bcc.length;
    function varTile(label, ch) {
      if (!ch) return '<div class="stat-tile"><div class="k">' + esc(label) + '</div><div class="v">—</div><div class="s">' + esc(t('no_comp_short')) + '</div></div>';
      const cls = ch.abs > 0.005 ? 'pos' : ch.abs < -0.005 ? 'neg' : '';
      const pctTxt = ch.pct > 0 ? t('chart_signed', { p: fmt(Math.abs(ch.pct), 1) }) : ch.pct < 0 ? t('chart_signed_neg', { p: fmt(Math.abs(ch.pct), 1) }) : fmt(0, 1) + ' %';
      return '<div class="stat-tile"><div class="k">' + esc(label) + '</div>' +
        '<div class="v ' + cls + '">' + signed(ch.abs) + ' <small style="font-size:11px;color:var(--muted);font-weight:550">CUP</small></div>' +
        '<div class="s">' + esc(pctTxt + ' ' + t('chart_from', { date: shortDate(ch.from) })) + '</div></div>';
    }
    const t7 = varTile(t('var7', { src: srcName }), p7);
    const t30 = varTile(t('var30', { src: srcName }), p30);
    const range = pMin != null
      ? '<div class="stat-tile"><div class="k">' + esc(t('range30', { src: srcName })) + '</div><div class="v">' + fmt(pMin) + ' – ' + fmt(pMax) + '</div><div class="s">' + esc(t('chart_last_data', { n: Math.min(30, pCount) })) + '</div></div>'
      : '<div class="stat-tile"><div class="k">' + esc(t('range30', { src: srcName })) + '</div><div class="v">—</div><div class="s">' + esc(t('chart_no_data')) + '</div></div>';
    let gapTile;
    if (a.lc) {
      gapTile = '<div class="stat-tile"><div class="k">' + esc(t('gap_current', { date: shortDate(a.lc.d) })) + '</div>' +
        '<div class="v">' + fmt(a.lc.gap) + ' <small style="font-size:11px;color:var(--muted);font-weight:550">CUP · ' + fmt(a.lc.gapPct, 1) + ' %</small></div>' +
        '<div class="s">' + esc(a.avgGap30 != null ? t('gap_tile_sub', { avg: fmt(a.avgGap30), min: fmt(a.minGap30), max: fmt(a.maxGap30) }) : t('gap_tile_nomed')) + '</div></div>';
    } else {
      gapTile = '<div class="stat-tile"><div class="k">' + esc(t('gap_current_nodate')) + '</div><div class="v">—</div><div class="s">' + esc(t('no_common_short')) + '</div></div>';
    }

    el.innerHTML =
      '<div class="card">' +
        '<div class="seg" id="chartCurSeg" role="group" aria-label="Currency">' +
          segButtons([{ v: 'USD', label: 'USD' }, { v: 'EUR', label: 'EUR' }], cur, 'cur') +
        '</div>' +
        '<div class="seg" id="chartModeSeg" style="margin-top:8px" role="group">' +
          segButtons([{ v: 'levels', label: t('mode_levels') }, { v: 'gap', label: t('mode_gap') }, { v: 'gapPct', label: t('mode_gapPct') }], state.chartMode, 'mode') +
        '</div>' +
      '</div>' +
      '<div class="card">' +
        '<div class="chart-top"><div><div class="chart-title" id="chartTitle">' + cur + '/CUP</div><div class="chart-sub" id="chartSub"></div></div></div>' +
        '<div class="chart-wrap"><div id="chartSvg"></div><div class="chart-tip" id="chartTip"></div></div>' +
        '<div class="legend" id="chartLegend"></div>' +
        '<div class="chips" id="chartPeriods" role="group" aria-label="Period">' +
          periods.map(function (p) { return '<button type="button" class="chip ' + (p.v === state.chartPeriod ? 'active' : '') + '" data-period="' + p.v + '">' + p.label + '</button>'; }).join('') +
        '</div>' +
      '</div>' +
      '<div class="stats-grid">' + t7 + t30 + range + gapTile + '</div>' +
      '<p class="footnote">' + esc(t('chart_footnote')) + '</p>';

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
    const pal = colors();
    const modeLabels = { levels: t('mode_levels_title'), gap: t('mode_gap_title'), gapPct: t('mode_gapPct_title') };
    const titleEl = $('chartTitle'), subEl = $('chartSub'), legendEl = $('chartLegend');
    if (titleEl) titleEl.textContent = cur + '/CUP · ' + modeLabels[mode];

    const etEnd = a.et.length ? a.et[a.et.length - 1].d : null;
    const bccEnd = a.bcc.length ? a.bcc[a.bcc.length - 1].d : null;
    const endIso = mode === 'levels'
      ? (etEnd && bccEnd ? (etEnd > bccEnd ? etEnd : bccEnd) : (etEnd || bccEnd))
      : (a.lc ? a.lc.d : null);
    if (!endIso) {
      host.innerHTML = '<div class="loading-box">' + esc(t('chart_nodata_plot')) + '</div>';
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
      const sEt = { name: t('src_et_name'), color: pal.et, pts: etWin.map(function (r) { return { t: parseISO(r.d).getTime(), y: r.v, d: r.d }; }) };
      const sBcc = { name: t('src_bcc_name'), color: pal.bcc, pts: bccWin.map(function (r) { return { t: parseISO(r.d).getTime(), y: r.es, d: r.d }; }) };
      const etFirst = primaryKey() === 'et';
      series = etFirst ? [sEt, sBcc] : [sBcc, sEt];
      legend = etFirst
        ? [{ name: t('src_et_name'), color: pal.et }, { name: t('src_bcc_name'), color: pal.bcc }]
        : [{ name: t('src_bcc_name'), color: pal.bcc }, { name: t('src_et_name'), color: pal.et }];
      const dates = Array.from(new Set(etWin.map(function (r) { return r.d; }).concat(bccWin.map(function (r) { return r.d; })))).sort();
      hoverRows = dates.map(function (d) {
        const e = etWinMap.get(d), b = bccWinMap.get(d), c = comWinMap.get(d);
        return { t: parseISO(d).getTime(), d: d, et: e ? e.v : null, bcc: b ? b.es : null, gap: c ? c.gap : null, gapPct: c ? c.gapPct : null };
      });
    } else {
      const isPct = mode === 'gapPct';
      const color = isPct ? pal.gap : pal.et;
      series = [{ name: modeLabels[mode], color: color, fill: true, pts: commonWin.map(function (c) { return { t: parseISO(c.d).getTime(), y: isPct ? c.gapPct : c.gap, d: c.d }; }) }];
      legend = [{ name: isPct ? t('legend_gap_pct') : t('legend_gap'), color: color }];
      hoverRows = commonWin.map(function (c) { return { t: parseISO(c.d).getTime(), d: c.d, et: c.et, bcc: c.bcc, gap: c.gap, gapPct: c.gapPct }; });
    }
    if (legendEl) {
      legendEl.innerHTML = legend.map(function (l) {
        return '<span><i style="background:' + l.color + '"></i>' + esc(l.name) + '</span>';
      }).join('');
    }

    const allPts = series.reduce(function (acc, s) { return acc.concat(s.pts); }, []);
    if (!allPts.length) {
      host.innerHTML = '<div class="loading-box">' + esc(t('chart_nodata_period')) + '</div>';
      if (subEl) subEl.textContent = '';
      return;
    }
    const firstIso = hoverRows[0].d, lastIso = hoverRows[hoverRows.length - 1].d;
    if (subEl) subEl.textContent = shortDate(firstIso, true) + ' – ' + shortDate(lastIso, true) + ' · ' + t('chart_dates', { n: hoverRows.length });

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
    nice.ticks.forEach(function (tk) {
      const y = Y(tk).toFixed(1);
      grid += '<line x1="' + PL + '" y1="' + y + '" x2="' + (W - PR) + '" y2="' + y + '" stroke="' + pal.grid + '" stroke-width="1"/>';
      grid += '<text x="' + (PL - 6) + '" y="' + (Number(y) + 3.2).toFixed(1) + '" text-anchor="end" fill="' + pal.axis + '" font-size="9.5">' + fmt(tk, yDec) + '</text>';
    });
    if (yMin < 0 && yMax > 0) {
      grid += '<line x1="' + PL + '" y1="' + Y(0).toFixed(1) + '" x2="' + (W - PR) + '" y2="' + Y(0).toFixed(1) + '" stroke="' + pal.zero + '" stroke-width="1" stroke-dasharray="3 3"/>';
    }
    grid += '<line x1="' + PL + '" y1="' + (H - PB) + '" x2="' + (W - PR) + '" y2="' + (H - PB) + '" stroke="' + pal.grid + '" stroke-width="1"/>';
    [0, 1, 2].forEach(function (i) {
      const tk = start + ((end - start) * i) / 2;
      const dt = new Date(tk);
      const iso = dt.getFullYear() + '-' + String(dt.getMonth() + 1).padStart(2, '0') + '-' + String(dt.getDate()).padStart(2, '0');
      const anchor = i === 0 ? 'start' : i === 1 ? 'middle' : 'end';
      const x = i === 0 ? PL : i === 1 ? PL + (W - PL - PR) / 2 : W - PR;
      grid += '<text x="' + x + '" y="' + (H - 8) + '" text-anchor="' + anchor + '" fill="' + pal.axis + '" font-size="9.5">' + shortDate(iso) + '</text>';
    });

    let defs = '', paths = '';
    series.forEach(function (s, si) {
      if (!s.pts.length) return;
      // Separar en segmentos: si falta un día calendario entre dos puntos, la línea se corta (no se interpola).
      const segs = [];
      let curSeg = [];
      for (let i = 0; i < s.pts.length; i++) {
        if (i > 0 && (s.pts[i].t - s.pts[i - 1].t) > 1.5 * DAYS_MS) {
          if (curSeg.length) segs.push(curSeg);
          curSeg = [];
        }
        curSeg.push(s.pts[i]);
      }
      if (curSeg.length) segs.push(curSeg);
      function xy(p) { return X(p.t).toFixed(1) + ',' + Y(p.y).toFixed(1); }
      if (s.fill) {
        defs += '<linearGradient id="g' + si + '" x1="0" y1="0" x2="0" y2="1">' +
          '<stop offset="0" stop-color="' + s.color + '" stop-opacity=".34"/>' +
          '<stop offset="1" stop-color="' + s.color + '" stop-opacity="0"/></linearGradient>';
        const baseY = (H - PB).toFixed(1);
        segs.forEach(function (seg) {
          if (seg.length < 2) return;
          const dSeg = 'M' + seg.map(xy).join(' L');
          const first = seg[0], last = seg[seg.length - 1];
          paths += '<path d="' + dSeg + ' L' + X(last.t).toFixed(1) + ',' + baseY + ' L' + X(first.t).toFixed(1) + ',' + baseY + ' Z" fill="url(#g' + si + ')"/>';
        });
      }
      let dLine = '';
      segs.forEach(function (seg) {
        if (seg.length < 2) return;
        dLine += (dLine ? ' ' : '') + 'M' + seg.map(xy).join(' L');
      });
      if (dLine) {
        paths += '<path d="' + dLine + '" fill="none" stroke="' + s.color + '" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/>';
      }
      segs.forEach(function (seg) {
        if (seg.length === 1) {
          const p = seg[0];
          paths += '<circle cx="' + X(p.t).toFixed(1) + '" cy="' + Y(p.y).toFixed(1) + '" r="3.2" fill="' + s.color + '" stroke="' + pal.dot + '" stroke-width="1.5"/>';
        }
      });
      const last = s.pts[s.pts.length - 1];
      paths += '<circle cx="' + X(last.t).toFixed(1) + '" cy="' + Y(last.y).toFixed(1) + '" r="3.2" fill="' + s.color + '" stroke="' + pal.dot + '" stroke-width="1.5"/>';
    });

    const hoverSvg = '<line id="chHover" x1="0" y1="' + PT + '" x2="0" y2="' + (H - PB) + '" stroke="' + pal.axis + '" stroke-width="1" stroke-dasharray="3 3" visibility="hidden"/>' +
      '<rect id="chHit" x="' + PL + '" y="' + PT + '" width="' + (W - PL - PR) + '" height="' + (H - PT - PB) + '" fill="transparent"/>';

    host.innerHTML = '<svg viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="' + esc(t('chart_aria', { cur: cur, mode: modeLabels[mode] })) + '">' +
      '<defs>' + defs + '</defs>' + grid + paths + hoverSvg + '</svg>';

    const svg = host.querySelector('svg');
    const tip = $('chartTip');
    if (!svg || !tip) return;
    const hoverEl = svg.querySelector('#chHover');

    function tipHtml(r) {
      let h = '<div class="t-d">' + shortDate(r.d, true) + '</div>';
      if (mode === 'levels') {
        const rowEt = r.et != null ? '<div class="t-row"><i style="background:' + pal.et + '"></i>' + esc(t('src_et_name')) + ': <b>' + fmt(r.et) + '</b></div>' : '';
        const rowBcc = r.bcc != null ? '<div class="t-row"><i style="background:' + pal.bcc + '"></i>' + esc(t('src_bcc_name')) + ': <b>' + fmt(r.bcc) + '</b></div>' : '';
        h += primaryKey() === 'et' ? rowEt + rowBcc : rowBcc + rowEt;
        if (r.gap != null) h += '<div class="t-row"><i style="background:' + pal.axis + '"></i>' + esc(t('tip_gap_short')) + ': <b>' + fmt(r.gap) + ' CUP</b> (' + fmt(r.gapPct, 1) + ' %)</div>';
      } else if (mode === 'gap') {
        h += '<div class="t-row"><i style="background:' + pal.et + '"></i>' + esc(t('tip_gap_short')) + ': <b>' + fmt(r.gap) + ' CUP</b> (' + fmt(r.gapPct, 1) + ' %)</div>';
        h += '<div class="t-row" style="color:' + pal.muted + '">' + esc(t('tip_et_short')) + ' ' + fmt(r.et) + ' · BCC ' + fmt(r.bcc) + '</div>';
      } else {
        h += '<div class="t-row"><i style="background:' + pal.gap + '"></i>' + esc(t('tip_gap_short')) + ': <b>' + fmt(r.gapPct, 2) + ' %</b></div>';
        h += '<div class="t-row" style="color:' + pal.muted + '">' + fmt(r.gap) + ' CUP · ' + esc(t('tip_et_short')) + ' ' + fmt(r.et) + ' · BCC ' + fmt(r.bcc) + '</div>';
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
        dates: {
          USD: a.USD.latestEt ? a.USD.latestEt.d : null,
          EUR: a.EUR.latestEt ? a.EUR.latestEt.d : null
        }
      };
    }
    return {
      USD: a.USD.latestBcc ? a.USD.latestBcc.es : null,
      EUR: a.EUR.latestBcc ? a.EUR.latestBcc.es : null,
      dates: {
        USD: a.USD.latestBcc ? a.USD.latestBcc.d : null,
        EUR: a.EUR.latestBcc ? a.EUR.latestBcc.d : null
      }
    };
  }

  function involvedCurrencies(from, to) {
    const out = [];
    if (from !== 'CUP' && CURS.indexOf(from) >= 0) out.push(from);
    if (to !== 'CUP' && to !== from && CURS.indexOf(to) >= 0) out.push(to);
    return out;
  }

  function rateLabelFor(rates, involved) {
    if (!rates || !rates.dates || !involved.length) return '';
    const ds = involved.map(function (c) { return rates.dates[c]; }).filter(Boolean);
    if (!ds.length) return '';
    const uniq = ds.filter(function (d, i) { return ds.indexOf(d) === i; });
    if (uniq.length === 1) return t('conv_data_from', { date: shortDate(uniq[0]) });
    return t('conv_data_from_multi', { d1: shortDate(uniq[0]), d2: shortDate(uniq[1]) });
  }

  function shortDatesList(ds) {
    const uniq = ds.filter(Boolean).filter(function (d, i, a) { return a.indexOf(d) === i; });
    return uniq.length ? uniq.map(function (d) { return shortDate(d); }).join(' / ') : '—';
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
    if (from === to) return { value: amount, rate: t('conv_same') };
    if (to === 'CUP') {
      if (rates[from] == null) return null;
      return { value: amount * rates[from], rate: t('conv_rate_to_cup', { from: from, rate: fmtRate(rates[from]) }) };
    }
    if (from === 'CUP') {
      if (rates[to] == null) return null;
      return { value: amount / rates[to], rate: t('conv_rate_from_cup', { to: to, rate: fmtRate(rates[to]) }) };
    }
    if (rates[from] == null || rates[to] == null) return null;
    return {
      value: (amount * rates[from]) / rates[to],
      rate: t('conv_rate_cross', { from: from, to: to, r1: fmtRate(rates[from]), r2: fmtRate(rates[to]) })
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
      box.innerHTML = '<div class="conv-empty">' + esc(t('conv_empty_nodata')) + '</div>';
      return;
    }
    const from = state.conv.from, to = state.conv.to;
    const amount = parsedAmount();
    if (amount == null) {
      box.innerHTML = '<div class="conv-empty">' + esc(t('conv_empty_amount')) + '</div>';
      return;
    }
    const etRates = sourceRates('et');
    const bccRates = sourceRates('bcc');
    const rEt = convert(amount, from, to, etRates);
    const rBcc = convert(amount, from, to, bccRates);
    const pk = primaryKey();
    const involved = involvedCurrencies(from, to);
    function line(res, rates, name, color, key) {
      const pill = key === pk ? ' <span class="pill">' + esc(t('primary_pill')) + '</span>' : '';
      if (!res) {
        return '<div class="conv-result"><span class="src-dot" style="background:' + color + '"></span>' +
          '<div class="r-main"><div class="r-src">' + esc(name) + pill + '</div><div class="r-val">—</div>' +
          '<div class="r-rate">' + esc(t('conv_nodata_line')) + '</div></div></div>';
      }
      const dl = rateLabelFor(rates, involved);
      return '<div class="conv-result"><span class="src-dot" style="background:' + color + '"></span>' +
        '<div class="r-main"><div class="r-src">' + esc(name) + pill + '</div>' +
        '<div class="r-val">' + fmtAdaptive(res.value, to) + '<small>' + to + '</small></div>' +
        '<div class="r-rate">' + esc(res.rate) + (dl ? ' · ' + esc(dl) : '') + '</div></div></div>';
    }
    let diffLabel = t('conv_diff');
    let diff;
    if (rEt && rBcc) {
      if (!involved.length) {
        diff = '<b>' + fmtAdaptive(Math.abs(rEt.value - rBcc.value), to) + ' ' + to + '</b>';
      } else {
        const etDates = involved.map(function (c) { return etRates.dates[c]; });
        const bccDates = involved.map(function (c) { return bccRates.dates[c]; });
        const allDates = etDates.concat(bccDates);
        const sameDate = allDates.length === involved.length * 2 && allDates.every(function (d) { return d && d === allDates[0]; });
        if (sameDate) {
          diff = '<b>' + fmtAdaptive(Math.abs(rEt.value - rBcc.value), to) + ' ' + to + '</b>';
          diffLabel += ' · ' + shortDate(allDates[0]);
        } else {
          // No se compara si las tasas de las dos fuentes no son de la misma fecha.
          diff = '<b>—</b>';
          diffLabel = t('conv_diff_diffdates', { et: shortDatesList(etDates), bcc: shortDatesList(bccDates) });
        }
      }
    } else diff = '<b>—</b>';
    const etLine = line(rEt, etRates, t('src_et_label'), colors().et, 'et');
    const bccLine = line(rBcc, bccRates, t('src_bcc_line'), colors().bcc, 'bcc');
    box.innerHTML = (pk === 'et' ? etLine + bccLine : bccLine + etLine) +
      '<div class="conv-diff"><span>' + esc(diffLabel) + '</span>' + diff + '</div>';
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
      syncSelects(); renderConverterChips(); updateConverter();
    });
    toEl.addEventListener('change', function () {
      const nv = toEl.value;
      if (nv === state.conv.to) return;
      const old = state.conv.to;
      state.conv.to = nv;
      if (nv === state.conv.from) state.conv.from = old;
      syncSelects(); renderConverterChips(); updateConverter();
    });
    swapEl.addEventListener('click', function () {
      const f = state.conv.from;
      state.conv.from = state.conv.to;
      state.conv.to = f;
      syncSelects(); renderConverterChips(); updateConverter();
    });
    chipsEl.addEventListener('click', function (e) {
      const b = e.target.closest('button[data-amount]');
      if (!b) return;
      state.conv.raw = b.dataset.amount;
      amountEl.value = state.conv.raw;
      renderConverterChips(); updateConverter();
    });
    renderConverterChips();
    updateConverter();
  }

  // ── FUENTES / AJUSTES ────────────────────────────────────────────────────
  function friendlyError(err) {
    if (!err) return '';
    const s = String(err).toLowerCase();
    if (s.indexOf('403') >= 0 || s.indexOf('cloudflare') >= 0 || s.indexOf('captcha') >= 0) return t('err_blocked');
    if (s.indexOf('timeout') >= 0 || s.indexOf('timed out') >= 0 || s.indexOf('tiempo') >= 0) return t('err_timeout');
    if (s.indexOf('connect') >= 0 || s.indexOf('reset') >= 0 || s.indexOf('unreachable') >= 0 || s.indexOf('unknownhost') >= 0 || s.indexOf('unable to resolve') >= 0 || s.indexOf('certificate') >= 0 || s.indexOf('ssl') >= 0) return t('err_offline');
    return t('err_unavailable');
  }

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
        '<div class="src-name">' + esc(name) + '</div>' +
        '<div class="src-info">' + t('src_last', { data: lastDate ? shortDate(lastDate, true) : '—', download: lastSuccess ? fmtSync(lastSuccess) : '—' }) +
        (error ? '<span class="src-error">' + esc(error) + '</span>' : '') +
        (!error && warning ? '<span class="src-warning">' + esc(warning) + '</span>' : '') +
        '</div></div></div>';
    }
    function segRow(label, field, vU, vE, main) {
      return '<tr><td><b>' + esc(label) + '</b>' + (main ? '<span class="pill">' + esc(t('primary_pill')) + '</span>' : '') + '<br><span style="color:var(--faint)">' + field + '</span></td>' +
        '<td class="num">' + (vU != null ? fmt(vU) : '—') + '</td>' +
        '<td class="num">' + (vE != null ? fmt(vE) : '—') + '</td></tr>';
    }
    const attempt = t('src_attempt', { date: s.lastAttempt ? fmtSync(s.lastAttempt) : '—', status: statusLabel(s.status) });
    el.innerHTML =
      settingsCardHtml() +
      primarySelectorHtml('fuentesPrimarySeg') +
      '<div class="card">' +
        '<div class="card-title">' + esc(t('status_card_title')) + '</div>' +
        srcRow(t('et_source_name'), colors().et, s.etLastSuccess, s.etLastDate, friendlyError(s.etError), s.etWarning ? t('et_page_warning') : null) +
        srcRow(t('bcc_source_name'), colors().bcc, s.bccLastSuccess, s.bccLastDate, friendlyError(s.bccError)) +
        '<div class="src-attempt">' + esc(attempt) +
          (s.lastSuccess ? '<br>' + esc(t('src_last_success', { date: fmtSync(s.lastSuccess) })) : '') + '</div>' +
        '<button class="btn" id="btnSyncFuentes" type="button" style="margin-top:12px"' + (state.syncing ? ' disabled' : '') + '>' +
          esc(state.syncing ? t('updating_now') : t('update_now')) + '</button>' +
      '</div>' +
      '<details class="card prose fold"><summary>' + esc(t('fold_about_title')) + chevronSvg() + '</summary><div class="fold-body">' +
        '<p>' + t('about_et') + '</p>' +
        '<p>' + t('about_bcc') + '</p>' +
        '<table class="seg-table"><thead><tr><th>' + esc(t('table_segment')) + '</th><th class="num">' + esc(t('table_usd_today')) + '</th><th class="num">' + esc(t('table_eur_today')) + '</th></tr></thead><tbody>' +
          segRow(t('seg1'), 'tasaOficial', bU ? bU.of : null, bE ? bE.of : null, false) +
          segRow(t('seg2'), 'tasaPublica', bU ? bU.pu : null, bE ? bE.pu : null, false) +
          segRow(t('seg3'), 'tasaEspecial', bU ? bU.es : null, bE ? bE.es : null, true) +
        '</tbody></table>' +
        '<p style="margin-top:8px">' + t('about_gap') + '</p>' +
        '<p>' + t('about_primary', { name: sourceLabel(primaryKey()) }) + '</p>' +
      '</div></details>' +
      '<details class="card prose fold"><summary>' + esc(t('fold_license_title')) + chevronSvg() + '</summary><div class="fold-body">' +
        '<p>' + t('lic_et') + '</p>' +
        '<p>' + t('lic_bcc') + '</p>' +
        '<p>' + t('lic_hist') + '</p>' +
        '<p>' + t('lic_footer', { ver: esc(d.appVersion || '0.6') }) + '</p>' +
      '</div></details>';
  }

  // ── COMPARTIR ─────────────────────────────────────────────────────────────
  function buildShareText() {
    const d = state.data, a = state.analysis;
    if (!d || !a) return 'Cambio Hoy';
    const lines = [t('share_header', { date: shortDate(d.todayHavana, true) })];
    const pk = primaryKey(), sk = secondaryKey();
    for (const cur of CURS) {
      const x = a[cur];
      if (!x.latestEt && !x.latestBcc) continue;
      const parts = [];
      const pv = srcVal(x, pk), sv = srcVal(x, sk);
      const pDate = srcDate(x, pk), sDate = srcDate(x, sk);
      if (pv != null) parts.push(t('share_line_value', { src: sourceShort(pk), v: fmt(pv), date: pDate ? shortDate(pDate) : '—' }));
      if (sv != null) parts.push(t('share_line_value', { src: sourceShort(sk), v: fmt(sv), date: sDate ? shortDate(sDate) : '—' }));
      if (x.lc) parts.push(t('share_line_gap', { gap: fmt(x.lc.gap), pct: fmt(x.lc.gapPct, 1), date: shortDate(x.lc.d) }));
      else parts.push(t('share_line_nogap'));
      const pchg = srcChange(x, pk);
      if (pchg != null) {
        const prevD = pk === 'et' ? (x.prevEt ? x.prevEt.d : null) : (x.prevBcc ? x.prevBcc.d : null);
        parts.push(t('share_line_var', { src: sourceShort(pk), v: signed(pchg), date: prevD ? shortDate(prevD) : '—' }));
      }
      lines.push(cur + ': ' + parts.join(' | '));
    }
    lines.push(t('share_attribution'));
    return lines.join('\n');
  }

  function shareSummary() {
    const text = buildShareText();
    if (window.CambioNative && typeof window.CambioNative.share === 'function') {
      window.CambioNative.share(text, t('share_subject'));
      return;
    }
    if (navigator.share) {
      navigator.share({ title: 'Cambio Hoy', text: text }).catch(function () {});
      return;
    }
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(function () { toast(t('toast_copied')); }).catch(function () { toast(t('toast_share_fail')); });
    } else {
      toast(t('toast_share_fail'));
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

  // ── acciones de preferencias ──────────────────────────────────────────────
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
    toast(t(v === 'bcc' ? 'toast_primary_bcc' : 'toast_primary_et'));
  }
  function chooseTheme(mode) {
    mode = (mode === 'light' || mode === 'dark') ? mode : 'system';
    if (!state.data) return;
    if (window.CambioNative && typeof window.CambioNative.setTheme === 'function') {
      try { window.CambioNative.setTheme(mode); } catch (e) {}
    } else {
      try { localStorage.setItem('cambiohoy_theme', mode); } catch (e) {}
    }
    if (!state.data.prefs) state.data.prefs = {};
    state.data.prefs.theme = mode;
    applyTheme();
    renderAll();
  }
  function chooseLang(lang) {
    lang = lang === 'en' ? 'en' : 'es';
    if (!state.data) return;
    if (window.CambioNative && typeof window.CambioNative.setLang === 'function') {
      try { window.CambioNative.setLang(lang); } catch (e) {}
    } else {
      try { localStorage.setItem('cambiohoy_lang', lang); } catch (e) {}
    }
    if (!state.data.prefs) state.data.prefs = {};
    state.data.prefs.lang = lang;
    applyStaticI18n();
    renderAll();
    toast(t('toast_lang'));
  }

  // ── UI general ────────────────────────────────────────────────────────────
  function toast(msg) {
    const el = $('toast');
    if (!el) return;
    el.textContent = msg;
    el.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { el.classList.remove('show'); }, 2600);
  }

  function renderAll() {
    applyStaticI18n();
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
    for (const x of tabs) x.classList.toggle('active', x.id === 'tab-' + tab);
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
      if (prim) { choosePrimary(prim.dataset.setPrimary); return; }
      const th = e.target.closest('[data-set-theme]');
      if (th) { chooseTheme(th.dataset.setTheme); return; }
      const lg = e.target.closest('[data-set-lang]');
      if (lg) { chooseLang(lg.dataset.setLang); }
    });
    const banner = $('banner');
    if (banner) banner.addEventListener('click', function (e) {
      if (e.target.closest('[data-banner-retry]')) syncNow();
    });
    const modal = $('primaryModal');
    if (modal) modal.addEventListener('click', function (e) {
      const b = e.target.closest('[data-primary-choice]');
      if (b) choosePrimary(b.dataset.primaryChoice);
    });
    initConverter();
    initSystemThemeListener();
    applyTheme();
    applyStaticI18n();
    loadData();
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
