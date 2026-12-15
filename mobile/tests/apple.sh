#!/usr/bin/env bash
set -euo pipefail
app=build/iOS/Build/Products/Debug-iphonesimulator/RecoveryInventory.app
bundle=com.recoveryinventory.mobile
RI_SIMULATOR_PROBE=1 npm run ios >build/simulator-build.log || { tail -60 build/simulator-build.log; exit 1; }
for family in iPad iPhone; do
  device=$(xcrun simctl list devices available --json | python3 -c '
import json,sys
groups=json.load(sys.stdin)["devices"]
devices=[d for platform in sorted(groups, reverse=True) if "iOS-" in platform for d in groups[platform] if d["name"].startswith(sys.argv[1])]
print(devices[0]["udid"])' "$family")
  echo "Starting $family simulator"
  xcrun simctl bootstatus "$device" -b
  xcrun simctl install "$device" "$app"
  xcrun simctl launch "$device" "$bundle"
  container=$(xcrun simctl get_app_container "$device" "$bundle" data)
  result=''
  for i in {1..60}; do
    sleep 2
    plist="$container/Library/Preferences/$bundle.plist"
    if [[ -f "$plist" ]]; then
      result=$(plutil -extract prefs raw "$plist" 2>/dev/null || true)
      case "$result" in passed-*|failed-*) break;; esac
    fi
  done
  echo "$family probe result: $result"
  if [[ "$result" != passed-* ]]; then
    xcrun simctl spawn "$device" log show --last 2m --predicate 'process == "RecoveryInventory"' --style compact | tail -40 || true
  fi
  if [[ "$result" == passed-* || "$result" == failed-* ]]; then
    xcrun simctl io "$device" screenshot "build/$family-account.png"
  fi
  xcrun simctl shutdown "$device"
  [[ "$result" == passed-* ]] || exit 1
done
