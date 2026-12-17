#!/usr/bin/env bash
set -euo pipefail

app=com.rodion.moi_zadachi
on_failure() {
  adb logcat -d -b crash | tail -100
  adb logcat -d -s ReactNativeJS:E ReactNative:E AndroidRuntime:E | tail -100
  adb shell dumpsys activity activities | grep -E 'mResumedActivity|topResumedActivity' || true
}
trap on_failure ERR

# An optional baseline lets us verify package and signing-key compatibility.
if [[ -f baseline/app-release.apk ]]; then
  adb install baseline/app-release.apk
  echo "Installed baseline"
fi
adb install -r "$1"
for attempt in 1 2; do
  adb shell am force-stop "$app"
  adb logcat -c
  adb shell am start -W -n "$app/.MainActivity"
  sleep 10
  adb shell pidof "$app"
  # Dismiss the first-run Android notification prompt without granting access.
  if adb shell dumpsys window windows | grep 'mCurrentFocus' | grep -i permissioncontroller; then
    adb shell input keyevent KEYCODE_BACK
    sleep 2
  fi
  adb shell uiautomator dump /sdcard/window.xml
  adb shell cat /sdcard/window.xml > window.xml
  if grep -q 'permissioncontroller:id/permission_deny_button' window.xml; then
    adb shell input keyevent KEYCODE_BACK
    sleep 2
    adb shell uiautomator dump /sdcard/window.xml
    adb shell cat /sdcard/window.xml > window.xml
  fi
  grep -q "package=\"$app\"" window.xml
  grep -q "Richday" window.xml
  grep -q 'Задачи' window.xml
  grep -q 'Календарь' window.xml
  echo "Launch $attempt OK"
done
adb exec-out screencap -p > richday-home.png

# Locate the theme control by its accessibility label, independent of screen size.
read -r x y < <(python3 - <<'PY'
import re
import xml.etree.ElementTree as ET

button = ET.parse("window.xml").find(".//node[@content-desc='Сменить тему']")
left, top, right, bottom = map(int, re.findall(r"\d+", button.get("bounds")))
print((left + right) // 2, (top + bottom) // 2)
PY
)
adb shell input tap "$x" "$y"
sleep 2
adb shell pidof "$app"
adb exec-out screencap -p > richday-home-light.png

# Exercise guest entry with no authentication, then check local persistence.
read -r x y < <(python3 - <<'PY'
import re
import xml.etree.ElementTree as ET
field = ET.parse("window.xml").find(".//node[@class='android.widget.EditText']")
left, top, right, bottom = map(int, re.findall(r"\d+", field.get("bounds")))
print((left + right) // 2, (top + bottom) // 2)
PY
)
adb shell input tap "$x" "$y"
sleep 2
adb shell input text 'Walk%s18:30'
sleep 1
adb shell input keyevent KEYCODE_ENTER
sleep 3
adb shell am force-stop "$app"
adb shell am start -W -n "$app/.MainActivity"
sleep 6
adb shell uiautomator dump /sdcard/window.xml
adb shell cat /sdcard/window.xml > window.xml
grep -q 'Walk' window.xml
grep -q '18:30' window.xml
echo "Guest quick entry persisted after restart"
adb exec-out screencap -p > richday-home-guest.png
