import React, { useState } from "react";
import { View, Text, Alert, TouchableOpacity, Platform } from "react-native";
import * as Files from "expo-file-system";
import * as Picker from "expo-document-picker";
import * as Sharing from "expo-sharing";
import { exportTasks, readBackup } from "./backup";

export default function LocalBackup({ tasks, loaded, setTasks, p }) {
  const [busy, setBusy] = useState(false);
  async function save() {
    setBusy(true);
    try {
      const name =
        "Richday-" + new Date().toISOString().replace(/[:.]/g, "-") + ".json";
      const text = exportTasks(tasks);
      if (Platform.OS === "android") {
        const saf = Files.StorageAccessFramework;
        const dir = await saf.requestDirectoryPermissionsAsync();
        if (!dir.granted) return;
        const file = await saf.createFileAsync(
          dir.directoryUri,
          name,
          "application/json",
        );
        await Files.writeAsStringAsync(file, text);
        Alert.alert("Копия сохранена", "Файл находится в выбранной папке.");
      } else {
        const path = Files.cacheDirectory + name;
        await Files.writeAsStringAsync(path, text);
        try {
          await Sharing.shareAsync(path, {
            mimeType: "application/json",
            UTI: "public.json",
          });
        } finally {
          await Files.deleteAsync(path, { idempotent: true });
        }
      }
    } catch {
      Alert.alert(
        "Не удалось сохранить копию",
        "Проверь свободное место и доступ к папке.",
      );
    } finally {
      setBusy(false);
    }
  }
  async function restore() {
    setBusy(true);
    let uri;
    try {
      const result = await Picker.getDocumentAsync({
        type: ["application/json", "text/plain", "application/octet-stream"],
        copyToCacheDirectory: true,
      });
      if (result.canceled) return;
      const file = result.assets[0];
      uri = file.uri;
      if (file.size > 1900000) return Alert.alert("Файл слишком большой");
      const fresh = readBackup(await Files.readAsStringAsync(uri), tasks);
      if (!fresh.length)
        return Alert.alert(
          "Новых задач нет",
          "Все задачи из этой копии уже добавлены.",
        );
      const bytes = encodeURIComponent(
        JSON.stringify([...tasks, ...fresh]),
      ).replace(/%[0-9A-F]{2}/g, "x").length;
      if (bytes > 1900000)
        return Alert.alert("Недостаточно места в списке задач");
      Alert.alert(
        "Восстановить задачи?",
        "Будет добавлено задач — " +
          fresh.length +
          ". Текущие задачи сохранятся. Напоминания можно включить в карточке.",
        [
          { text: "Отмена", style: "cancel" },
          {
            text: "Добавить",
            onPress: () =>
              setTasks((previous) => [
                ...previous,
                ...fresh.filter((t) => !previous.some((x) => x.id === t.id)),
              ]),
          },
        ],
      );
    } catch {
      Alert.alert(
        "Не удалось прочитать копию",
        "Выбери файл JSON, сохранённый в Richday. Текущие данные не изменены.",
      );
    } finally {
      if (uri && Files.cacheDirectory && uri.startsWith(Files.cacheDirectory))
        await Files.deleteAsync(uri, { idempotent: true }).catch(() => {});
      setBusy(false);
    }
  }
  return (
    <View style={{ alignItems: "center", marginTop: 12 }}>
      <TouchableOpacity
        disabled={busy || !loaded}
        accessibilityRole="button"
        onPress={() =>
          Alert.alert(
            "Резервная копия",
            "Сохрани файл в отдельной папке на телефоне до удаления приложения. Файл содержит текст задач без шифрования.",
            [
              { text: "Отмена", style: "cancel" },
              { text: "Восстановить", onPress: restore },
              { text: "Сохранить", onPress: save },
            ],
          )
        }
        style={{ padding: 12 }}
      >
        <Text style={{ fontWeight: "600", color: p.muted, fontSize: 13 }}>
          {busy ? "Подготовка…" : "Резервная копия"}
        </Text>
      </TouchableOpacity>
    </View>
  );
}
