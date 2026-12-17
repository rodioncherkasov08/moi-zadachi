const test = require("node:test");
const assert = require("node:assert/strict");
const { combine, request } = require("./cloud");
test("Объединение сохраняет различные версии и не дублирует совпадающие задачи", () => {
  const original = { id: "1", title: "A" };
  const edit = { id: "1", title: "B" };
  const second = { id: "2", title: "C" };
  const items = combine([original, second], [edit, second]);
  assert.deepEqual(
    items.map((i) => i.title),
    ["A", "C", "B"],
  );
  assert.equal(new Set(items.map((i) => i.id)).size, 3);
  assert.equal(edit.id, "1");
});
test("Конфликт версий не считается успешной записью", async (t) => {
  t.mock.method(global, "fetch", async (url, params) => {
    assert.ok(url.startsWith("https://"));
    assert.equal(params.headers["X-Richday-Key"], "test");
    assert.equal(params.credentials, "omit");
    return new Response("{}", { status: 409 });
  });
  await assert.rejects(request("write", "test", { tasks: [], revision: 2 }), {
    status: 409,
  });
});
