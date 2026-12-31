#!/usr/bin/env bash
set -euo pipefail
sdk="$ANDROID_HOME"
image="system-images;android-35;google_apis;x86_64"
export PATH="$sdk/platform-tools:$sdk/emulator:$sdk/cmdline-tools/latest/bin:$PATH"
export ANDROID_USER_HOME="$HOME/.android"
export ANDROID_AVD_HOME="$ANDROID_USER_HOME/avd"
mkdir -p "$ANDROID_AVD_HOME"
if [[ -c /dev/kvm && ! -w /dev/kvm ]]; then
  sudo setfacl -m "u:$(id -un):rw" /dev/kvm
fi
# This download is large and sometimes breaks off, so try it again before giving up.
for try in 1 2 3; do
  sdkmanager "$image" "emulator" > build/tools.log && break
  [[ "$try" == 3 ]] && exit 1
  sleep 10
done
echo no | avdmanager create avd --force --name journalTest --package "$image" --device pixel_6
if [[ ! -s "$ANDROID_AVD_HOME/journalTest.ini" ]]; then
  avd_file=$(find "$HOME" -name journalTest.ini -print -quit)
  export ANDROID_AVD_HOME=$(dirname "$avd_file")
fi
emulator -list-avds
emulator -avd journalTest -no-window -no-audio -no-snapshot -no-boot-anim -gpu swiftshader_indirect -camera-back none -camera-front none -memory 2600 >build/emulator.log 2>&1 &
pid=$!
trap 'kill "$pid" 2>/dev/null || true' EXIT
# Test copy only. The distributed application is built without these options.
sed -i 's/<application /<application android:debuggable="true" /' android/AndroidManifest.xml
RI_SIMULATOR_PROBE=1 npm run android
RI_SEPARATE_TEST=1 bash android/build.sh
for i in {1..100}; do
  kill -0 "$pid" || { tail -45 build/emulator.log; exit 1; }
  if [[ "$(adb shell getprop sys.boot_completed 2>/dev/null | tr -d '\r')" == "1" ]]; then break; fi
  sleep 3
done
adb shell input keyevent 82
adb install -r build/RecoveryInventory-test.apk
adb install -r build/RecoveryInventory-preview.apk
for app in com.recoveryinventory.mobile com.recoveryinventory.mobile.preview; do
  for geometry in "1080x2400 420" "2048x1536 320"; do
    read -r size density <<< "$geometry"
    adb shell pm clear "$app"
    adb shell wm size "$size"
    adb shell wm density "$density"
    if [[ "$size" == "2048x1536" ]]; then adb shell wm user-rotation lock 0 || true; fi
    sleep 3
    adb shell am start -W -n "$app/com.recoveryinventory.mobile.Journal"
    result=""
    for i in {1..30}; do
      sleep 2
      result=$(adb shell run-as "$app" cat shared_prefs/settings.xml 2>/dev/null | grep prefs || true)
      case "$result" in *passed-*|*failed-*) break;; esac
    done
    echo "Android $app $size probe result: $result"
    if [[ "$result" != *passed-* ]]; then
      adb logcat -d -t 500 | grep -E "AndroidRuntime|chromium|FATAL EXCEPTION|WebView" | cut -c 1-240 || true
      exit 1
    fi
  done
done
