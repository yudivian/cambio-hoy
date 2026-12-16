# Cambio Hoy

App Android sencilla para consultar el cambio de **USD** y **EUR** frente al **CUP** con dos fuentes:

- **El Toque (TRMI)**: mediana del mercado informal publicada en `eltoque.com/tasas-de-cambio-cuba` (valor del día) y serie diaria del gráfico público de elTOQUE (histórico).
- **Banco Central de Cuba**: API pública de tasas históricas; se guardan los tres segmentos y se usa el **Segmento III** (`tasaEspecial`, «Población y FGNE») como la tasa comparable del BCC.
- **Referencia principal elegible**: al abrir por primera vez la app pide escoger entre **El Toque (TRMI)** y **BCC Segmento III**. La elección se guarda en preferencias y cambia el valor grande, la lectura, el orden del conversor, las estadísticas del gráfico, el resumen para compartir y los widgets. La otra fuente queda como secundaria y ambas se usan para la brecha.

Todo corre en el teléfono (sin backend remoto ni cuentas): SQLite local, sincronización diaria con recuperación de días perdidos, interfaz web empaquetada en el APK y widgets.

## Descargar

APK de prueba (firma debug, Android 8+): **[CambioHoy-0.9.apk](https://github.com/yudivian/cambio-hoy/releases/download/v0.9/CambioHoy-0.9.apk)** (release [v0.9](https://github.com/yudivian/cambio-hoy/releases/tag/v0.9)) o en [`dist/CambioHoy-0.9.apk`](dist/CambioHoy-0.9.apk).

Para instalarlo en el teléfono: permite instalar apps desconocidas para Archivos/Chrome y abre el APK descargado.

## Funciones del MVP

- **Estado de actualización veraz**: `ok` solo si El Toque publicó su página del día, bajó su histórico y el BCC respondió; si falla El Toque, la app muestra «No se pudo actualizar El Toque» y la fecha real del último dato publicado.
- **Hoy**: selector de referencia principal y tarjetas USD y EUR con la fuente principal en grande, la secundaria, brecha (CUP y %), variación diaria y «Lectura de hoy» plegable (desplegable) generada por reglas.
- **Gráfico**: USD/EUR, modos Niveles / Brecha / Brecha % y periodos 1M / 3M / 6M / 1A, con tooltip y estadísticas de 7 y 30 días de la fuente principal.
- **Conversor**: CUP ↔ USD/EUR con El Toque y BCC lado a lado y diferencia entre fuentes; la cifra está dentro de un campo editable con lápiz y ayuda visual, y el botón de invertir usa flechas verde (sube) y roja (baja).
- **Fuentes / Ajustes**: tema **Sistema / Claro / Oscuro**, idioma **Español / English**, referencia principal, estado de sincronización por fuente y secciones plegables con la explicación de segmentos del BCC, licencia CC BY 4.0 de elTOQUE y enlaces. El tema y el idioma se guardan en preferencias; la interfaz y los widgets se traducen (los nombres del selector de widgets siguen el idioma del sistema).
- **Compartir**: resumen del día como texto para WhatsApp/Telegram.
- **Colores de variación**: sube = verde, baja = rojo, sin cambios = gris, en tarjetas, gráfico, conversor y widgets.
- **Widgets**: verticales 2×2 reales (110dp mínimos) con fondo semitransparente y solo información del cambio: «Dólar y euro» y los individuales «Dólar» y «Euro». Muestran la fuente principal elegida en grande con su variación diaria, la otra fuente, la brecha con % y al pie la fecha del dato de la fuente principal («Datos del 15 dic») + hora de actualización. Incluyen descripción y vista previa en el selector de widgets; todo el widget abre la app.

## Sincronización

- **JobScheduler persistente** (independiente de abrir la app): despierta cada 12 h (flex 4 h), exige red, sobrevive reinicios y actualizaciones (`BootReceiver` re-arma el job tras `BOOT_COMPLETED` y `MY_PACKAGE_REPLACED`). `SyncJobService` solo descarga si los datos están viejos (nuevo día en La Habana o falta el dato de hoy), así que se actualiza al menos una vez al día en cuanto haya internet.
- **Reintentos sin tope**: si falla la red/servidor o falta la publicación del día, queda programado un job pendiente con restricción de red que se ejecuta en cuanto vuelva internet; con red pero fallando espera 15 min, 30 min, 1 h y luego cada 2 h (1 h si solo falta la publicación de hoy). No se rinde tras unos intentos; al completar el día cancela los reintentos y reinicia el contador.
- Abrir la app o pulsar ↻ son solo disparadores extra: no son necesarios para la actualización automática.
- En Xiaomi/HyperOS conviene dejar Cambio Hoy con batería **sin restricciones** y autoarranque permitido: MIUI puede retrasar jobs en segundo plano si la app está restringida.
- **BCC**: se descarga el histórico completo de USD y EUR (~25 KB por moneda) y se hace upsert por `(fecha, moneda)`.
- **El Toque**:
  - valor del día: JSON-LD `Dataset` de la página principal (con `User-Agent` de navegador móvil; Cloudflare devuelve 403 a User-Agents no-navegador);
  - histórico: `api.cubanomic.com/api/v2/x-rates-all-days-stats-by-currency?trmi=true&x_cur=CUP&cur=USD|ECU&days=N` (ECU = EUR). Con `N = máx(14, días desde el último dato + 10)`, o 400 en la primera sincronización.
  - **el gráfico nunca se usa para el día de hoy ni para fechas futuras** (`fecha >= hoy` en La Habana se descarta): sus filas recientes son medianas en curso/revisables y no son el TRMI publicado. El valor de hoy de El Toque solo se acepta desde la página (JSON-LD).
  - el gráfico solo rellena días **pasados** que falten, y solo si esa fecha no existe aún en la base de datos: los valores guardados no se reescriben con revisiones posteriores del gráfico. Los días que sí se capturaron de la página nunca se pisan.
  - si la página de El Toque falla, El Toque queda como no actualizado hoy (`partial`/`error`), se conserva el último dato publicado y se reintenta; no se marca «Al día» ni se inventa el valor de hoy.
  - la migración v2 borra cualquier fila de hoy/futura procedente del gráfico que hubieran guardado versiones anteriores.
- La brecha solo se calcula en fechas con ambos datos; no se imputan días sin publicación.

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
    Sources.java           parsers de El Toque (página y gráfico) y BCC
    Db.java                SQLite (et, bcc, meta)
    DataJson.java          JSON para la interfaz
    WidgetUpdater.java     widgets verticales 2×2 + providers (CambioWidget, CambioWidgetUsd/Eur)
    Prefs.java             preferencia de referencia principal (et/bcc)
tools/build_apk.sh         copia web/ a assets y compila el APK debug
dist/CambioHoy-0.9.apk     APK generado
test/                      fixtures reales del 14 dic 2026 + mock server + generador de fixture
```

## Compilar

Requiere JDK 21 con `javac` (se usa `~/.jdks/temurin-21`), Android SDK en `~/Android/Sdk` con `platforms;android-35` y `build-tools;35.0.0`, y Gradle 8.13 en `~/.gradle-dist/gradle-8.13` (el mismo toolchain de `mininvox`). El proyecto no tiene dependencias externas: compila con `--offline`.

```bash
bash tools/build_apk.sh
# → dist/CambioHoy-0.9.apk
```

Instalar en el móvil (con depuración USB):

```bash
adb install -r dist/CambioHoy-0.9.apk
```

La firma es la debug de `~/.android/debug.keystore`; para reinstalar encima tiene que ser la misma firma.

## Probar la interfaz web sin teléfono

```bash
python3 test/make_fixture.py      # genera test/fixtures/api_data.json desde los fixtures
python3 test/mock_server.py       # http://127.0.0.1:8766
```

El servidor sirve `web/` y `/api/data` con el fixture. En el APK, `/api/data` se sirve desde SQLite.

## Notas y límites conocidos

- El Toque está detrás de Cloudflare: si se bloquea o cambia su HTML, la app usa el respaldo del gráfico para el valor de hoy; el histórico del gráfico es una API interna no documentada (aislada en `Sources.parseEtHistory`).
- Los errores visibles son cortos («Sin conexión», «No disponible»); el detalle técnico queda en logcat (tag `CambioHoy`) y no se muestra en la interfaz.
- El histórico del gráfico y el Excel «Descargar TRMI» coinciden entre sí, pero difieren levemente de la serie incrustada en `reports/moneda/reporte_correlacion_eltoque_bcc.html` en algunas fechas; la app usa la serie del gráfico/Excel y, para el día sincronizado, el valor de la página.
- En la primera prueba en el móvil hay que verificar el acceso real a `eltoque.com` y `api.cubanomic.com` desde la red del teléfono.

## Licencia

[MIT](LICENSE) © 2026 Yudivián Almeida Cruz.

Los datos de tasas pertenecen a sus fuentes: elTOQUE (CC BY 4.0) y Banco Central de Cuba.
