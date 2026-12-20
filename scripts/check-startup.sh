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
focus_title() {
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
}
focus_title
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

# Save a task without scrolling or dismissing the keyboard first.
adb shell settings put secure show_ime_with_hard_keyboard 1
tap_control 'Добавить задачу'
grep -q 'Новая задача' window.xml
focus_title
adb shell input text 'ReadBook'
sleep 1
adb shell uiautomator dump /sdcard/window.xml
adb shell cat /sdcard/window.xml > window.xml
grep -q 'ReadBook' window.xml
adb exec-out screencap -p > richday-home-form.png
tap_control 'Сохранить задачу'
grep -q 'Richday' window.xml
echo "Full task form submitted"

# Test the small plus with actual text as well as the Enter test above.
sleep 3
adb shell uiautomator dump /sdcard/window.xml
adb shell cat /sdcard/window.xml > window.xml
focus_title
adb shell input text 'NewTask%s14:45'
sleep 1
adb shell uiautomator dump /sdcard/window.xml
adb shell cat /sdcard/window.xml > window.xml
tap_control 'Быстро добавить'
sleep 3
adb shell am force-stop "$app"
adb shell am start -W -n "$app/.MainActivity"
sleep 6
adb shell uiautomator dump /sdcard/window.xml
adb shell cat /sdcard/window.xml > window.xml
cp window.xml after-restart.xml
read -r width height < <(adb shell wm size | tail -1 | grep -oE '[0-9]+x[0-9]+' | tr x ' ')
adb shell input swipe "$((width/2))" "$((height*4/5))" "$((width/2))" "$((height/4))" 450
sleep 2
adb shell uiautomator dump /sdcard/window.xml
adb shell cat /sdcard/window.xml > window.xml
cat window.xml >> after-restart.xml
for expected in Walk ReadBook NewTask '14:45 · Один раз'; do
  grep -q "$expected" after-restart.xml
done
adb exec-out screencap -p > richday-home-tasks.png
echo "Quick plus and full form persisted after restart"

# Use an empty week so sorting and the current weekday cannot hide the checklist.
dump_ui() {
  sleep 1
  adb shell uiautomator dump /sdcard/window.xml
  adb shell cat /sdcard/window.xml > window.xml
}
adb shell am force-stop "$app"
adb shell am start -W -n "$app/.MainActivity"
sleep 5
dump_ui
tap_control 'Следующая неделя'
tap_control 'Добавить задачу'
focus_title
adb shell input text 'Study'
sleep 1
adb shell input keyevent KEYCODE_BACK
dump_ui
tap_control 'Каждый день'
tap_control 'Начать с даты календаря'
for day in Ср Чт Сб Вс; do tap_control "День $day"; done
tap_control 'Добавить подзадачу'
sleep 1
adb shell input text 'Book'
sleep 1
adb shell input keyevent KEYCODE_BACK
dump_ui
grep -q 'Book' window.xml
adb exec-out screencap -p > richday-home-days.png
tap_control 'Сохранить задачу'
sleep 3
dump_ui
grep -q 'Пн, Вт, Пт' window.xml
if ! grep -q 'Пункт Book' window.xml; then
  adb shell input swipe "$((width/2))" "$((height*4/5))" "$((width/2))" "$((height/2))" 450
  dump_ui
fi
tap_control 'Пункт Book'
adb exec-out screencap -p > richday-home-checklist.png
assert_checked() {
  python3 - "$1" <<'PY'
import sys, xml.etree.ElementTree as ET
nodes = list(ET.parse("window.xml").iter("node"))
for label in ("Пункт Book","Задача Study"):
    node = next(n for n in nodes if n.get("content-desc")==label)
    assert node.get("checked")==sys.argv[1],(label,node.get("checked"))
PY
}
assert_checked true
adb shell input swipe "$((width/2))" "$((height/3))" "$((width/2))" "$((height*4/5))" 400
dump_ui
tap_control 'Следующая неделя'
if ! grep -q 'Пункт Book' window.xml; then
  adb shell input swipe "$((width/2))" "$((height*4/5))" "$((width/2))" "$((height/2))" 450
  dump_ui
fi
assert_checked false
echo "Custom weekdays, checklist completion and next week OK"

# A new weekly task on today's weekday starts today even when browsing next week.
adb shell am force-stop "$app"
adb shell am start -W -n "$app/.MainActivity"
sleep 5
dump_ui
tap_control 'Следующая неделя'
tap_control 'Добавить задачу'
focus_title
adb shell input text 'SameDay'
sleep 1
adb shell input keyevent KEYCODE_BACK
dump_ui
tap_control 'Время задачи'
adb shell input keyevent KEYCODE_MOVE_END KEYCODE_DEL KEYCODE_DEL KEYCODE_DEL KEYCODE_DEL KEYCODE_DEL KEYCODE_DEL
adb shell input text '1500'
sleep 1
adb shell input keyevent KEYCODE_BACK
dump_ui
tap_control 'Повторять каждую неделю'
grep -q 'Сегодня, 15:00' window.xml
adb exec-out screencap -p > richday-home-start-today.png
tap_control 'Сохранить задачу'
sleep 3
adb shell am force-stop "$app"
adb shell am start -W -n "$app/.MainActivity"
sleep 5
dump_ui
cp window.xml today.xml
adb shell input swipe "$((width/2))" "$((height*4/5))" "$((width/2))" "$((height/4))" 450
dump_ui
cat window.xml >> today.xml
grep -q 'SameDay, 15:00 · Раз в неделю' today.xml
adb exec-out screencap -p > richday-home-saved-today.png
echo 'Weekly 15:00 task visible today after restart OK'
