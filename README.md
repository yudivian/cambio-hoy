# Cambio Hoy

App Android sencilla para consultar el cambio de **USD** y **EUR** frente al **CUP** con dos fuentes:

- **El Toque (TRMI)**: mediana del mercado informal publicada en `eltoque.com/tasas-de-cambio-cuba`. La app guarda únicamente el valor publicado en esa página oficial el día que se captura; no usa el gráfico ni otras series derivadas.
- **Banco Central de Cuba**: API pública de tasas históricas; se guardan los tres segmentos y se usa el **Segmento III** (`tasaEspecial`, «Población y FGNE») como la tasa comparable del BCC.
- **Referencia principal elegible**: al abrir por primera vez la app pide escoger entre **El Toque (TRMI)** y **BCC Segmento III**. La elección se guarda en preferencias y cambia el valor grande, la lectura, el orden del conversor, las estadísticas del gráfico, el resumen para compartir y los widgets. La otra fuente queda como secundaria y ambas se usan para la brecha.

Todo corre en el teléfono (sin backend remoto ni cuentas): SQLite local, sincronización diaria con recuperación de días perdidos, interfaz web empaquetada en el APK y widgets.

## Descargar

APK de prueba (firma debug, Android 8+): **[CambioHoy-1.0.apk](https://github.com/yudivian/cambio-hoy/releases/download/v1.0/CambioHoy-1.0.apk)** (release [v1.0](https://github.com/yudivian/cambio-hoy/releases/tag/v1.0)) o en [`dist/CambioHoy-1.0.apk`](dist/CambioHoy-1.0.apk).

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
- **El Toque (única fuente: su página oficial)**:
  - se lee el JSON-LD `Dataset` de `eltoque.com/tasas-de-cambio-cuba` (con `User-Agent` de navegador móvil; Cloudflare devuelve 403 a User-Agents no-navegador) y se guarda el TRMI de USD/CUP y EUR/CUP con la fecha de `dateModified` en hora de La Habana.
  - **no se usa la API del gráfico (`api.cubanomic.com`) ni ninguna estimación, interpolación o serie sustituta**: el gráfico revisa sus medianas diarias y puede no coincidir con el valor publicado en la página.
  - el histórico de El Toque se construye **solo** con valores reales publicados por elToque: los capturados de la página oficial cada día (`src=page`) y, para fechas anteriores, la serie real publicada importada del informe (`src=archive`). Los días sin dato real quedan vacíos (huecos): no se rellenan; las líneas del gráfico se cortan en los huecos y las variaciones indican contra qué fecha se comparan.
  - si la página de El Toque falla, El Toque queda como no actualizado (`partial`/`error`), se conserva el último dato publicado y se reintenta; no se marca «Al día» ni se inventa el valor de hoy.
  - la migración v3 borra todas las filas de El Toque que no procedan de la página (`src != 'page'`) y fuerza una sincronización.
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
    Sources.java           parsers de El Toque (página oficial) y BCC
    Db.java                SQLite (et, bcc, meta)
    DataJson.java          JSON para la interfaz
    WidgetUpdater.java     widgets verticales 2×2 + providers (CambioWidget, CambioWidgetUsd/Eur)
    Prefs.java             preferencia de referencia principal (et/bcc)
tools/build_apk.sh         copia web/ a assets y compila el APK debug
dist/CambioHoy-1.0.apk     APK generado
test/                      fixtures reales del 14 dic 2026 + mock server + generador de fixture
```

## Compilar

Requiere JDK 21 con `javac` (se usa `~/.jdks/temurin-21`), Android SDK en `~/Android/Sdk` con `platforms;android-35` y `build-tools;35.0.0`, y Gradle 8.13 en `~/.gradle-dist/gradle-8.13` (el mismo toolchain de `mininvox`). El proyecto no tiene dependencias externas: compila con `--offline`.

```bash
bash tools/build_apk.sh
# → dist/CambioHoy-1.0.apk
```

Instalar en el móvil (con depuración USB):

```bash
adb install -r dist/CambioHoy-1.0.apk
```

La firma es la debug de `~/.android/debug.keystore`; para reinstalar encima tiene que ser la misma firma.

## Probar la interfaz web sin teléfono

```bash
python3 test/make_fixture.py      # genera test/fixtures/api_data.json desde los fixtures
python3 test/mock_server.py       # http://127.0.0.1:8766
```

El servidor sirve `web/` y `/api/data` con el fixture. En el APK, `/api/data` se sirve desde SQLite.

## Notas y límites conocidos

- El Toque está detrás de Cloudflare: si se bloquea o cambia su HTML, la app no inventa ni sustituye el valor de hoy; conserva el último dato real publicado, marca la fuente como no actualizada y reintenta. Sin acceso a `eltoque.com` (p. ej. red móvil sin VPN) no habrá valor nuevo de El Toque ese día: quedará un hueco.
- Los errores visibles son cortos («Sin conexión», «No disponible»); el detalle técnico queda en logcat (tag `CambioHoy`) y no se muestra en la interfaz.
- El histórico de El Toque en la app son capturas reales de la página oficial (no el gráfico, que revisa valores y difiere de la página en algunas fechas).
- Los widgets muestran únicamente valores de la misma fecha real (última fecha con dato publicado por ambas fuentes), con la fuente de cada valor, la fecha del dato y la hora del último intento; si falta la fecha de hoy o hubo error, el pie lo marca en ámbar con `⚠`.

## Licencia

[MIT](LICENSE) © 2026 Yudivián Almeida Cruz.

Los datos de tasas pertenecen a sus fuentes: elTOQUE (CC BY 4.0) y Banco Central de Cuba.
