const SITE = "https://richday-connect.silkytune16384.chatgpt.site";
async function request(action, key, body = {}) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 15000);
  try {
    const response = await fetch(SITE + "/api/" + action, {
      method: "POST",
      credentials: "omit",
      signal: controller.signal,
      headers: {
        "Content-Type": "application/json",
        ...(key ? { "X-Richday-Key": key } : {}),
      },
      body: JSON.stringify(body),
    });
    if (!response.ok) {
      const e = new Error(
        response.status === 401
          ? action === "exchange"
            ? "Код неверный или устарел. Получи новый код."
            : "Нужно снова войти в аккаунт."
          : response.status === 409
            ? "Копия изменилась на другом устройстве."
            : response.status === 413
              ? "Слишком большой список задач."
              : "Сервис не смог выполнить запрос.",
      );
      e.status = response.status;
      throw e;
    }
    return await response.json();
  } catch (e) {
    if (e.status) throw e;
    throw new Error("Нет связи с Richday. Проверь интернет.");
  } finally {
    clearTimeout(timer);
  }
}
// Keep both versions of a task on explicit conflict resolution.
function combine(remote, local) {
  const map = new Map(remote.map((t) => [t.id, t]));
  for (const t of local) {
    const existing = map.get(t.id);
    if (!existing) map.set(t.id, t);
    else if (JSON.stringify(existing) !== JSON.stringify(t)) {
      let id = t.id + "-copy";
      while (map.has(id)) id += "x";
      map.set(id, { ...t, id });
    }
  }
  return [...map.values()];
}
module.exports = { request, combine, SITE };
