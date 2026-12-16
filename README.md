# Cambio Hoy

App Android sencilla para consultar el cambio de **USD** y **EUR** frente al **CUP** con dos fuentes:

- **El Toque (TRMI)**: mediana del mercado informal publicada en `eltoque.com/tasas-de-cambio-cuba` (valor del día) y su serie histórica oficial TRMI (buckets 07:00–07:00, que coincide con lo publicado en la página) para rellenar hacia atrás los días que falten. No se usan medianas en curso ni interpolaciones.
- **Banco Central de Cuba**: API pública de tasas históricas; se guardan los tres segmentos y se usa el **Segmento III** (`tasaEspecial`, «Población y FGNE») como la tasa comparable del BCC.
- **Referencia principal elegible**: al abrir por primera vez la app pide escoger entre **El Toque (TRMI)** y **BCC Segmento III**. La elección se guarda en preferencias y cambia el valor grande, la lectura, el orden del conversor, las estadísticas del gráfico, el resumen para compartir y los widgets. La otra fuente queda como secundaria y ambas se usan para la brecha.

Todo corre en el teléfono (sin backend remoto ni cuentas): SQLite local, sincronización diaria con recuperación de días perdidos, interfaz web empaquetada en el APK y widgets.

## Descargar

APK de prueba (firma debug, Android 8+): **[CambioHoy-1.4.apk](https://github.com/yudivian/cambio-hoy/releases/download/v1.4/CambioHoy-1.4.apk)** (release [v1.4](https://github.com/yudivian/cambio-hoy/releases/tag/v1.4)) o en [`dist/CambioHoy-1.4.apk`](dist/CambioHoy-1.4.apk).

Para instalarlo en el teléfono: permite instalar apps desconocidas para Archivos/Chrome y abre el APK descargado.

## Funciones del MVP

- **Estado de actualización veraz**: `ok` solo si el BCC respondió y El Toque tiene el valor real del día y su serie histórica oficial (de su página o de la serie histórica TRMI, con aviso en Fuentes si la página no respondió); si falla El Toque, la app muestra el error concreto y la fecha real del último dato publicado.
- **Hoy**: selector de referencia principal y tarjetas USD y EUR con la fuente principal en grande, la secundaria, brecha (CUP y %), variación con «vs fecha» si el dato anterior no es del día anterior y «Lectura» plegable (desplegable) generada por reglas.
- **Gráfico**: USD/EUR, modos Niveles / Brecha / Brecha % y periodos 1M / 3M / 6M / 1A, con tooltip y estadísticas de 7 y 30 días de la fuente principal.
- **Conversor**: CUP ↔ USD/EUR con El Toque y BCC lado a lado, cada resultado con la fecha de su tasa; la diferencia entre fuentes solo se muestra si ambas tasas son de la misma fecha (si no, «Diferencia no disponible: fechas distintas»). La cifra está dentro de un campo editable con lápiz y ayuda visual, y el botón de invertir usa flechas verde (sube) y roja (baja).
- **Fuentes / Ajustes**: tema **Sistema / Claro / Oscuro**, idioma **Español / English**, referencia principal, estado de sincronización por fuente y secciones plegables con la explicación de segmentos del BCC, licencia CC BY 4.0 de elTOQUE y enlaces. El tema y el idioma se guardan en preferencias; la interfaz y los widgets se traducen (los nombres del selector de widgets siguen el idioma del sistema).
- **Compartir**: resumen del día como texto para WhatsApp/Telegram; cada valor lleva su fuente y su fecha, la variación indica contra qué fecha se compara y la brecha solo aparece con la fecha de la última fecha común (o «— (sin fecha común)»).
- **Colores de variación**: sube = verde, baja = rojo, sin cambios = gris, en tarjetas, gráfico, conversor y widgets.
- **Widgets**: verticales 2×2 reales (con fondo semitransparente): «Dólar y euro» y los individuales «Dólar» y «Euro». Cada valor muestra su propia fuente y su propia fecha: valor principal con `CUP · fecha`, otra fuente con su valor y fecha y pie «Actualizado · {hora}» (solo hora del último intento; sin fecha general) con ⚠ si la sincronización no quedó ok o falta el dato de hoy en alguna fuente. El widget individual muestra la fecha del valor principal en una línea propia («Dato del {fecha}»). **No muestran brecha**: la brecha solo se muestra en la app (tarjetas, gráfico, conversor y resumen). Incluyen descripción y vista previa en el selector de widgets; todo el widget abre la app.

## Sincronización

- **JobScheduler persistente** (independiente de abrir la app): despierta cada 12 h (flex 4 h), exige red, sobrevive reinicios y actualizaciones (`BootReceiver` re-arma el job tras `BOOT_COMPLETED` y `MY_PACKAGE_REPLACED`). `SyncJobService` solo descarga si los datos están viejos (nuevo día en La Habana o falta el dato de hoy), así que se actualiza al menos una vez al día en cuanto haya internet.
- **Reintentos sin tope**: si falla la red/servidor o falta la publicación del día, queda programado un job pendiente con restricción de red que se ejecuta en cuanto vuelva internet; con red pero fallando espera 15 min, 30 min, 1 h y luego cada 2 h (1 h si solo falta la publicación de hoy). No se rinde tras unos intentos; al completar el día cancela los reintentos y reinicia el contador.
- Abrir la app o pulsar ↻ son solo disparadores extra: no son necesarios para la actualización automática.
- En Xiaomi/HyperOS conviene dejar Cambio Hoy con batería **sin restricciones** y autoarranque permitido: MIUI puede retrasar jobs en segundo plano si la app está restringida.
- **BCC**: se descarga el histórico completo de USD y EUR (~25 KB por moneda) y se hace upsert por `(fecha, moneda)`.
- **El Toque (solo valores reales publicados por elToque)**:
  - **valor del día:** JSON-LD `Dataset` de `eltoque.com/tasas-de-cambio-cuba` (con `User-Agent` de navegador móvil; Cloudflare devuelve 403 a User-Agents no-navegador); se guarda el TRMI de USD/CUP y EUR/CUP con la fecha de `dateModified` en hora de La Habana (`src=page`).
  - **relleno hacia atrás de días faltantes:** serie histórica oficial TRMI `https://api.cubanomic.com/api/v1/x-rates-by-date-range-history?trmi=true&cur=USD|ECU&token=…&date_from=2025-12-19&date_to=hoy` (bucket 07:00–07:00). Se verificó que coincide exactamente con el TRMI publicado: 311/311 fechas del informe y las capturas de página del 14 y 16 dic. Solo inserta fechas que no existan (`src=history`); nunca pisa valores ya guardados. No se usa la variante `x-rates-all-days-stats-by-currency` (v2), cuyas medianas se recalculan y difieren de la página.
  - si la página falla pero la serie histórica oficial trae el día de hoy, la app usa ese valor real (idéntico al publicado), queda `ok` y muestra un aviso en Fuentes; si ninguna de las dos trae hoy, queda `partial`/`error`, conserva el último dato real y reintenta. Nunca se marca «Al día» con un valor que no sea el publicado.
  - los días que no existan en ninguna de las dos fuentes oficiales quedan vacíos; no se interpolan. Las variaciones indican «vs fecha» si el dato anterior no es el día anterior.
  - las migraciones v2/v3 borran cualquier fila de El Toque que no proceda de la página o de la serie real (`page`/`history`/`archive`).
- La brecha solo se calcula en fechas con ambos datos y se muestra en la app con la fecha de la última fecha común (en las tarjetas: «Brecha al {fecha}»); nunca se mezclan valores de fechas distintas ni se imputan días sin publicación. Los widgets no muestran brecha y la diferencia del conversor solo se muestra si las dos tasas son de la misma fecha.

## Estructura

```text
web/                       interfaz (HTML/CSS/JS, sin dependencias)
android/                   proyecto Gradle (Java puro, sin AndroidX)
  app/src/main/java/cu/cambiohoy/app/
    MainActivity.java      WebView + interceptor de assets y /api/data + puente JS
    SyncEngine.java        descarga, parseo, upsert y estado de sincronización
    SyncScheduler.java     JobScheduler (periódico 12 h, inmediato, reintentos sin tope)
    BootReceiver.java      re-arma el job tras reinicio o actualización de la app
    SyncJobService.java    JobService que ejecuta SyncEngine
    Sources.java           parsers de El Toque (página oficial) y BCC
    Db.java                SQLite (et, bcc, meta)
    DataJson.java          JSON para la interfaz
    WidgetUpdater.java     widgets verticales 2×2 + providers (CambioWidget, CambioWidgetUsd/Eur)
    Prefs.java             preferencia de referencia principal (et/bcc)
tools/build_apk.sh         copia web/ a assets y compila el APK debug
dist/CambioHoy-1.4.apk     APK generado
test/                      fixtures reales del 14 dic 2026 + mock server + generador de fixture
```

## Compilar

Requiere JDK 21 con `javac` (se usa `~/.jdks/temurin-21`), Android SDK en `~/Android/Sdk` con `platforms;android-35` y `build-tools;35.0.0`, y Gradle 8.13 en `~/.gradle-dist/gradle-8.13` (el mismo toolchain de `mininvox`). El proyecto no tiene dependencias externas: compila con `--offline`.

```bash
bash tools/build_apk.sh
# → dist/CambioHoy-1.4.apk
```

Instalar en el móvil (con depuración USB):

```bash
adb install -r dist/CambioHoy-1.4.apk
```

La firma es la debug de `~/.android/debug.keystore`; para reinstalar encima tiene que ser la misma firma.

## Probar la interfaz web sin teléfono

```bash
python3 test/make_fixture.py      # genera test/fixtures/api_data.json desde los fixtures
python3 test/mock_server.py       # http://127.0.0.1:8766
```

El servidor sirve `web/` y `/api/data` con el fixture. En el APK, `/api/data` se sirve desde SQLite.

## Notas y límites conocidos

- El Toque está detrás de Cloudflare: si se bloquea o cambia su HTML, la app puede usar la serie histórica oficial TRMI (mismo TRMI publicado, con aviso en Fuentes) para el valor del día y rellenar los días faltantes; si tampoco puede acceder a esa API (p. ej. red móvil sin VPN), conserva el último dato real, marca la fuente como no actualizada y reintenta. Nunca inventa ni sustituye valores.
- Los errores visibles son cortos («Sin conexión», «No disponible»); el detalle técnico queda en logcat (tag `CambioHoy`) y no se muestra en la interfaz.
- El histórico de El Toque combina capturas de la página oficial (`src=page`) con la serie histórica oficial TRMI (`src=history`), verificada idéntica a la página y al informe; no se usa la serie del gráfico que recalcula medianas (`x-rates-all-days-stats-by-currency`).
- Los widgets muestran cada valor con su propia fuente y su propia fecha: el valor principal con la fecha de su último dato real, la otra fuente con su fecha y al pie «Actualizado · {hora}» (solo hora, sin fecha general) del último intento, en ámbar con `⚠` si la sincronización no quedó ok o falta el dato de hoy en alguna fuente. No muestran brecha: la brecha es solo de la app y corresponde a la última fecha con datos de ambas fuentes, indicada como «Brecha al {fecha}». Si no hay fecha común, la app muestra «—» y «Sin fecha común»; nunca se compara un valor de una fecha con otro de otra.

## Licencia

[MIT](LICENSE) © 2026 Yudivián Almeida Cruz.

Los datos de tasas pertenecen a sus fuentes: elTOQUE (CC BY 4.0) y Banco Central de Cuba.
