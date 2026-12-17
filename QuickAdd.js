import React, { useState, useEffect } from "react";
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  Keyboard,
  Alert,
} from "react-native";
import { quickEntry, suggestedTime } from "./planner";

export default function QuickAdd({ date, isToday, onAdd, disabled, p, s }) {
  const [draft, setDraft] = useState("");
  const [fallback, setFallback] = useState(() => suggestedTime(isToday));
  useEffect(() => setFallback(suggestedTime(isToday)), [date, isToday]);
  const entry = quickEntry(draft, fallback);
  function submit() {
    if (disabled || !draft.trim()) return;
    if (!entry)
      return Alert.alert("Проверь время", "Укажи время от 00:00 до 23:59.");
    onAdd({
      ...entry,
      id: Date.now() + "-" + Math.random(),
      date,
      weekday: new Date(date + "T12:00:00").getDay(),
      doneDates: [],
      repeat: "once",
      priority: "normal",
      category: "personal",
      mins: 30,
      reminder: false,
      untilDone: false,
    });
    setDraft("");
    Keyboard.dismiss();
  }
  return (
    <View style={{ marginHorizontal: 18, marginBottom: 14 }}>
      <View style={[s.row, { gap: 8 }]}>
        <TextInput
          value={draft}
          onChangeText={setDraft}
          onFocus={() => setFallback(suggestedTime(isToday))}
          maxLength={300}
          accessibilityLabel="Быстрая задача"
          placeholder="Например, прогулка в 18:30"
          placeholderTextColor={p.muted}
          returnKeyType="done"
          onSubmitEditing={submit}
          style={[
            s.input,
            { flex: 1, height: 48, fontSize: 14, paddingVertical: 0 },
          ]}
        />
        <TouchableOpacity
          accessibilityLabel="Быстро добавить"
          disabled={disabled || !draft.trim()}
          onPress={submit}
          style={[
            s.add,
            {
              height: 48,
              width: 48,
              backgroundColor: draft.trim() ? p.accent : p.panel2,
            },
          ]}
        >
          <Text
            style={[s.addText, { color: draft.trim() ? "#101426" : p.muted }]}
          >
            ＋
          </Text>
        </TouchableOpacity>
      </View>
      {!!draft.trim() && (
        <Text style={[s.meta, { fontSize: 12, marginLeft: 4 }]}>
          {entry
            ? entry.time + " · Один раз · Без напоминания"
            : "Проверь время"}
        </Text>
      )}
    </View>
  );
}
