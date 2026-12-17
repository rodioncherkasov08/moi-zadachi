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
