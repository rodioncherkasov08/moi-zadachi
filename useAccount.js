import { useEffect, useRef, useState } from "react";
import { Alert, AppState } from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import * as SecureStore from "expo-secure-store";
import { request, combine } from "./cloud";
const GUEST = "@moi_zadachi_v2",
  SESSION = "richday.session.v1";
const localKey = (tag) => (tag ? "@richday.tasks." + tag : GUEST);
const parse = (raw) =>
  raw ? JSON.parse(raw) : { tasks: [], revision: 0, dirty: false };
export function useAccount({ setDark, onReplace }) {
  const ref = useRef({ tasks: [], dirty: false, revision: 0 });
  const [state, render] = useState(ref.current);
  const [status, setStatus] = useState("");
  const [loaded, setLoaded] = useState(false);
  const [busy, setBusy] = useState(false);
  const running = useRef(false);
  const writes = useRef(Promise.resolve());
  function update(next) {
    ref.current = next;
    render(next);
    const { tasks, revision, dirty, changed, tag } = next;
    writes.current = writes.current
      .catch(() => {})
      .then(() =>
        AsyncStorage.setItem(
          localKey(tag),
          JSON.stringify({ tasks, revision, dirty, changed }),
        ),
      );
    writes.current.catch(() =>
      Alert.alert("Не удалось записать задачи на телефон"),
    );
    return writes.current;
  }
  function setTasks(edit) {
    const previous = ref.current;
    const tasks = edit(previous.tasks);
    update({ ...previous, tasks, dirty: !!previous.tag });
    if (previous.tag) setStatus("Ожидает сохранения");
  }
  async function locked(action) {
    if (running.current) return;
    running.current = true;
    setBusy(true);
    try {
      await action();
    } catch (e) {
      setStatus(e.message);
      if (e.status === 401 && ref.current.tag)
        render((ref.current = { ...ref.current, expired: true }));
      if (e.status === 409)
        render((ref.current = { ...ref.current, conflict: true }));
    } finally {
      running.current = false;
      setBusy(false);
    }
  }
  async function sync(mode = "sync") {
    if (!ref.current.tag || ref.current.expired) return;
    await locked(async () => {
      const start = ref.current;
      setStatus("Синхронизация…");
      if (!start.dirty || mode === "merge" || mode === "restore") {
        const remote = await request("read", start.secret);
        if (ref.current.tasks !== start.tasks) {
          setTimeout(() => sync(), 100);
          return;
        }
        if (remote.revision !== start.revision || mode !== "sync") {
          const tasks =
            mode === "merge"
              ? combine(remote.tasks, start.tasks)
              : remote.tasks;
          await update({
            ...start,
            ...remote,
            tasks,
            dirty: mode === "merge",
            conflict: false,
          });
          await onReplace(tasks);
        }
      }
      while (ref.current.dirty) {
        const snap = ref.current;
        const result = await request("write", snap.secret, {
          tasks: snap.tasks,
          revision: snap.revision,
        });
        await update({
          ...ref.current,
          ...result,
          dirty: ref.current.tasks !== snap.tasks,
          conflict: false,
        });
      }
      setStatus("Сохранено в облаке");
    });
  }
  useEffect(() => {
    let alive = true;
    (async () => {
      const guest = parse(await AsyncStorage.getItem(GUEST));
      const theme = await AsyncStorage.getItem("@richday.theme");
      if (!alive) return;
      setDark(theme === null ? (guest.dark ?? true) : theme === "dark");
      const stored = await SecureStore.getItemAsync(SESSION);
      const session = stored ? JSON.parse(stored) : null;
      const local = session
        ? parse(await AsyncStorage.getItem(localKey(session.tag)))
        : guest;
      if (!alive) return;
      ref.current = {
        tasks: local.tasks || [],
        revision: local.revision || 0,
        dirty: !!local.dirty,
        changed: local.changed,
        ...session,
      };
      render(ref.current);
      setLoaded(true);
      if (session) sync();
    })().catch(() =>
      Alert.alert(
        "Не удалось открыть хранилище",
        "Перезапусти приложение. Данные не перезаписаны.",
      ),
    );
    const listener = AppState.addEventListener("change", (v) => {
      if (v === "active" && ref.current.tag && !ref.current.conflict) sync();
    });
    return () => {
      alive = false;
      listener.remove();
    };
  }, []);
  useEffect(() => {
    if (!state.tag || !state.dirty || state.expired || state.conflict) return;
    const timer = setTimeout(() => sync(), 600);
    return () => clearTimeout(timer);
  }, [state.tasks, state.tag, state.expired, state.conflict]);
  function connect(code) {
    return locked(async () => {
      const previous = ref.current;
      const { secret } = await request("exchange", null, { code });
      const member = await request("me", secret);
      if (previous.tag && previous.tag !== member.tag) {
        await request("logout", secret);
        throw Error("Это другой аккаунт. Сначала выйди из текущего.");
      }
      const remote = await request("read", secret);
      const session = { secret, tag: member.tag, alias: member.alias };
      let tasks = remote.tasks,
        move = false;
      if ((!previous.tag && previous.tasks.length) || previous.dirty) {
        move = await new Promise((resolve) =>
          Alert.alert(
            "Задачи на телефоне",
            previous.tag
              ? "Объединить несохранённые задачи с облачной копией?"
              : "Перенести гостевые задачи в аккаунт " +
                  member.alias +
                  "? Они будут храниться на сервере Richday.",
            [
              {
                text: previous.tag ? "Отмена" : "Оставить гостю",
                onPress: () => resolve(false),
              },
              { text: "Объединить", onPress: () => resolve(true) },
            ],
          ),
        );
        if (previous.tag && !move) {
          await request("logout", secret);
          setStatus("Вход отменён");
          return;
        }
        if (move) tasks = combine(tasks, previous.tasks);
      }
      if (move)
        Object.assign(
          remote,
          await request("write", secret, { tasks, revision: remote.revision }),
        );
      await writes.current;
      await AsyncStorage.setItem(
        localKey(member.tag),
        JSON.stringify({ ...remote, tasks, dirty: false }),
      );
      await SecureStore.setItemAsync(SESSION, JSON.stringify(session));
      ref.current = { ...session, ...remote, tasks, dirty: false };
      render(ref.current);
      if (move && !previous.tag) await AsyncStorage.removeItem(GUEST);
      await onReplace(tasks);
      setStatus("Сохранено в облаке");
    });
  }
  function logout() {
    return locked(async () => {
      const old = ref.current;
      await writes.current;
      const guest = parse(await AsyncStorage.getItem(GUEST));
      await SecureStore.deleteItemAsync(SESSION);
      ref.current = { tasks: guest.tasks || [], revision: 0, dirty: false };
      render(ref.current);
      setStatus("");
      await AsyncStorage.removeItem(localKey(old.tag));
      await onReplace(ref.current.tasks);
      request("logout", old.secret).catch(() => {});
    });
  }
  return { state, loaded, busy, status, sync, setTasks, connect, logout };
}
