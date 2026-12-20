const KEY = "@moi_zadachi_v2";
const VERSION = 1;
function validDate(date) {
  if (typeof date !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(date))
    return false;
  const d = new Date(date + "T12:00:00Z");
  return Number.isFinite(d.getTime()) && d.toISOString().slice(0, 10) === date;
}
function validChecklist(items) {
  return (
    Array.isArray(items) &&
    items.every(
      (item) =>
        item &&
        typeof item.id === "string" &&
        item.id &&
        typeof item.title === "string" &&
        item.title.trim() &&
        Array.isArray(item.doneDates) &&
        item.doneDates.every(validDate),
    ) &&
    new Set(items.map((item) => item.id)).size === items.length
  );
}
function validate(task) {
  if (
    !task ||
    typeof task.id !== "string" ||
    !task.id ||
    typeof task.title !== "string" ||
    !task.title.trim() ||
    !validDate(task.date) ||
    typeof task.time !== "string" ||
    !/^([01]\d|2[0-3]):[0-5]\d$/.test(task.time) ||
    !["daily", "weekdays", "weekly", "custom", "once", "days"].includes(
      task.repeat,
    ) ||
    (task.repeat === "days" &&
      (!Array.isArray(task.weekdays) ||
        task.weekdays.length === 0 ||
        task.weekdays.length > 7 ||
        !task.weekdays.every(
          (day) => Number.isInteger(day) && day >= 0 && day <= 6,
        ) ||
        new Set(task.weekdays).size !== task.weekdays.length ||
        typeof task.everyWeek !== "boolean")) ||
    (task.subtasks !== undefined && !validChecklist(task.subtasks)) ||
    !["personal", "work", "study", "health", "home"].includes(task.category) ||
    !["low", "normal", "high", "urgent"].includes(task.priority) ||
    !Array.isArray(task.doneDates) ||
    !task.doneDates.every(validDate) ||
    !Number.isInteger(task.weekday) ||
    task.weekday < 0 ||
    task.weekday > 6 ||
    !Number.isFinite(task.mins) ||
    typeof task.reminder !== "boolean" ||
    typeof task.untilDone !== "boolean"
  ) {
    throw new Error("Некорректная задача в файле");
  }
  return task;
}
function loadLocal(raw, theme) {
  const saved = raw === null ? { tasks: [] } : JSON.parse(raw);
  if (!Array.isArray(saved?.tasks)) throw new Error("Неверный формат данных");
  return {
    tasks: saved.tasks.map(validate),
    dark: theme === null ? saved.dark !== false : theme === "dark",
  };
}
// Keep strict validation for file imports. Only repair the local list, and
// preserve the original bytes before allowing the first write to its key.
async function openLocal(raw, theme, storage) {
  try {
    return loadLocal(raw, theme);
  } catch {
    let saved;
    try {
      saved = JSON.parse(raw);
    } catch {
      saved = null;
    }
    const rows = Array.isArray(saved) ? saved : saved?.tasks;
    const tasks = [];
    let skipped = !Array.isArray(rows);
    for (const row of Array.isArray(rows) ? rows : []) {
      try {
        tasks.push(
          validate({
            repeat: "once",
            category: "personal",
            priority: "normal",
            weekday: new Date(row.date + "T12:00:00").getDay(),
            mins: 30,
            doneDates: [],
            reminder: false,
            untilDone: false,
            ...row,
            id: typeof row.id === "number" ? String(row.id) : row.id,
          }),
        );
      } catch {
        skipped = true;
      }
    }
    await storage.setItem(KEY + ".recovery." + Date.now(), raw);
    return {
      tasks,
      dark: theme === null ? saved?.dark !== false : theme === "dark",
      skipped,
    };
  }
}
function exportTasks(tasks) {
  return JSON.stringify({
    format: "Richday",
    version: VERSION,
    tasks: tasks.map(validate),
  });
}
function readBackup(raw, current) {
  const file = JSON.parse(raw);
  if (
    file?.format !== "Richday" ||
    file.version !== VERSION ||
    !Array.isArray(file.tasks)
  )
    throw new Error("Неверный формат копии");
  const known = new Set(current.map((t) => t.id)),
    fresh = [];
  for (const task of file.tasks) {
    validate(task);
    if (known.has(task.id)) continue;
    known.add(task.id);
    // Never schedule notifications from an imported file without permission.
    fresh.push({ ...task, reminder: false, untilDone: false });
  }
  return fresh;
}
module.exports = { KEY, openLocal, loadLocal, exportTasks, readBackup };
