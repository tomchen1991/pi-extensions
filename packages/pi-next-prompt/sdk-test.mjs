// Run with PI_SDK_DIR pointing at an installed pi-coding-agent package.
import assert from "node:assert/strict";
import { pathToFileURL } from "node:url";
import path from "node:path";
const base = process.env.PI_SDK_DIR;
if (!base) throw Error("Set PI_SDK_DIR to your installed pi-coding-agent package");
const { loadExtensions } = await import(pathToFileURL(path.join(base, "dist/core/extensions/loader.js")));
const loaded = await loadExtensions([new URL("./extension.mjs", import.meta.url).pathname], process.cwd());
assert.deepEqual(loaded.errors, []);
const { handlers, commands } = loaded.extensions[0];
const manual = () => commands.get("next-prompt").handler("", ctx);
const emit = async (name, event = {}) => {
  for (const handler of handlers.get(name) ?? []) await handler(event, ctx);
};
let editor;
let calls = 0;
let lastStatus;
const initialModel = { provider: "fake-codex", id: "fake-main" };
const switchedModel = { provider: "fake-openai", id: "fake-main" };
const reply = text => ({ stopReason: "stop", content: [{ type: "text", text }] });
const flush = () => new Promise(resolve => setImmediate(resolve));
const ctx = {
  mode: "tui", model: initialModel, isIdle: () => true,
  ui: {
    theme: { fg: (_color, text) => text },
    setStatus(_key, value) { lastStatus = value; },
    notify() {},
    setEditorComponent(factory) {
      if (!factory) return;
      editor = factory({ requestRender() {}, terminal: { rows: 40, columns: 80 } },
        { borderColor: text => text, selectList: {} }, { matches: () => false });
    },
  },
  sessionManager: { getSessionId: () => "test-session-id", getBranch: () => [
    { type: "message", message: { role: "user", content: "实现功能" } },
    { type: "message", message: { role: "assistant", stopReason: "stop", content: [{ type: "text", text: "完成" }] } },
  ] },
  modelRegistry: {
    streamSimple(model, context, options) {
      assert.equal(model, ctx.model);
      assert.equal(options.reasoning, "off");
      assert.equal(options.sessionId, "test-session-id");
      assert.equal(context.tools, undefined);
      calls++;
      return { result: async () => reply("补充测试 🙂") };
    },
  },
};
await emit("session_start");
editor.focused = true;
await emit("agent_settled");
await flush();
assert.equal(editor.getText(), "");
assert.ok(editor.render(80).join("\n").includes("补充测试"));
for (const width of [4, 8, 20, 80]) editor.render(width);
editor.handleInput("\t");
assert.equal(editor.getText(), "补充测试 🙂");
editor.setText("");
await emit("agent_settled");
await flush();
editor.handleInput("x");
assert.equal(editor.getText(), "x");
assert.ok(!editor.render(80).join("\n").includes("补充测试"));
editor.setText("");
assert.ok(!editor.render(80).join("\n").includes("补充测试"));
await emit("agent_settled", { aborted: true });
assert.equal(calls, 2);
assert.equal(ctx.model, initialModel); // Main conversation model is unchanged.

const streamSimple = ctx.modelRegistry.streamSimple;
let oldSignal;
let finishOld;
ctx.modelRegistry.streamSimple = (model, _context, { signal }) => {
  assert.equal(model, initialModel);
  oldSignal = signal;
  return { result: () => new Promise(resolve => { finishOld = resolve; }) };
};
await emit("agent_settled");
assert.ok(lastStatus.includes("fake-codex/fake-main"));
ctx.model = switchedModel;
await emit("model_select", { model: switchedModel, previousModel: initialModel });
assert.equal(oldSignal.aborted, true);
ctx.modelRegistry.streamSimple = streamSimple;
await manual();
await flush();
assert.equal(calls, 3);
finishOld(reply("过时的建议"));
await flush();
assert.ok(editor.render(80).join("\n").includes("补充测试"));
assert.equal(ctx.model, switchedModel);

ctx.model = undefined;
await manual();
assert.ok(lastStatus.includes("未选择主对话模型"));
assert.equal(calls, 3);
assert.ok(!editor.render(80).join("\n").includes("补充测试"));

ctx.model = switchedModel;
ctx.modelRegistry.streamSimple = () => ({ result: async () => ({ stopReason: "error", errorMessage: "test provider unavailable", content: [] }) });
await emit("agent_settled");
await flush();
assert.ok(lastStatus.includes("test provider unavailable"));
assert.equal(editor.getText(), "");
await emit("session_shutdown");
console.log("SDK smoke passed: load, ghost render, Tab accept, dismissal, model switch, session id, missing model, provider error, cleanup");
