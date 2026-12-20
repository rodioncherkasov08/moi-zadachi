import { DayPicker, ChecklistEditor, Checklist } from "./TaskOptions";
import QuickAdd from "./QuickAdd";
import {
  formatTimeInput,
  quickEntry,
  selectedDays,
  startChoice,
  buildSchedule,
  checklistFields,
  toggleCheck,
  scheduleLabel,
  localKey,
  suggestedTime,
  occurs,
  summary,
  mondayIndex,
  shiftDay,
  dayTasks,
} from "./planner";
import { KEY, openLocal } from "./backup";
import LocalBackup from "./LocalBackup";
import React, { useEffect, useMemo, useState } from "react";
import {
  SafeAreaView,
  AppState,
  Image,
  View,
  Text,
  TextInput,
  TouchableOpacity,
  ScrollView,
  StyleSheet,
  Platform,
  Alert,
  Switch,
  Modal,
  Keyboard,
  KeyboardAvoidingView,
  StatusBar,
} from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import AsyncStorage from "@react-native-async-storage/async-storage";
import * as Notifications from "expo-notifications";
Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowAlert: true,
    shouldPlaySound: true,
    shouldSetBadge: false,
  }),
});

const CATS = [
  ["personal", "Личное", "#A78BFA"],
  ["work", "Работа", "#38BDF8"],
  ["study", "Учёба", "#FBBF24"],
  ["health", "Здоровье", "#34D399"],
  ["home", "Дом", "#FB7185"],
];
const PRIS = [
  ["low", "Низкий", "#64748B"],
  ["normal", "Обычный", "#38BDF8"],
  ["high", "Высокий", "#FB923C"],
  ["urgent", "Срочный", "#F43F5E"],
];
const pad = (n) => String(n).padStart(2, "0"),
  key = (d) =>
    `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`,
  today = () => key(new Date());
const MONTHS = [
    "Январь",
    "Февраль",
    "Март",
    "Апрель",
    "Май",
    "Июнь",
    "Июль",
    "Август",
    "Сентябрь",
    "Октябрь",
    "Ноябрь",
    "Декабрь",
  ],
  WD = ["Пн", "Вт", "Ср", "Чт", "Пт", "Сб", "Вс"];
