#!/usr/bin/env bash
# Construye el APK de Cambio Hoy: copia web/ a assets y compila con Gradle.
set -euo pipefail
cd "$(dirname "$0")/.."

A=android/app/src/main/assets
echo "── copiando interfaz web a assets ──"
rm -rf "$A/web"
mkdir -p "$A/web"
cp -r web/. "$A/web/"
# nada de fixtures ni archivos de prueba dentro del APK
find "$A/web" -name "*.map" -delete

export ANDROID_HOME="${ANDROID_HOME:-$HOME/Android/Sdk}"
if [ -z "${JAVA_HOME:-}" ]; then
  if [ -x "$HOME/.jdks/temurin-21/bin/javac" ]; then
    export JAVA_HOME="$HOME/.jdks/temurin-21"
  else
    export JAVA_HOME="$(dirname "$(dirname "$(readlink -f "$(command -v javac)")")")"
  fi
fi
GRADLE="${GRADLE:-$HOME/.gradle-dist/gradle-8.13/bin/gradle}"
GRADLE_FLAGS="${GRADLE_FLAGS:---offline}"

echo "── compilando APK (debug) ──"
"$GRADLE" -p android $GRADLE_FLAGS assembleDebug

mkdir -p dist
VERSION=$(sed -n "s/.*versionName '\([^']*\)'.*/\1/p" android/app/build.gradle | head -1)
OUT="dist/CambioHoy-${VERSION}.apk"
cp android/app/build/outputs/apk/debug/app-debug.apk "$OUT"
echo "── listo ──"
ls -lh "$OUT"
sha256sum "$OUT"
