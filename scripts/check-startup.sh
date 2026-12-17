#!/usr/bin/env bash
set -euo pipefail

app=com.rodion.moi_zadachi
on_failure() {
  if [[ -f window.xml ]]; then grep -o 'text="[^"]*"' window.xml | tail -40 || true; fi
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
  # Startup must work without any notification permission prompt.
  adb shell uiautomator dump /sdcard/window.xml
  adb shell cat /sdcard/window.xml > window.xml
  grep -q "package=\"$app\"" window.xml
  grep -q "Richday" window.xml
  grep -q 'Задачи' window.xml
  grep -q 'Календарь' window.xml
  if grep -q "Аккаунт" window.xml; then exit 1; fi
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
grep -q '18:30 · Один раз' window.xml
echo "Guest quick entry persisted after restart"
adb exec-out screencap -p > richday-home-guest.png

# Week navigation must select another date, then restore today's task.
tap_control() {
  local x y
  read -r x y < <(python3 - "$1" <<'PY'
import re, sys, xml.etree.ElementTree as ET
item = next(n for n in ET.parse("window.xml").iter("node") if n.get("content-desc")==sys.argv[1])
x1,y1,x2,y2 = map(int, re.findall(r"\d+", item.get("bounds")))
print((x1+x2)//2, (y1+y2)//2)
PY
  )
  adb shell input tap "$x" "$y"
  sleep 1
  adb shell uiautomator dump /sdcard/window.xml
  adb shell cat /sdcard/window.xml > window.xml
}
grep -q 'Срочный' window.xml
tap_control 'Следующая неделя'
grep -q 'День свободен' window.xml
tap_control 'Вернуться к сегодняшнему дню'
grep -q 'Walk' window.xml
echo "Guest week navigation OK"
