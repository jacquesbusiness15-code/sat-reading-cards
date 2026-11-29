#!/usr/bin/env bash
# Builds the Android APK and puts it in dist/, where the download link serves it.
# The project folder has spaces in its name, which the native Android build does not handle,
# so the build runs in a copy at ~/.cache/sat-reading-build.
set -euo pipefail

here="$(cd "$(dirname "$0")" && pwd)"
build="$HOME/.cache/sat-reading-build"
export JAVA_HOME="$HOME/.local/jdk-17" ANDROID_HOME="$HOME/Android/Sdk" NODE_ENV=production
source "$HOME/.nvm/nvm.sh"

(cd "$here/app" && node scripts/build-content.mjs && npx tsc --noEmit)

mkdir -p "$build"
rsync -a --delete --exclude /android --exclude /.expo "$here/app/" "$build/"
cd "$build"
npx expo prebuild -p android --clean
rm -rf android/app/build
(cd android && ./gradlew assembleRelease)

out="$here/dist/sat-reading-$(date +%Y%m%d-%H%M).apk"
mkdir -p "$here/dist"
cp android/app/build/outputs/apk/release/app-release.apk "$out"
find "$here/dist" -name '*.apk' ! -path "$out" -delete
sha256sum "$out"
