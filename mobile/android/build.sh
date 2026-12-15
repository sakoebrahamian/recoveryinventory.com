#!/usr/bin/env bash
# Creates an installable local test package. A store signing key is never used.
set -euo pipefail
cd "$(dirname "$0")/.."
: "${ANDROID_HOME:?Set ANDROID_HOME to your Android SDK directory}"
tools="$ANDROID_HOME/build-tools/36.0.0"
platform="$ANDROID_HOME/platforms/android-36/android.jar"
work="$PWD/build/android"
output="$PWD/build/RecoveryInventory-test.apk"
mkdir -p "$work"/{classes,dex}
"$tools/aapt2" compile --dir android/res -o "$work/theme.zip"
"$tools/aapt2" compile --dir build/res -o "$work/images.zip"
"$tools/aapt2" link -I "$platform" --manifest android/AndroidManifest.xml -A build/www \
  -o "$work/base.apk" "$work/theme.zip" "$work/images.zip"
javac -source 8 -target 8 -Xlint:-options -encoding UTF-8 -bootclasspath "$platform:$tools/core-lambda-stubs.jar" -d "$work/classes" android/src/com/recoveryinventory/mobile/*.java
jar cf "$work/classes.jar" -C "$work/classes" .
"$tools/d8" --min-api 30 --lib "$platform" --output "$work/dex" "$work/classes.jar"
(cd "$work/dex"; zip -q -u "$work/base.apk" classes.dex)
"$tools/zipalign" -f -P 16 4 "$work/base.apk" "$work/aligned.apk"
if [ ! -f "$work/test.keystore" ]; then
  keytool -genkeypair -keystore "$work/test.keystore" -keyalg RSA -keysize 3072 -validity 3650 \
    -alias local-test -storepass android -keypass android -dname "CN=Recovery Inventory Test" -noprompt
fi
"$tools/apksigner" sign --ks "$work/test.keystore" --ks-pass pass:android --out "$output" "$work/aligned.apk"
"$tools/apksigner" verify --verbose "$output"
echo "$output"