export default function App() {
  const [date, setDate] = useState(today()),
    [month, setMonth] = useState(new Date()),
    [screen, setScreen] = useState("tasks"),
    [modal, setModal] = useState(false),
    [edit, setEdit] = useState(null);
  const [draft, setDraft] = useState("");
  const [title, setTitle] = useState(""),
    [time, setTime] = useState("09:00"),
    [days, setDays] = useState([]),
    [keepCalendar, setKeepCalendar] = useState(false),
    [everyWeek, setEveryWeek] = useState(false),
    [interval, setIntervalMode] = useState(false),
    [items, setItems] = useState([]),
    [mins, setMins] = useState("30"),
    [reminder, setReminder] = useState(true),
    [untilDone, setUntilDone] = useState(true),
    [category, setCategory] = useState("personal"),
    [priority, setPriority] = useState("normal"),
    [dark, setDark] = useState(true),
    [filter, setFilter] = useState("all");
  const multiDay = !interval && days.length > 1;
  const canRepeatAlert =
    !multiDay ||
    (everyWeek &&
      (days.length === 7 ||
        (days.length === 5 && !days.includes(0) && !days.includes(6))));
  const p = dark
    ? {
        background: ["#382B50", "#1C1D33", "#142830", "#302039"],
        progressPanel: ["#312B46", "#222639", "#1D3038"],
        panel: "#202335",
        panel2: "#32344C",
        text: "#F4F7FF",
        muted: "#AFBBCB",
        border: "#41435B",
        accent: "#FFC65A",
        input: "#0E1525",
      }
    : {
        background: ["#E8E1F7", "#F2F3FC", "#E1F2F1", "#F3E6F0"],
        progressPanel: ["#F7F2FF", "#FFFFFF", "#F0FBFA"],
        panel: "#FFF",
        panel2: "#E9EDF8",
        text: "#172033",
        muted: "#59667C",
        border: "#DDE3F0",
        accent: "#FFBF47",
        input: "#F4F6FB",
      };
  const s = styles(p);
  const [tasks, setTasks] = useState([]);
  const [loaded, setLoaded] = useState(false);
  const [added, setAdded] = useState(null);
  useEffect(() => {
    if (!added) return;
    const timeout = setTimeout(() => setAdded(null), 3000);
    return () => clearTimeout(timeout);
  }, [added]);
  useEffect(() => {
    let active = true;
    Promise.all([
      AsyncStorage.getItem(KEY),
      AsyncStorage.getItem("@richday.theme"),
    ])
      .then(async ([raw, theme]) => {
        const local = await openLocal(raw, theme, AsyncStorage);
        if (!active) return;
        if (local.skipped)
          Alert.alert(
            "Часть данных не удалось прочитать",
            "Исходный список сохранён отдельно на телефоне. Можно добавлять новые задачи.",
          );
        setTasks(local.tasks);
        setDark(local.dark);
        setLoaded(true);
      })
      .catch(() =>
        Alert.alert(
          "Не удалось открыть список задач",
          "Данные оставлены без изменений. Перезапусти приложение.",
        ),
      );
    return () => {
      active = false;
    };
  }, []);
  useEffect(() => {
    if (!loaded) return;
    AsyncStorage.multiSet([
      [KEY, JSON.stringify({ tasks, dark })],
      ["@richday.theme", dark ? "dark" : "light"],
    ]).catch(() => Alert.alert("Не удалось сохранить задачи на телефоне"));
  }, [loaded, tasks, dark]);
  async function allowReminders() {
    try {
      if (Platform.OS === "android")
        await Notifications.setNotificationChannelAsync("task-reminders", {
          name: "Напоминания",
          importance: Notifications.AndroidImportance.MAX,
          vibrationPattern: [0, 250, 150, 250],
          lightColor: "#FFC65A",
          sound: "default",
        });
      const permission = await Notifications.getPermissionsAsync();
      if (permission.granted) return true;
      if (
        permission.canAskAgain &&
        (await Notifications.requestPermissionsAsync()).granted
      )
        return true;
    } catch (error) {
      console.warn(error);
    }
    Alert.alert(
      "Задача сохранена без напоминания",
      "Разреши уведомления в настройках телефона и включи напоминание в карточке задачи.",
    );
    return false;
  }
  const stats = summary(tasks, date);
  useEffect(() => {
    if (!stats.total) setFilter("all");
  }, [stats.total]);
  const shown = dayTasks(tasks, date, filter);
  const done = new Set(
    shown.filter((t) => t.doneDates?.includes(date)).map((t) => t.id),
  );
  function choose(d) {
    setDate(key(d));
    setMonth(d);
    setFilter("all");
  }
  // Follow the local day across midnight and on resume, without losing
  // a deliberately selected calendar day or changing a form being edited.
  const [currentDay, setCurrentDay] = useState(today);
  useEffect(() => {
    function refresh() {
      const now = new Date();
      const next = key(now);
      if (next === currentDay) return;
      if (!modal && date === currentDay) choose(now);
      setCurrentDay(next);
    }
    const listener = AppState.addEventListener("change", (state) => {
      if (state === "active") refresh();
    });
    const now = new Date();
    const midnight = new Date(
      now.getFullYear(),
      now.getMonth(),
      now.getDate() + 1,
    );
    const timer = setTimeout(refresh, midnight.getTime() - now.getTime() + 100);
    return () => {
      listener.remove();
      clearTimeout(timer);
    };
  }, [currentDay, date, modal]);
  const selected = new Date(date + "T12:00:00");
  const choice = startChoice(selected, days, interval, keepCalendar);
  const week = Array.from({ length: 7 }, (_, i) =>
    shiftDay(selected, i - mondayIndex(selected)),
  );
  const cells = useMemo(() => {
    let y = month.getFullYear(),
      m = month.getMonth();
    return [
      ...Array(mondayIndex(new Date(y, m, 1))).fill(null),
      ...Array.from(
        { length: new Date(y, m + 1, 0).getDate() },
        (_, i) => i + 1,
      ),
    ];
  }, [month]);
  async function cancel(id) {
    let ns = await Notifications.getAllScheduledNotificationsAsync();
    await Promise.all(
      ns
        .filter((n) => n.content?.data?.taskId === id)
        .map((n) =>
          Notifications.cancelScheduledNotificationAsync(n.identifier),
        ),
    );
  }
  async function schedule(t) {
    await cancel(t.id);
    if (!t.reminder || (t.repeat === "once" && t.doneDates.includes(t.date)))
      return;
    let mm = /^([01]\d|2[0-3]):([0-5]\d)$/.exec(t.time);
    if (!mm) return;
    let h = +mm[1],
      m = +mm[2],
      content = {
        title: t.priority === "urgent" ? "🚨 Срочная задача" : `🔔 ${t.title}`,
        body: `${t.title} · ${t.time}`,
        sound: true,
        data: { taskId: t.id },
      };
    try {
      if (t.repeat === "days") {
        for (const day of t.weekdays) {
          const start = new Date(t.date + "T" + t.time + ":00");
          const when = shiftDay(start, (day - start.getDay() + 7) % 7);
          if (
            !t.everyWeek &&
            (when <= Date.now() || t.doneDates.includes(localKey(when)))
          )
            continue;
          const trigger = t.everyWeek
            ? {
                type: Notifications.SchedulableTriggerInputTypes.WEEKLY,
                weekday: day + 1,
                hour: h,
                minute: m,
              }
            : {
                type: Notifications.SchedulableTriggerInputTypes.DATE,
                date: when,
              };
          await Notifications.scheduleNotificationAsync({
            content,
            trigger: { ...trigger, channelId: "task-reminders" },
          });
        }
      } else if (t.untilDone) {
        let n = Math.max(5, Math.min(10080, +t.mins || 30));
        for (let i = 0; i < 24; i++) {
          let d = new Date(
            new Date(t.date + "T" + t.time + ":00").getTime() + n * i * 60000,
          );
          if (d <= Date.now()) continue;
          await Notifications.scheduleNotificationAsync({
            content,
            trigger: {
              type: Notifications.SchedulableTriggerInputTypes.DATE,
              date: d,
              channelId: "task-reminders",
            },
          });
        }
      } else if (t.repeat === "daily")
        await Notifications.scheduleNotificationAsync({
          content,
          trigger: {
            type: Notifications.SchedulableTriggerInputTypes.DAILY,
            hour: h,
            minute: m,
            channelId: "task-reminders",
          },
        });
      else if (t.repeat === "weekdays") {
        for (let w = 2; w <= 6; w++)
          await Notifications.scheduleNotificationAsync({
            content,
            trigger: {
              type: Notifications.SchedulableTriggerInputTypes.WEEKLY,
              weekday: w,
              hour: h,
              minute: m,
              channelId: "task-reminders",
            },
          });
      } else if (t.repeat === "weekly")
        await Notifications.scheduleNotificationAsync({
          content,
          trigger: {
            type: Notifications.SchedulableTriggerInputTypes.WEEKLY,
            weekday: (t.weekday || 0) + 1,
            hour: h,
            minute: m,
            channelId: "task-reminders",
          },
        });
      else if (t.repeat === "custom")
        await Notifications.scheduleNotificationAsync({
          content,
          trigger: {
            type: Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL,
            seconds: Math.max(5, +t.mins || 60) * 60,
            repeats: true,
            channelId: "task-reminders",
          },
        });
      else {
        let d = new Date(`${t.date}T${t.time}:00`);
        if (d > Date.now())
          await Notifications.scheduleNotificationAsync({
            content,
            trigger: {
              type: Notifications.SchedulableTriggerInputTypes.DATE,
              date: d,
              channelId: "task-reminders",
            },
          });
      }
    } catch (e) {
      console.warn(e);
    }
  }
  function newTask() {
    if (!loaded) return Alert.alert("Хранилище задач пока недоступно");
    const fallback = suggestedTime(selected.getDay() === new Date().getDay());
    setKeepCalendar(false);
    const entry = quickEntry(draft, fallback);
    Keyboard.dismiss();
    setEdit(null);
    setTitle(entry?.title ?? draft.trim());
    setTime(entry?.time ?? fallback);
    setDays([selected.getDay()]);
    setEveryWeek(false);
    setIntervalMode(false);
    setItems([]);
    setMins("30");
    setReminder(false);
    setUntilDone(false);
    setCategory("personal");
    setPriority("normal");
    setModal(true);
  }
  function editTask(t) {
    setEdit(t);
    setKeepCalendar(true);
    setTitle(t.title);
    setTime(t.time);
    setDays(selectedDays(t));
    setEveryWeek(t.repeat === "days" ? t.everyWeek : t.repeat !== "once");
    setIntervalMode(t.repeat === "custom");
    setItems(t.subtasks || []);
    setMins(String(t.mins || 30));
    setReminder(t.reminder);
    setUntilDone(t.untilDone);
    setCategory(t.category);
    setPriority(t.priority);
    setModal(true);
  }
  function addTask(task) {
    setTasks((previous) => [...previous, task]);
    setDraft("");
    setFilter("all");
    setScreen("tasks");
    setAdded(task);
  }
  async function save() {
    if (!title.trim())
      return Alert.alert("Нужно название", "Введите название задачи.");
    if (!/^([01]\d|2[0-3]):([0-5]\d)$/.test(time))
      return Alert.alert("Время", "Введите время как 09:00.");
    if (
      (interval || (canRepeatAlert && reminder && untilDone)) &&
      (!Number.isInteger(+mins) || +mins < 5 || +mins > 10080)
    )
      return Alert.alert("Интервал", "Введите от 5 до 10080 минут.");
    if (!interval && !days.length)
      return Alert.alert("Выбери хотя бы один день недели");
    const { base, fromToday } = startChoice(
      selected,
      days,
      interval,
      keepCalendar,
    );
    const { start, fields } = buildSchedule(
      base,
      days,
      everyWeek,
      interval,
      fromToday && edit?.date > today() ? null : edit,
    );
    const t = {
      id: edit?.id || `${Date.now()}-${Math.random()}`,
      title: title.trim(),
      time,
      ...fields,
      mins: +mins || 30,
      reminder,
      untilDone: canRepeatAlert && reminder && untilDone,
      category,
      priority,
      ...checklistFields(items, edit?.doneDates || [], key(start)),
    };
    if (key(start) !== date) choose(start);
    if (edit) {
      setTasks((a) => a.map((x) => (x.id === t.id ? t : x)));
      setFilter("all");
      setScreen("tasks");
    } else {
      addTask(t);
    }
    Keyboard.dismiss();
    setModal(false);
    // Saving a task must never depend on the notification permission dialog.
    if (!reminder && !edit?.reminder) return;
    try {
      if (reminder && !(await allowReminders())) {
        setTasks((a) =>
          a.map((x) =>
            x.id === t.id ? { ...x, reminder: false, untilDone: false } : x,
          ),
        );
        if (edit?.reminder) await cancel(t.id);
        return;
      }
      await schedule(t);
    } catch (error) {
      console.warn(error);
      Alert.alert("Задача сохранена", "Не удалось настроить напоминание.");
    }
  }
  async function toggle(t, itemId) {
    const next = toggleCheck(t, date, itemId);
    setTasks((tasks) =>
      tasks.map((x) => (x.id === t.id ? toggleCheck(x, date, itemId) : x)),
    );
    if (
      !t.reminder ||
      next.doneDates.includes(date) === t.doneDates.includes(date)
    )
      return;
    try {
      if (t.repeat === "days" && !t.everyWeek) await schedule(next);
      else if (t.untilDone || t.repeat === "once") {
        if (next.doneDates.includes(date)) await cancel(t.id);
        else await schedule(next);
      }
    } catch (error) {
      console.warn(error);
    }
  }
  function remove(t) {
    Alert.alert(
      t.repeat === "once"
        ? "Удалить задачу?"
        : "Удалить задачу и все её повторы?",
      t.title,
      [
        { text: "Отмена", style: "cancel" },
        {
          text: "Удалить",
          style: "destructive",
          onPress: async () => {
            await cancel(t.id);
            setTasks((a) => a.filter((x) => x.id !== t.id));
          },
        },
      ],
    );
  }
  const cat = (id) => CATS.find((x) => x[0] === id) || CATS[0],
    pri = (id) => PRIS.find((x) => x[0] === id) || PRIS[1];
  return (
    <SafeAreaView style={s.safe}>
      <LinearGradient
        pointerEvents="none"
        style={StyleSheet.absoluteFill}
        colors={p.background}
        locations={[0, 0.35, 0.66, 1]}
        start={{ x: 0.05, y: 0 }}
        end={{ x: 0.95, y: 1 }}
      />
      <StatusBar
        barStyle={dark ? "light-content" : "dark-content"}
        backgroundColor={p.background[0]}
      />
      <View style={s.header}>
        <View
          style={{
            flexDirection: "row",
            alignItems: "center",
            gap: 6,
            flexShrink: 1,
          }}
        >
          <Image
            source={require("./assets/fox.png")}
            fadeDuration={0}
            style={{ width: 44, height: 47 }}
            resizeMode="contain"
            accessible={false}
          />
          <Text
            numberOfLines={1}
            adjustsFontSizeToFit
            style={[s.heading, { flexShrink: 1 }]}
          >
            Richday
          </Text>
        </View>
        <TouchableOpacity
          accessibilityLabel="Сменить тему"
          style={s.theme}
          onPress={() => setDark((v) => !v)}
        >
          <Text style={s.themeText}>{dark ? "☼" : "☾"}</Text>
        </TouchableOpacity>
        <TouchableOpacity
          accessibilityLabel="Добавить задачу"
          style={s.add}
          onPress={newTask}
        >
          <Text style={s.addText}>＋</Text>
        </TouchableOpacity>
      </View>
      {added && (
        <Text
          accessibilityLiveRegion="polite"
          numberOfLines={1}
          style={{
            color: p.accent,
            fontWeight: "700",
            marginHorizontal: 20,
            marginBottom: 10,
          }}
        >
          ✓ Добавлено · {added.time} · {added.title}
        </Text>
      )}
      <ScrollView
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{ paddingBottom: 30 }}
      >
        <View style={s.tabs}>
          {[
            ["tasks", "Задачи"],
            ["calendar", "Календарь"],
          ].map(([v, l]) => (
            <TouchableOpacity
              key={v}
              accessibilityLabel={l}
              onPress={() => setScreen(v)}
              style={[s.tab, screen === v && s.tabOn]}
            >
              <Text style={[s.tabText, screen === v && s.tabTextOn]}>{l}</Text>
            </TouchableOpacity>
          ))}
        </View>
        {screen === "calendar" && (
          <View style={s.calendar}>
            <View style={s.monthRow}>
              <TouchableOpacity
                onPress={() =>
                  setMonth(
                    new Date(month.getFullYear(), month.getMonth() - 1, 1),
                  )
                }
              >
                <Text style={s.arrow}>‹</Text>
              </TouchableOpacity>
              <Text style={s.monthTitle}>
                {MONTHS[month.getMonth()]} {month.getFullYear()}
              </Text>
              <TouchableOpacity
                onPress={() =>
                  setMonth(
                    new Date(month.getFullYear(), month.getMonth() + 1, 1),
                  )
                }
              >
                <Text style={s.arrow}>›</Text>
              </TouchableOpacity>
            </View>
            <View style={s.week}>
              {WD.map((x) => (
                <Text key={x} style={s.weekday}>
                  {x}
                </Text>
              ))}
            </View>
            <View style={s.days}>
              {cells.map((d, i) => {
                let k = d
                    ? key(new Date(month.getFullYear(), month.getMonth(), d))
                    : `x${i}`,
                  sel = k === date;
                return (
                  <TouchableOpacity
                    key={k}
                    disabled={!d}
                    onPress={() => choose(new Date(k + "T12:00:00"))}
                    style={[s.day, sel && s.dayOn]}
                  >
                    <Text style={[s.dayText, sel && s.dayTextOn]}>
                      {d || ""}
                    </Text>
                    {d && tasks.some((t) => occurs(t, k)) && (
                      <View
                        style={[s.dot, sel && { backgroundColor: "#101426" }]}
                      />
                    )}
                  </TouchableOpacity>
                );
              })}
            </View>
          </View>
        )}
        {screen === "tasks" && (
          <View style={s.strip}>
            {week.map((d) => {
              const k = key(d),
                on = k === date,
                day = summary(tasks, k);
              return (
                <TouchableOpacity
                  key={k}
                  onPress={() => choose(d)}
                  style={[s.slot, on && s.filterOn]}
                >
                  <Text style={[s.tabText, on && s.filterTextOn]}>
                    {WD[mondayIndex(d)]}
                  </Text>
                  <Text style={[s.dateText, on && s.filterTextOn]}>
                    {d.getDate()}
                  </Text>
                  <View
                    style={{
                      height: 4,
                      width: 4,
                      borderRadius: 2,
                      backgroundColor: !day.total
                        ? "transparent"
                        : on
                          ? "#101426"
                          : day.percent === 100
                            ? "#34D399"
                            : p.accent,
                    }}
                  />
                </TouchableOpacity>
              );
            })}
          </View>
        )}
        <LinearGradient
          style={s.hero}
          colors={p.progressPanel}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 0.8 }}
        >
          <View style={s.row}>
            <Text style={[s.dateText, { flex: 1, marginRight: 6 }]}>
              {selected.toLocaleDateString("ru-RU", {
                day: "numeric",
                month: "long",
                ...(selected.getFullYear() !== new Date().getFullYear()
                  ? { year: "numeric" }
                  : {}),
              })}
            </Text>
            <View style={s.weekNav}>
              {screen === "tasks" && (
                <TouchableOpacity
                  accessibilityRole="button"
                  accessibilityLabel="Предыдущая неделя"
                  onPress={() => choose(shiftDay(selected, -7))}
                  style={s.step}
                >
                  <Text style={s.chevron}>‹</Text>
                </TouchableOpacity>
              )}
              <TouchableOpacity
                accessibilityRole="button"
                accessibilityLabel="Вернуться к сегодняшнему дню"
                onPress={() => choose(new Date())}
                style={s.todayButton}
              >
                <Text style={s.jump}>Сегодня</Text>
              </TouchableOpacity>
              {screen === "tasks" && (
                <TouchableOpacity
                  accessibilityRole="button"
                  accessibilityLabel="Следующая неделя"
                  onPress={() => choose(shiftDay(selected, 7))}
                  style={s.step}
                >
                  <Text style={s.chevron}>›</Text>
                </TouchableOpacity>
              )}
            </View>
          </View>
          <View style={s.row}>
            <Text style={s.score}>{stats.percent}%</Text>
            <Text style={s.tabText}>
              Выполнено {stats.completed} из {stats.total}
            </Text>
          </View>
          <View
            style={{
              height: 7,
              borderRadius: 8,
              backgroundColor: p.panel2,
            }}
          >
            <View
              style={{
                height: 7,
                borderRadius: 8,
                width: stats.percent + "%",
                backgroundColor: p.accent,
              }}
            />
          </View>
          {stats.total > 0 && (
            <TouchableOpacity
              disabled={!stats.next}
              onPress={() => editTask(stats.next)}
            >
              <Text numberOfLines={2} style={s.focus}>
                {stats.next
                  ? "Далее   " + stats.next.time + "   ·   " + stats.next.title
                  : "✓  Все задачи выполнены"}
              </Text>
            </TouchableOpacity>
          )}
        </LinearGradient>
        {screen === "tasks" && (
          <QuickAdd
            date={date}
            disabled={!loaded}
            currentDay={currentDay}
            p={p}
            s={s}
            draft={draft}
            setDraft={setDraft}
            onOpen={newTask}
            onAdd={(task) => {
              if (task.date !== date) choose(new Date(task.date + "T12:00:00"));
              addTask(task);
            }}
          />
        )}
        {stats.total > 0 && (
          <View style={s.filters}>
            {[["all", "Все"], ...PRIS.map((x) => [x[0], x[1]])].map(
              ([v, l]) => (
                <TouchableOpacity
                  key={v}
                  accessibilityRole="button"
                  accessibilityState={{ selected: filter === v }}
                  onPress={() => setFilter(v === filter ? "all" : v)}
                  style={[s.filter, filter === v && s.filterOn]}
                >
                  <Text style={[s.filterText, filter === v && s.filterTextOn]}>
                    {l}
                  </Text>
                </TouchableOpacity>
              ),
            )}
          </View>
        )}
        <View style={s.list}>
          {!shown.length ? (
            <View style={s.empty}>
              <Text style={s.spark}>✦</Text>
              <Text style={s.emptyTitle}>
                {filter === "all"
                  ? "День свободен"
                  : "Нет задач с таким приоритетом"}
              </Text>
              <Text style={s.emptyText}>
                {filter === "all"
                  ? "Добавь первое дело на этот день."
                  : "Выбери другой приоритет или покажи все задачи."}
              </Text>
              <TouchableOpacity
                onPress={filter === "all" ? newTask : () => setFilter("all")}
                style={s.primary}
              >
                <Text style={s.primaryText}>
                  {filter === "all" ? "Задача с настройками" : "Все задачи"}
                </Text>
              </TouchableOpacity>
            </View>
          ) : (
            shown.map((t) => {
              let c = cat(t.category),
                q = pri(t.priority),
                d = done.has(t.id);
              return (
                <View key={t.id} style={[s.task, d && s.taskDone]}>
                  <View style={s.row}>
                    <TouchableOpacity
                      accessibilityLabel={"Задача " + t.title}
                      accessibilityRole="checkbox"
                      accessibilityState={{ checked: d }}
                      hitSlop={8}
                      onPress={() => toggle(t)}
                      style={[s.check, d && s.checkOn]}
                    >
                      <Text style={s.checkText}>{d ? "✓" : ""}</Text>
                    </TouchableOpacity>
                    <View style={[s.bar, { backgroundColor: c[2] }]} />
                    <TouchableOpacity
                      accessibilityLabel={
                        "Изменить " +
                        t.title +
                        ", " +
                        t.time +
                        " · " +
                        scheduleLabel(t)
                      }
                      style={s.taskBody}
                      activeOpacity={0.9}
                      onPress={() => editTask(t)}
                    >
                      <View style={s.titleRow}>
                        <Text style={[s.taskTitle, d && s.strike]}>
                          {t.title}
                        </Text>
                        <View
                          style={[s.priorityDot, { backgroundColor: q[2] }]}
                        />
                      </View>
                      <Text style={s.meta}>
                        {t.time} · {scheduleLabel(t)}
                        {t.repeat === "custom" ? ` · ${t.mins} мин` : ""}
                      </Text>
                      <View style={s.badges}>
                        <View
                          style={[s.badge, { backgroundColor: c[2] + "22" }]}
                        >
                          <Text style={[s.badgeText, { color: c[2] }]}>
                            {c[1]}
                          </Text>
                        </View>
                        <Text style={[s.priText, { color: q[2] }]}>{q[1]}</Text>
                        {t.reminder && (
                          <Text style={s.bell}>
                            {t.untilDone ? "🔁" : "🔔"}
                          </Text>
                        )}
                      </View>
                    </TouchableOpacity>
                    <TouchableOpacity
                      accessibilityLabel={"Удалить " + t.title}
                      onPress={() => remove(t)}
                      style={s.remove}
                    >
                      <Text style={s.removeText}>×</Text>
                    </TouchableOpacity>
                  </View>
                  <Checklist task={t} date={date} toggle={toggle} p={p} s={s} />
                </View>
              );
            })
          )}
          <LocalBackup
            loaded={loaded}
            tasks={tasks}
            setTasks={setTasks}
            p={p}
          />
        </View>
      </ScrollView>
      <Modal
        visible={modal}
        transparent
        animationType="slide"
        onRequestClose={() => setModal(false)}
      >
        <KeyboardAvoidingView
          style={s.backdrop}
          behavior={Platform.OS === "ios" ? "padding" : undefined}
        >
          <View style={s.sheet}>
            <ScrollView style={{ flex: 1 }} keyboardShouldPersistTaps="handled">
              <View style={s.modalHead}>
                <Text style={s.modalTitle}>
                  {edit ? "Изменить задачу" : "Новая задача"}
                </Text>
                <TouchableOpacity onPress={() => setModal(false)}>
                  <Text style={s.close}>×</Text>
                </TouchableOpacity>
              </View>
              <Text style={s.field}>НАЗВАНИЕ</Text>
              <TextInput
                accessibilityLabel="Название задачи"
                returnKeyType="done"
                onSubmitEditing={save}
                value={title}
                onChangeText={setTitle}
                placeholder="Например, читать 20 минут"
                placeholderTextColor={p.muted}
                style={s.input}
              />
              <Text style={s.field}>ВРЕМЯ (ЧЧ:ММ)</Text>
              <TextInput
                accessibilityLabel="Время задачи"
                value={time}
                onChangeText={(v) => setTime(formatTimeInput(v))}
                selectTextOnFocus
                keyboardType="number-pad"
                maxLength={5}
                style={s.input}
              />
              <DayPicker
                {...{
                  days,
                  setDays,
                  everyWeek,
                  setEveryWeek,
                  interval,
                  setIntervalMode,
                  selected,
                  choice,
                  setKeepCalendar,
                  time,
                  p,
                  s,
                }}
              />
              {interval && (
                <>
                  <Text style={s.field}>ИНТЕРВАЛ В МИНУТАХ (5–10080)</Text>
                  <TextInput
                    value={mins}
                    onChangeText={setMins}
                    keyboardType="number-pad"
                    style={s.input}
                  />
                </>
              )}
              <ChecklistEditor items={items} setItems={setItems} p={p} s={s} />
              <Text style={s.field}>ЦВЕТНАЯ КАТЕГОРИЯ</Text>
              <View style={s.options}>
                {CATS.map((x) => (
                  <TouchableOpacity
                    key={x[0]}
                    onPress={() => setCategory(x[0])}
                    style={[
                      s.option,
                      category === x[0] && {
                        borderColor: x[2],
                        backgroundColor: x[2] + "22",
                      },
                    ]}
                  >
                    <View style={[s.miniDot, { backgroundColor: x[2] }]} />
                    <Text
                      style={[
                        s.optionText,
                        category === x[0] && { color: x[2] },
                      ]}
                    >
                      {x[1]}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>
              <Text style={s.field}>ПРИОРИТЕТ</Text>
              <View style={s.options}>
                {PRIS.map((x) => (
                  <TouchableOpacity
                    key={x[0]}
                    onPress={() => setPriority(x[0])}
                    style={[
                      s.option,
                      priority === x[0] && {
                        borderColor: x[2],
                        backgroundColor: x[2] + "22",
                      },
                    ]}
                  >
                    <View style={[s.miniDot, { backgroundColor: x[2] }]} />
                    <Text
                      style={[
                        s.optionText,
                        priority === x[0] && { color: x[2] },
                      ]}
                    >
                      {x[1]}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>
              <View style={s.switchRow}>
                <View style={s.switchCopy}>
                  <Text style={s.switchTitle}>Уведомления</Text>
                  <Text style={s.switchSub}>Напомнить в нужное время</Text>
                </View>
                <Switch
                  value={reminder}
                  onValueChange={setReminder}
                  trackColor={{ true: p.accent }}
                />
              </View>
              {canRepeatAlert && (
                <View style={s.switchRow}>
                  <View style={s.switchCopy}>
                    <Text style={s.switchTitle}>Повторять до выполнения</Text>
                    <Text style={s.switchSub}>
                      Повтор через указанный интервал
                    </Text>
                  </View>
                  <Switch
                    disabled={!reminder}
                    value={reminder && untilDone}
                    onValueChange={setUntilDone}
                    trackColor={{ true: p.accent }}
                  />
                </View>
              )}
              {canRepeatAlert && reminder && untilDone && !interval && (
                <>
                  <Text style={s.field}>
                    ИНТЕРВАЛ ПОВТОРА В МИНУТАХ (5–10080)
                  </Text>
                  <TextInput
                    value={mins}
                    onChangeText={setMins}
                    keyboardType="number-pad"
                    style={s.input}
                  />
                </>
              )}
              {canRepeatAlert && reminder && untilDone && (
                <Text style={s.note}>
                  Повтор до выполнения планируется ограниченной серией из 24
                  уведомлений от даты и времени начала задачи.
                </Text>
              )}
            </ScrollView>
            <TouchableOpacity
              accessibilityRole="button"
              accessibilityLabel="Сохранить задачу"
              onPress={save}
              style={s.primary}
            >
              <Text style={s.primaryText}>Сохранить задачу</Text>
            </TouchableOpacity>
          </View>
        </KeyboardAvoidingView>
      </Modal>
    </SafeAreaView>
  );
}
function styles(p) {
  return StyleSheet.create({
    safe: {
      flex: 1,
      backgroundColor: p.background[0],
      paddingTop: Platform.OS === "android" ? 8 : 0,
    },
    header: {
      paddingHorizontal: 20,
      paddingTop: 14,
      paddingBottom: 17,
      flexDirection: "row",
      alignItems: "center",
      gap: 9,
    },
    eyebrow: {
      fontSize: 9,
      fontWeight: "900",
      letterSpacing: 1.4,
      color: p.accent,
      marginBottom: 6,
    },
    heading: { fontSize: 27, fontWeight: "900", color: p.text },
    theme: {
      marginLeft: "auto",
      width: 40,
      height: 40,
      borderRadius: 13,
      backgroundColor: p.panel2,
      alignItems: "center",
      justifyContent: "center",
    },
    themeText: { fontSize: 22, color: p.accent },
    add: {
      width: 42,
      height: 42,
      borderRadius: 13,
      backgroundColor: p.accent,
      alignItems: "center",
      justifyContent: "center",
    },
    addText: { fontSize: 27, color: "#101426" },
    tabs: {
      flexDirection: "row",
      marginHorizontal: 20,
      padding: 4,
      borderRadius: 14,
      backgroundColor: p.panel2,
      marginBottom: 13,
    },
    tab: {
      flex: 1,
      paddingHorizontal: 2,
      paddingVertical: 11,
      alignItems: "center",
      borderRadius: 11,
    },
    tabOn: { backgroundColor: p.panel },
    tabText: { fontSize: 13, fontWeight: "800", color: p.muted },
    tabTextOn: { color: p.text },
    calendar: {
      marginHorizontal: 18,
      backgroundColor: p.panel,
      borderRadius: 20,
      padding: 13,
      marginBottom: 12,
      borderWidth: 1,
      borderColor: p.border,
    },
    monthRow: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      marginBottom: 11,
    },
    arrow: { fontSize: 30, color: p.accent, paddingHorizontal: 8 },
    monthTitle: { fontSize: 15, fontWeight: "900", color: p.text },
    week: {
      flexDirection: "row",
      justifyContent: "space-around",
      marginBottom: 6,
    },
    weekday: {
      width: "13%",
      textAlign: "center",
      fontSize: 10,
      fontWeight: "800",
      color: p.muted,
    },
    days: { flexDirection: "row", flexWrap: "wrap" },
    day: {
      width: "14.28%",
      height: 35,
      alignItems: "center",
      justifyContent: "center",
      borderRadius: 10,
      marginBottom: 3,
    },
    dayOn: { backgroundColor: p.accent },
    dayText: { fontSize: 12, fontWeight: "700", color: p.text },
    dayTextOn: { color: "#101426" },
    dot: {
      width: 4,
      height: 4,
      borderRadius: 2,
      backgroundColor: p.accent,
      position: "absolute",
      bottom: 2,
    },
    strip: {
      flexDirection: "row",
      marginHorizontal: 18,
      gap: 4,
      marginBottom: 14,
    },
    slot: {
      flex: 1,
      borderRadius: 15,
      paddingVertical: 9,
      alignItems: "center",
      gap: 5,
      backgroundColor: p.panel,
    },
    hero: {
      marginHorizontal: 18,
      padding: 18,
      borderRadius: 22,
      marginBottom: 16,
      borderWidth: 1,
      borderColor: p.border,
    },
    row: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
    },
    weekNav: {
      flexDirection: "row",
      alignItems: "center",
      backgroundColor: p.panel2,
      borderRadius: 13,
    },
    todayButton: {
      minHeight: 40,
      justifyContent: "center",
      paddingHorizontal: 6,
    },
    jump: { fontSize: 13, fontWeight: "700", color: p.text },
    step: {
      width: 38,
      height: 40,
      justifyContent: "center",
      alignItems: "center",
    },
    chevron: { color: p.text, fontSize: 26, lineHeight: 29 },
    score: {
      color: p.text,
      fontSize: 38,
      fontWeight: "900",
      marginVertical: 8,
    },
    focus: { color: p.text, fontSize: 14, fontWeight: "600", marginTop: 16 },
    dateText: {
      fontSize: 15,
      fontWeight: "900",
      color: p.text,
    },
    progress: {
      backgroundColor: p.panel2,
      paddingHorizontal: 10,
      paddingVertical: 7,
      borderRadius: 10,
      color: p.accent,
      fontSize: 11,
      fontWeight: "900",
    },
    filters: {
      flexDirection: "row",
      flexWrap: "wrap",
      paddingHorizontal: 18,
      paddingBottom: 12,
      gap: 5,
    },
    filter: {
      flexGrow: 1,
      alignItems: "center",
      justifyContent: "center",
      minHeight: 36,
      paddingHorizontal: 6,
      borderRadius: 10,
      backgroundColor: p.panel,
      borderWidth: 1,
      borderColor: p.border,
    },
    filterOn: { backgroundColor: p.accent, borderColor: p.accent },
    filterText: { fontSize: 11, fontWeight: "800", color: p.muted },
    filterTextOn: { color: "#101426" },
    list: { paddingHorizontal: 18, paddingBottom: 25, flexGrow: 1 },
    task: {
      backgroundColor: p.panel,
      borderRadius: 16,
      padding: 12,
      marginBottom: 9,
      borderWidth: 1,
      borderColor: p.border,
    },
    taskDone: { opacity: 0.7 },
    check: {
      width: 23,
      height: 23,
      borderRadius: 8,
      borderWidth: 1.5,
      borderColor: p.muted,
      alignItems: "center",
      justifyContent: "center",
      marginRight: 9,
    },
    checkOn: { backgroundColor: p.accent, borderColor: p.accent },
    checkText: { color: "#101426", fontWeight: "900" },
    bar: { width: 3, alignSelf: "stretch", borderRadius: 3, marginRight: 9 },
    taskBody: { flex: 1 },
    titleRow: { flexDirection: "row", alignItems: "center", gap: 7 },
    taskTitle: { fontSize: 16, fontWeight: "800", color: p.text, flex: 1 },
    strike: { textDecorationLine: "line-through", color: p.muted },
    priorityDot: { width: 7, height: 7, borderRadius: 4 },
    meta: { fontSize: 10, color: p.muted, marginTop: 5, fontWeight: "700" },
    badges: {
      flexDirection: "row",
      alignItems: "center",
      gap: 7,
      marginTop: 7,
    },
    badge: { paddingHorizontal: 7, paddingVertical: 3, borderRadius: 6 },
    badgeText: { fontSize: 9, fontWeight: "900" },
    priText: { fontSize: 9, fontWeight: "900" },
    bell: { fontSize: 10 },
    remove: { paddingHorizontal: 4 },
    removeText: { fontSize: 22, color: p.muted },
    empty: { alignItems: "center", paddingHorizontal: 24, paddingTop: 12 },
    spark: { fontSize: 38, color: p.accent },
    emptyTitle: {
      fontSize: 20,
      fontWeight: "900",
      color: p.text,
      marginBottom: 7,
    },
    emptyText: {
      fontSize: 12,
      lineHeight: 19,
      textAlign: "center",
      color: p.muted,
      marginBottom: 12,
    },
    primary: {
      backgroundColor: p.accent,
      paddingVertical: 14,
      paddingHorizontal: 18,
      borderRadius: 13,
      alignItems: "center",
      marginTop: 12,
    },
    primaryText: { fontSize: 13, fontWeight: "900", color: "#101426" },
    backdrop: {
      flex: 1,
      backgroundColor: "rgba(0,0,0,.65)",
      justifyContent: "flex-end",
    },
    sheet: {
      height: "94%",
      backgroundColor: p.panel,
      borderTopLeftRadius: 26,
      borderTopRightRadius: 26,
      paddingHorizontal: 20,
      paddingTop: 20,
      paddingBottom: 25,
    },
    modalHead: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      marginBottom: 12,
    },
    modalTitle: { fontSize: 22, fontWeight: "900", color: p.text },
    close: { fontSize: 30, color: p.muted },
    field: {
      fontSize: 9,
      fontWeight: "900",
      letterSpacing: 1.2,
      color: p.muted,
      marginBottom: 7,
      marginTop: 12,
    },
    input: {
      backgroundColor: p.input,
      borderRadius: 12,
      paddingHorizontal: 13,
      paddingVertical: 12,
      fontSize: 13,
      color: p.text,
      borderWidth: 1,
      borderColor: p.border,
    },
    options: { flexDirection: "row", flexWrap: "wrap", gap: 7 },
    option: {
      flexDirection: "row",
      alignItems: "center",
      gap: 6,
      borderWidth: 1,
      borderColor: p.border,
      borderRadius: 10,
      paddingVertical: 8,
      paddingHorizontal: 10,
      backgroundColor: p.input,
    },
    optionOn: { borderColor: p.accent, backgroundColor: p.panel2 },
    optionText: { fontSize: 10, fontWeight: "800", color: p.muted },
    optionTextOn: { color: p.accent },
    miniDot: { width: 7, height: 7, borderRadius: 4 },
    switchRow: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      marginTop: 15,
    },
    switchCopy: { flex: 1, paddingRight: 10 },
    switchTitle: { fontSize: 12, fontWeight: "900", color: p.text },
    switchSub: { fontSize: 10, color: p.muted, marginTop: 4 },
    note: {
      fontSize: 9,
      lineHeight: 14,
      color: p.muted,
      marginTop: 12,
      marginBottom: 5,
    },
  });
}
