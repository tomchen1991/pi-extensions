# 下一句自动建议

Agent 完成回复后，使用 Pi 当前选中的主对话模型单次生成下一句用户提示词。手动生成也使用当时选中的模型。建议请求使用 `reasoning: "off"`，不改变主对话的模型或思考设置。只读取当前分支最近 12 条用户/Agent 文本（每条最多 6000 字符），排除思考、工具调用轮次、工具结果和图片。不跑 ReAct，不启用工具，不把建议写入会话。

- 空输入框显示灰字；Tab 接受，可继续修改，Enter 才发送。
- 任意其他按键使建议消失，并取消未完成的请求；删除输入也不会让旧建议回来。
- 已有草稿、非 TUI 模式、被中止的回复不生成建议。
- 生成中、请求失败和 30 秒超时会显示在状态栏，不打断输入；切模型、换分支、启动新任务和退出会取消请求。
- 每条建议会将上述文本发送给当前模型的服务方，沿用 Pi 的配置与认证，额外调用一次，可能消耗额度或产生费用。不需要单独配置 DeepSeek；未选择模型或调用失败时会显示状态，不会换模型重试。

## 使用

在仓库根目录临时加载：

```sh
pi -e ./packages/pi-next-prompt/extension.mjs
```

安装到个人 Pi（可选）：

```sh
pi install ./packages/pi-next-prompt
```

要求支持 `agent_settled`、`modelRegistry.streamSimple`、`CustomEditor` 的当前 Pi SDK。插件使用自定义编辑器，因此不能与其他替换主编辑器的插件同时使用。灰字为单行，窄屏截断显示，Tab 接受完整建议（最多 300 字符）。

## 排查

安装或修改代码后运行 `/reload`。回复结束后状态栏会显示「下一句：生成中 · 供应商/模型 ID」。生成速度取决于当前模型、上下文和服务状态。

- `/next-prompt`：使用最近对话手动生成建议。
- `/next-prompt status`：检查插件是否加载及最近状态。
- 如果命令不存在，插件尚未加载；如果请求失败，状态栏显示错误原因。

## 测试

```sh
npx vitest run packages/pi-next-prompt/core.test.ts
PI_SDK_DIR=/absolute/path/to/pi-coding-agent node packages/pi-next-prompt/sdk-test.mjs
```

SDK 冒烟测试使用真实扩展加载器和编辑器、模拟模型响应，不发起付费 API 请求。
