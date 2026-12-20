const test = require("node:test");
const assert = require("node:assert/strict");
const { loadLocal, exportTasks, readBackup } = require("./backup");
const task = {
  id: "a",
  title: "Прогулка",
  date: "2026-03-08",
  weekday: 0,
  time: "17:00",
  priority: "high",
  category: "health",
  repeat: "weekly",
  doneDates: ["2026-03-15"],
  mins: 30,
  reminder: true,
  untilDone: true,
};
test("Читаются исходная версия 3.0.4 и локальный формат 3.1", () => {
  assert.deepEqual(
    loadLocal(JSON.stringify({ tasks: [task], dark: false }), null),
    { tasks: [task], dark: false },
  );
  assert.deepEqual(
    loadLocal(
      JSON.stringify({ tasks: [task], dirty: false, revision: 0 }),
      "light",
    ),
    { tasks: [task], dark: false },
  );
  assert.deepEqual(loadLocal(null, null), { tasks: [], dark: true });
});
test("Копия сохраняет отметки и повторы, не назначает уведомления и не заменяет существующие задачи", () => {
  const text = exportTasks([task, task]);
  assert.deepEqual(readBackup(text, []), [
    { ...task, reminder: false, untilDone: false },
  ]);
  assert.deepEqual(readBackup(text, [{ ...task, title: "Другое" }]), []);
});
test("Повреждённая копия и неподдерживаемые даты отклоняются целиком", () => {
  for (const bad of [
    "{",
    "{}",
    exportTasks([task]).replace("03-08", "02-31"),
    exportTasks([task]).replace("17:00", "24:00"),
  ])
    assert.throws(() => readBackup(bad, []));
});

const { openLocal, KEY } = require("./backup");
test("Одна повреждённая задача не блокирует добавление, исходные данные сохранены", async () => {
  const legacy = { title: "Ранее", id: 42, time: "11:00", date: task.date };
  const raw = JSON.stringify({ tasks: [task, null, legacy], dark: false });
  const copies = new Map();
  const local = await openLocal(raw, null, {
    setItem: (key, value) => copies.set(key, value),
  });
  assert.equal(copies.size, 1);
  assert.equal(copies.has(KEY), false);
  assert.deepEqual([...copies.values()], [raw]);
  assert.equal(local.skipped, true);
  assert.equal(local.dark, false);
  assert.equal(local.tasks[1].id, "42");
  assert.equal(local.tasks[1].weekday, 0);
  local.tasks.push({ ...task, id: "new" });
  assert.deepEqual(
    loadLocal(JSON.stringify(local), null).tasks.map((t) => t.id),
    ["a", "42", "new"],
  );
});
test("При ошибке создания копии исходные записи не перезаписываются", async () => {
  await assert.rejects(
    openLocal("{", "dark", {
      setItem: async () => {
        throw new Error("storage full");
      },
    }),
    /storage full/,
  );
  const local = await openLocal(JSON.stringify({ tasks: [task] }), null, {});
  assert.deepEqual(local.tasks, [task]);
});

test("Выбранные дни и подзадачи сохраняются в копии вместе с отметками", () => {
  const data = {
    ...task,
    repeat: "days",
    everyWeek: true,
    weekdays: [1, 2, 5],
    subtasks: [{ id: "x", title: "Книга", doneDates: ["2026-03-16"] }],
  };
  const text = exportTasks([data]);
  assert.deepEqual(readBackup(text, []), [
    { ...data, reminder: false, untilDone: false },
  ]);
  for (const malformed of [
    { weekdays: [] },
    { weekdays: [1, 1] },
    { weekdays: [7] },
    { everyWeek: null },
    { subtasks: [{}] },
    { subtasks: [...data.subtasks, ...data.subtasks] },
  ]) {
    const file = JSON.parse(text);
    Object.assign(file.tasks[0], malformed);
    assert.throws(() => readBackup(JSON.stringify(file), []));
  }
});
