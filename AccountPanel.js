import React, { useState, useEffect } from "react";
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  Switch,
  Alert,
  Linking,
} from "react-native";
import { SITE, request } from "./cloud";
const mottos = [
  "Шаг за шагом",
  "Время для себя",
  "Люблю учиться",
  "Спорт каждый день",
  "Создаю новое",
];
const animals = ["Лиса", "Сова", "Кот", "Кит", "Енот", "Панда"];
export default function AccountPanel({ account, p, s }) {
  const { state, status, busy, sync, connect, logout, loaded } = account;
  const [code, setCode] = useState(""),
    [member, setMember] = useState(null),
    [people, setPeople] = useState([]),
    [more, setMore] = useState(false),
    [query, setQuery] = useState(""),
    [error, setError] = useState(""),
    [directory, setDirectory] = useState(false);
  const signed = state.tag && !state.expired;
  const api = (path, data) => request(path, state.secret, data);
  useEffect(() => {
    let active = true;
    setError("");
    setDirectory(false);
    setPeople([]);
    setMember(null);
    setCode("");
    if (signed)
      api("me")
        .then((v) => {
          if (active) setMember(v);
        })
        .catch((e) => {
          if (active) setError(e.message);
        });
    return () => {
      active = false;
    };
  }, [state.secret, signed]);
  const body = {
    fontSize: 14,
    lineHeight: 21,
    color: p.muted,
    marginVertical: 6,
  };
  const title = {
    fontSize: 19,
    fontWeight: "800",
    color: p.text,
    marginBottom: 6,
  };
  function button(label, fn, primary = false, disabled = false) {
    return (
      <TouchableOpacity
        disabled={disabled || busy || !loaded}
        style={[
          primary ? s.primary : s.option,
          {
            marginTop: 10,
            justifyContent: "center",
            paddingVertical: 12,
            opacity: disabled || busy ? 0.55 : 1,
          },
        ]}
        onPress={fn}
      >
        <Text
          style={primary ? s.primaryText : { color: p.text, fontWeight: "700" }}
        >
          {label}
        </Text>
      </TouchableOpacity>
    );
  }
  function choices(values, current, onPick) {
    return (
      <View style={[s.options, { marginVertical: 8 }]}>
        {values.map((v) => (
          <TouchableOpacity
            key={v}
            onPress={() => onPick(v)}
            style={[s.option, v === current && s.optionOn]}
          >
            <Text style={[s.optionText, v === current && s.optionTextOn]}>
              {v}
            </Text>
          </TouchableOpacity>
        ))}
      </View>
    );
  }
  function open() {
    Linking.openURL(SITE + "/#app").catch(() =>
      setError("Открой в браузере " + SITE),
    );
  }
  async function search(next = false) {
    setError("");
    setDirectory(true);
    try {
      const data = await api("people", {
        q: query.trim(),
        after: next ? people[people.length - 1]?.tag : "",
      });
      setPeople(next ? [...people, ...data.people] : data.people);
      setMore(data.more);
    } catch (e) {
      setError(e.message);
    }
  }
  return (
    <View style={{ paddingHorizontal: 18, paddingBottom: 24 }}>
      <View style={[s.hero, { marginHorizontal: 0, backgroundColor: p.panel }]}>
        <Text style={title}>
          {state.tag ? member?.alias || state.alias : "Вход в Richday"}
        </Text>
        {!!status && <Text style={body}>{status}</Text>}
        {!signed && (
          <>
            <Text style={body}>
              1. Войди через ChatGPT в браузере. В разделе «Профиль» нажми
              «Получить код» и скопируй его.
            </Text>
            {button("Открыть Richday в браузере", open, true)}
            <Text style={body}>
              2. Вставь одноразовый код сюда. Никому его не отправляй.
            </Text>
            <TextInput
              autoCapitalize="none"
              autoCorrect={false}
              value={code}
              onChangeText={setCode}
              style={s.input}
              placeholder="Одноразовый код"
              placeholderTextColor={p.muted}
              maxLength={32}
            />
            {button(
              "Войти и восстановить задачи",
              () => connect(code.trim().toLowerCase()),
              true,
              !/^[0-9a-f]{24}$/i.test(code.trim()),
            )}
            <Text style={body}>
              После входа задачи сохраняются на сервере Richday. Другие
              пользователи их не видят. Без входа задачи остаются на устройстве.
            </Text>
          </>
        )}
        {signed && (
          <>
            <Text style={body}>
              {state.dirty
                ? "Есть изменения только на телефоне. Не удаляй приложение до сохранения."
                : state.changed
                  ? "Последняя запись · " +
                    new Date(state.changed).toLocaleString("ru-RU")
                  : "Задач в облаке пока нет"}
            </Text>
            {state.conflict ? (
              <>
                {button("Объединить обе версии", () => sync("merge"), true)}
                {button("Заменить местные задачи облачными", () =>
                  Alert.alert(
                    "Загрузить копию?",
                    "Несохранённые изменения на телефоне будут потеряны.",
                    [
                      { text: "Отмена" },
                      { text: "Загрузить", onPress: () => sync("restore") },
                    ],
                  ),
                )}
              </>
            ) : (
              button("Синхронизировать", () => sync(), true)
            )}
            {button("Управление аккаунтом", open)}
          </>
        )}
        {!!state.tag &&
          button("Выйти", () =>
            Alert.alert(
              "Выйти из Richday?",
              state.dirty
                ? "Несохранённые изменения будут потеряны."
                : "На телефоне останутся только гостевые задачи.",
              [{ text: "Отмена" }, { text: "Выйти", onPress: logout }],
            ),
          )}
      </View>
      {signed && member && (
        <View
          style={[s.hero, { marginHorizontal: 0, backgroundColor: p.panel }]}
        >
          <Text style={title}>Мой профиль</Text>
          <Text style={body}>Псевдоним</Text>
          {choices(animals, member.alias.split(" ")[0], (v) =>
            setMember({ ...member, alias: v + " " + member.tag.slice(0, 6) }),
          )}
          <Text style={body}>Девиз</Text>
          {choices(mottos, mottos[member.motto], (v) =>
            setMember({ ...member, motto: mottos.indexOf(v) }),
          )}
          <View style={s.row}>
            <Text style={{ color: p.text, flex: 1 }}>
              Показывать меня в «Людях»
            </Text>
            <Switch
              value={!!member.listed}
              onValueChange={(listed) => setMember({ ...member, listed })}
            />
          </View>
          <Text style={body}>
            Виден только псевдоним и девиз. Почта и задачи скрыты.
          </Text>
          {button(
            "Сохранить профиль",
            async () => {
              try {
                setMember(
                  await api("profile", {
                    animal: member.alias.split(" ")[0],
                    motto: member.motto,
                    listed: !!member.listed,
                  }),
                );
                setError("");
                Alert.alert("Профиль сохранён");
              } catch (e) {
                setError(e.message);
              }
            },
            true,
          )}
        </View>
      )}
      {signed && (
        <View
          style={[s.hero, { marginHorizontal: 0, backgroundColor: p.panel }]}
        >
          <Text style={title}>Люди</Text>
          <TextInput
            style={s.input}
            value={query}
            onChangeText={setQuery}
            maxLength={32}
            placeholder="Псевдоним"
            placeholderTextColor={p.muted}
            onSubmitEditing={() => search()}
          />
          {button(query ? "Найти" : "Открытые профили", () => search())}
          {directory && !people.length && !error && (
            <Text style={body}>Пока нет подходящих профилей.</Text>
          )}
          {people.map((person) => (
            <TouchableOpacity
              key={person.tag}
              style={[s.option, { marginTop: 8 }]}
              onPress={() => Alert.alert(person.alias, mottos[person.motto])}
            >
              <Text style={{ color: p.text, fontWeight: "700" }}>
                {person.alias}
              </Text>
            </TouchableOpacity>
          ))}
          {more && button("Ещё", () => search(true))}
        </View>
      )}
      {!!error && <Text style={body}>{error}</Text>}
    </View>
  );
}
