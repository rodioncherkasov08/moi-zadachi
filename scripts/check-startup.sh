#!/usr/bin/env bash
set -euo pipefail
app=com.rodion.moi_zadachi
on_failure() {
  adb logcat -d -b crash | tail -100
  adb logcat -d -s ReactNativeJS:E ReactNative:E AndroidRuntime:E | tail -100
  adb shell dumpsys activity activities | grep -E 'mResumedActivity|topResumedActivity' || true
}
trap on_failure ERR
adb install -r "$1"
for attempt in 1 2; do
  adb shell am force-stop "$app"
  adb logcat -c
  adb shell am start -W -n "$app/.MainActivity"
  sleep 10
  adb shell pidof "$app"
  adb shell uiautomator dump /sdcard/window.xml
  adb shell cat /sdcard/window.xml > window.xml
  grep -q 'Задачи' window.xml
  grep -q 'Календарь' window.xml
  echo "Launch $attempt OK"
done
