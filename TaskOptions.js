import React from "react";
import { View, Text, TextInput, TouchableOpacity, Switch } from "react-native";
import { WEEK, DAY_NAMES, pickDay, nextChosenDay, localKey } from "./planner";

export function DayPicker({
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
}) {
  const first = days.length ? nextChosenDay(choice.base, days) : null;
  const stamp = (d) => localKey(d).split("-").reverse().slice(0, 2).join(".");
  const dateText = first
    ? (localKey(first) === localKey(new Date())
        ? "Сегодня"
        : DAY_NAMES[first.getDay()] + " " + stamp(first)) +
      ", " +
      time
    : "Выбери хотя бы один день";
  return (
    <>
      <Text style={s.field}>ДНИ НЕДЕЛИ</Text>
      <View style={{ flexDirection: "row", gap: 4 }}>
        {WEEK.map((day) => {
          const active = !interval && days.includes(day);
          return (
            <TouchableOpacity
              key={day}
              accessibilityLabel={"День " + DAY_NAMES[day]}
              accessibilityRole="checkbox"
              accessibilityState={{ checked: active }}
              onPress={() => {
                setIntervalMode(false);
                setDays(interval ? [day] : pickDay(days, day));
              }}
              style={{
                flex: 1,
                borderRadius: 11,
                alignItems: "center",
                justifyContent: "center",
                minHeight: 42,
                backgroundColor: active ? p.accent : p.panel2,
              }}
            >
              <Text
                style={{
                  fontWeight: "800",
                  fontSize: 13,
                  color: active ? "#101426" : p.text,
                }}
              >
                {DAY_NAMES[day]}
              </Text>
            </TouchableOpacity>
          );
        })}
      </View>
      <View style={[s.options, { marginTop: 8 }]}>
        {[
          [7, "Каждый день"],
          [5, "По будням"],
          [0, "Интервал"],
        ].map(([n, label]) => (
          <TouchableOpacity
            key={label}
            accessibilityLabel={label}
            style={[s.option, !n && interval && s.optionOn]}
            onPress={() => {
              setIntervalMode(!n);
              if (n) {
                setDays(WEEK.slice(0, n));
                setEveryWeek(true);
              }
            }}
          >
            <Text style={[s.optionText, !n && interval && s.optionTextOn]}>
              {label}
            </Text>
          </TouchableOpacity>
        ))}
      </View>
      {choice.canChoose && (
        <View style={[s.options, { marginTop: 8 }]}>
          {[
            [false, "С сегодняшнего дня"],
            [true, "С " + stamp(selected)],
          ].map(([calendar, label]) => (
            <TouchableOpacity
              key={label}
              accessibilityLabel={
                calendar ? "Начать с даты календаря" : "Начать сегодня"
              }
              accessibilityRole="button"
              accessibilityState={{ selected: calendar !== choice.fromToday }}
              onPress={() => setKeepCalendar(calendar)}
              style={[s.option, calendar !== choice.fromToday && s.optionOn]}
            >
              <Text
                style={[
                  s.optionText,
                  calendar !== choice.fromToday && s.optionTextOn,
                ]}
              >
                {label}
              </Text>
            </TouchableOpacity>
          ))}
        </View>
      )}
      {!interval && (
        <View style={s.switchRow}>
          <View style={s.switchCopy}>
            <Text style={s.switchTitle}>Повторять каждую неделю</Text>
            <Text
              accessibilityLiveRegion="polite"
              style={[s.switchSub, { fontSize: 12, color: p.text }]}
            >
              {dateText}
            </Text>
          </View>
          <Switch
            accessibilityLabel="Повторять каждую неделю"
            value={everyWeek}
            onValueChange={setEveryWeek}
            trackColor={{ true: p.accent }}
          />
        </View>
      )}
    </>
  );
}
export function ChecklistEditor({ items, setItems, p, s }) {
  function append() {
    setItems((rows) => [
      ...rows,
      { id: Date.now() + "-" + Math.random(), title: "", doneDates: [] },
    ]);
  }
  return (
    <>
      <Text style={s.field}>ПОДЗАДАЧИ</Text>
      {items.map((item, index) => (
        <View key={item.id} style={[s.row, { marginBottom: 6 }]}>
          <TextInput
            autoFocus={!item.title}
            accessibilityLabel={"Подзадача " + (index + 1)}
            value={item.title}
            placeholder={"Пункт " + (index + 1)}
            placeholderTextColor={p.muted}
            maxLength={300}
            style={[s.input, { flex: 1 }]}
            onChangeText={(title) =>
              setItems((rows) =>
                rows.map((row) =>
                  row.id === item.id ? { ...row, title } : row,
                ),
              )
            }
            returnKeyType="next"
            onSubmitEditing={() => {
              if (index === items.length - 1 && item.title.trim()) append();
            }}
          />
          <TouchableOpacity
            accessibilityLabel={"Удалить пункт " + (index + 1)}
            onPress={() =>
              setItems((rows) => rows.filter((row) => row.id !== item.id))
            }
            style={{ paddingHorizontal: 13 }}
          >
            <Text style={s.close}>×</Text>
          </TouchableOpacity>
        </View>
      ))}
      <TouchableOpacity
        accessibilityRole="button"
        accessibilityLabel="Добавить подзадачу"
        onPress={append}
        style={{
          borderRadius: 12,
          backgroundColor: p.panel2,
          padding: 12,
          alignItems: "center",
        }}
      >
        <Text style={{ color: p.accent, fontSize: 13, fontWeight: "800" }}>
          ＋ Добавить подзадачу
        </Text>
      </TouchableOpacity>
    </>
  );
}
export function Checklist({ task, date, toggle, p, s }) {
  if (!task.subtasks?.length) return null;
  const count = task.subtasks.filter((item) =>
    item.doneDates.includes(date),
  ).length;
  return (
    <View
      style={{
        borderTopWidth: 1,
        borderColor: p.border,
        marginTop: 10,
        paddingTop: 6,
      }}
    >
      <Text style={[s.meta, { marginBottom: 3 }]}>
        Подзадачи · {count} из {task.subtasks.length}
      </Text>
      {task.subtasks.map((item) => {
        const checked = item.doneDates.includes(date);
        return (
          <TouchableOpacity
            key={item.id}
            accessibilityRole="checkbox"
            accessibilityState={{ checked }}
            accessibilityLabel={"Пункт " + item.title}
            onPress={() => toggle(task, item.id)}
            style={[s.row, { minHeight: 42, paddingVertical: 4 }]}
          >
            <View style={[s.check, checked && s.checkOn]}>
              <Text style={s.checkText}>{checked ? "✓" : ""}</Text>
            </View>
            <Text
              style={[
                { color: p.text, fontSize: 14, flex: 1 },
                checked && s.strike,
              ]}
            >
              {item.title}
            </Text>
          </TouchableOpacity>
        );
      })}
    </View>
  );
}
