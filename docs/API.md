# OpenClaw 接口文档

> 版本: 1.0 | 更新日期: 2026-04-05

---

## 目录

1. [Gateway WebSocket API](#1-gateway-websocket-api)
2. [Gateway HTTP API](#2-gateway-http-api)
3. [Plugin SDK API](#3-plugin-sdk-api)
4. [CLI API](#4-cli-api)
5. [内部模块接口](#5-内部模块接口)

---

## 1. Gateway WebSocket API

Gateway 提供基于 WebSocket 的双向通信协议。

### 1.1 连接建立

**Endpoint**: `ws://host:port` 或 `wss://host:port`

**握手流程**:

1. 服务端发送 Challenge:
```json
{
  "type": "event",
  "event": "connect.challenge",
  "payload": {
    "nonce": "random-string",
    "ts": 1737264000000
  }
}
```

2. 客户端发送 Connect 请求:
```json
{
  "type": "req",
  "id": "unique-id",
  "method": "connect",
  "params": {
    "minProtocol": 3,
    "maxProtocol": 3,
    "client": {
      "id": "cli",
      "version": "1.2.3",
      "platform": "macos",
      "mode": "operator"
    },
    "role": "operator",
    "scopes": ["operator.read", "operator.write"],
    "auth": {
      "token": "gateway-auth-token"
    },
    "device": {
      "id": "device-fingerprint",
      "publicKey": "base64-encoded-key",
      "signature": "base64-encoded-signature",
      "signedAt": 1737264000000,
      "nonce": "challenge-nonce"
    }
  }
}
```

3. 服务端响应:
```json
{
  "type": "res",
  "id": "unique-id",
  "ok": true,
  "payload": {
    "type": "hello-ok",
    "protocol": 3,
    "auth": {
      "deviceToken": "issued-device-token",
      "role": "operator",
      "scopes": ["operator.read", "operator.write"]
    },
    "policy": {
      "tickIntervalMs": 15000
    }
  }
}
```

### 1.2 请求/响应格式

**请求帧**:
```typescript
interface Request {
  type: "req";
  id: string;           // 唯一请求ID
  method: string;      // 方法名
  params?: object;      // 方法参数
}
```

**响应帧**:
```typescript
interface Response {
  type: "res";
  id: string;          // 对应请求ID
  ok: boolean;         // 是否成功
  payload?: object;    // 成功时返回
  error?: {
    code: string;
    message: string;
    details?: object;
  };
}
```

**事件帧**:
```typescript
interface Event {
  type: "event";
  event: string;       // 事件名
  payload?: object;    // 事件载荷
  seq?: number;        // 序列号
  stateVersion?: number;
}
```

### 6.2 核心 RPC 方法 (完整列表)

**基础系统方法**

| 方法 | 参数 | 说明 | 权限 |
|------|------|------|------|
| `health` | - | 获取Gateway健康状态 | read |
| `status` | - | 获取Gateway完整状态 | read |
| `gateway.identity.get` | - | 获取Gateway设备身份 | read |
| `system-presence` | - | 获取系统在线状态 | read |
| `system-event` | `{event, payload?}` | 发送系统事件 | write |

**会话管理** *(17个方法)*

| 方法 | 参数 | 说明 | 权限 |
|------|------|------|------|
| `sessions.list` | `{limit?, activeMinutes?, includeDerivedTitles?, includeLastMessage?, label?, agentId?, search?}` | 列出所有会话 | read |
| `sessions.create` | `{key?, agentId?, label?, model?, parentSessionKey?, task?, message?}` | 创建新会话 | write |
| `sessions.get` | `{key}` | 获取会话详情 | read |
| `sessions.send` | `{key, message, thinking?, attachments?, timeoutMs?, idempotencyKey?}` | 发送消息到会话 | write |
| `sessions.subscribe` | `{sessionKey}` | 订阅会话变更 | read |
| `sessions.unsubscribe` | `{sessionKey}` | 取消订阅 | read |
| `sessions.messages.subscribe` | `{key}` | 订阅会话消息 | read |
| `sessions.messages.unsubscribe` | `{key}` | 取消消息订阅 | read |
| `sessions.preview` | `{keys, limit?, maxChars?}` | 获取会话预览 | read |
| `sessions.resolve` | `{key?, sessionId?, label?, agentId?, spawnedBy?, includeGlobal?}` | 解析会话键 | read |
| `sessions.abort` | `{key, runId?}` | 中止运行中的会话 | write |
| `sessions.patch` | `{key, label?, thinkingLevel?, fastMode?, verboseLevel?, model?, ...}` | 更新会话设置 | write |
| `sessions.reset` | `{key, reason?}` | 重置会话 | write |
| `sessions.delete` | `{key, deleteTranscript?}` | 删除会话 | write |
| `sessions.compact` | `{key, maxLines?}` | 压缩会话历史 | write |
| `sessions.usage` | `{key?, startDate?, endDate?, mode?, utcOffset?, limit?, includeContextWeight?}` | 获取使用统计 | read |
| `sessions.usage.timeseries` | `{key, startDate, endDate}` | 获取使用时序数据 | read |
| `sessions.usage.logs` | `{key, limit?}` | 获取使用日志 | read |

**聊天操作** *(4个方法)*

| 方法 | 参数 | 说明 | 权限 |
|------|------|------|------|
| `chat.send` | `{key, message, thinking?, attachments?, timeoutMs?}` | 发送聊天消息 | write |
| `chat.abort` | `{key, runId?}` | 中止聊天 | write |
| `chat.history` | `{key, limit?}` | 获取聊天历史 | read |
| `chat.inject` | `{key, message}` | 注入消息 | write |

**智能体管理** *(10个方法)*

| 方法 | 参数 | 说明 | 权限 |
|------|------|------|------|
| `agents.list` | - | 列出所有智能体 | read |
| `agents.create` | `{id, name?, workspaceDir?}` | 创建智能体 | admin |
| `agents.update` | `{id, patch}` | 更新智能体 | admin |
| `agents.delete` | `{id}` | 删除智能体 | admin |
| `agents.files.list` | `{agentId}` | 列出智能体文件 | read |
| `agents.files.get` | `{agentId, path}` | 获取文件内容 | read |
| `agents.files.set` | `{agentId, path, content}` | 设置文件内容 | admin |
| `agent.identity.get` | `{agentId?}` | 获取助手身份 | read |
| `agent.wait` | `{runId, timeoutMs?}` | 等待运行完成 | read |
| `agent` | `{message, deliver?, agentId?}` | 直接执行Agent | write |

**模型与工具** *(3个方法)*

| 方法 | 参数 | 说明 | 权限 |
|------|------|------|------|
| `models.list` | - | 获取可用模型列表 | read |
| `tools.catalog` | `{agentId?}` | 获取工具目录 | read |
| `tools.effective` | `{sessionKey}` | 获取会话有效工具 | read |

**技能管理** *(6个方法)*

| 方法 | 参数 | 说明 | 权限 |
|------|------|------|------|
| `skills.status` | `{agentId?}` | 获取技能状态 | read |
| `skills.search` | `{query}` | 搜索技能 | read |
| `skills.detail` | `{slug}` | 获取技能详情 | read |
| `skills.bins` | - | 获取技能可执行文件 | read |
| `skills.install` | `{slug, version?, source?}` | 安装技能 | admin |
| `skills.update` | `{slug, version?}` | 更新技能 | admin |

**渠道管理** *(2个方法)*

| 方法 | 参数 | 说明 | 权限 |
|------|------|------|------|
| `channels.status` | - | 获取渠道状态列表 | read |
| `channels.logout` | `{channelId}` | 登出指定渠道 | admin |

**配置管理** *(6个方法)*

| 方法 | 参数 | 说明 | 权限 |
|------|------|------|------|
| `config.get` | - | 获取当前配置 | read |
| `config.set` | `{config}` | 设置完整配置 | admin |
| `config.patch` | `{patch}` | 补丁更新配置 | admin |
| `config.apply` | `{config}` | 应用配置(验证后) | admin |
| `config.schema` | - | 获取配置Schema | read |
| `config.schema.lookup` | `{path}` | 查询路径Schema | read |

**定时任务** *(7个方法)*

| 方法 | 参数 | 说明 | 权限 |
|------|------|------|------|
| `cron.list` | - | 列出所有Cron任务 | read |
| `cron.status` | `{id}` | 获取任务状态 | read |
| `cron.add` | `{spec, handler, params?}` | 添加Cron任务 | admin |
| `cron.update` | `{id, patch}` | 更新任务 | admin |
| `cron.remove` | `{id}` | 删除任务 | admin |
| `cron.run` | `{id}` | 手动运行任务 | write |
| `cron.runs` | `{id, limit?}` | 获取任务运行记录 | read |

**TTS语音** *(6个方法)*

| 方法 | 参数 | 说明 | 权限 |
|------|------|------|------|
| `tts.status` | - | 获取TTS状态 | read |
| `tts.providers` | - | 获取TTS提供商 | read |
| `tts.enable` | - | 启用TTS | write |
| `tts.disable` | - | 禁用TTS | write |
| `tts.convert` | `{text, voice?}` | 文本转语音 | write |
| `tts.setProvider` | `{provider}` | 设置TTS提供商 | admin |

**Talk对话模式** *(3个方法)*

| 方法 | 参数 | 说明 | 权限 |
|------|------|------|------|
| `talk.config` | `{includeSecrets?}` | 获取Talk配置 | read |
| `talk.speak` | `{text}` | 语音合成 | write |
| `talk.mode` | `{mode}` | 设置对话模式 | write |

**设备管理** *(6个方法)*

| 方法 | 参数 | 说明 | 权限 |
|------|------|------|------|
| `device.pair.list` | - | 列出已配对设备 | read |
| `device.pair.approve` | `{deviceId, scopes?}` | 审批设备配对 | pairing |
| `device.pair.reject` | `{deviceId}` | 拒绝配对 | pairing |
| `device.pair.remove` | `{deviceId}` | 移除设备 | pairing |
| `device.token.rotate` | `{deviceId, scopes?}` | 轮换设备令牌 | pairing |
| `device.token.revoke` | `{deviceId}` | 撤销设备令牌 | pairing |

**节点管理** *(16个方法)*

| 方法 | 参数 | 说明 | 权限 |
|------|------|------|------|
| `node.pair.request` | `{deviceId, caps?, commands?}` | 请求节点配对 | write |
| `node.pair.list` | - | 列出节点 | read |
| `node.pair.approve` | `{requestId, scopes?}` | 审批节点 | pairing |
| `node.pair.reject` | `{requestId}` | 拒绝节点 | pairing |
| `node.pair.verify` | `{requestId}` | 验证节点 | pairing |
| `node.list` | - | 列出已连接节点 | read |
| `node.describe` | `{nodeId}` | 获取节点详情 | read |
| `node.rename` | `{nodeId, label}` | 重命名节点 | admin |
| `node.invoke` | `{nodeId, command, params?}` | 调用节点命令 | write |
| `node.invoke.result` | `{requestId}` | 获取调用结果 | read |
| `node.event` | `{nodeId, event, payload?}` | 发送节点事件 | write |
| `node.pending.drain` | `{nodeId}` | 排空待处理队列 | write |
| `node.pending.enqueue` | `{nodeId, work}` | 添加待处理工作 | write |
| `node.pending.pull` | `{nodeId, limit?}` | 拉取待处理工作 | read |
| `node.pending.ack` | `{nodeId, workId}` | 确认工作完成 | write |
| `node.canvas.capability.refresh` | `{nodeId}` | 刷新Canvas能力 | write |

**审批管理** *(10个方法)*

| 方法 | 参数 | 说明 | 权限 |
|------|------|------|------|
| `exec.approvals.get` | - | 获取执行审批策略 | read |
| `exec.approvals.set` | `{policy}` | 设置审批策略 | admin |
| `exec.approval.request` | `{command, cwd?, env?}` | 请求执行审批 | write |
| `exec.approval.waitDecision` | `{requestId, timeoutMs?}` | 等待审批决策 | read |
| `exec.approval.resolve` | `{requestId, decision}` | 审批决策 | approvals |
| `exec.approvals.node.get` | `{nodeId}` | 获取节点审批策略 | read |
| `exec.approvals.node.set` | `{nodeId, policy}` | 设置节点审批 | admin |
| `plugin.approval.request` | `{pluginId, action, params?}` | 请求插件审批 | write |
| `plugin.approval.waitDecision` | `{requestId, timeoutMs?}` | 等待插件审批 | read |
| `plugin.approval.resolve` | `{requestId, decision}` | 插件审批决策 | approvals |

**密钥管理** *(2个方法)*

| 方法 | 参数 | 说明 | 权限 |
|------|------|------|------|
| `secrets.reload` | - | 重新加载密钥 | admin |
| `secrets.resolve` | `{commands?}` | 解析命令密钥 | read |

**向导流程** *(4个方法)*

| 方法 | 参数 | 说明 | 权限 |
|------|------|------|------|
| `wizard.start` | `{step?}` | 启动引导向导 | admin |
| `wizard.next` | `{input?}` | 引导下一步 | admin |
| `wizard.cancel` | - | 取消引导 | admin |
| `wizard.status` | - | 获取引导状态 | read |

**更新与日志** *(4个方法)*

| 方法 | 参数 | 说明 | 权限 |
|------|------|------|------|
| `update.run` | - | 检查并执行更新 | admin |
| `logs.tail` | `{limit?, filter?}` | 获取日志尾部 | read |
| `voicewake.get` | - | 获取语音唤醒配置 | read |
| `voicewake.set` | `{triggers}` | 设置语音唤醒 | admin |

**使用统计** *(2个方法)*

| 方法 | 参数 | 说明 | 权限 |
|------|------|------|------|
| `usage.status` | - | 获取使用量状态 | read |
| `usage.cost` | `{startDate, endDate}` | 获取使用成本 | read |

**发送操作** *(2个方法)*

| 方法 | 参数 | 说明 | 权限 |
|------|------|------|------|
| `send` | `{to, message, channel?}` | 发送消息到目标 | write |
| `wake` | `{text, immediate?}` | 计划唤醒文本 | write |

**诊断** *(1个方法)*

| 方法 | 参数 | 说明 | 权限 |
|------|------|------|------|
| `doctor.memory.status` | - | 获取内存状态 | read |

**心跳管理** *(2个方法)*

| 方法 | 参数 | 说明 | 权限 |
|------|------|------|------|
| `last-heartbeat` | - | 获取最后心跳 | read |
| `set-heartbeats` | `{enabled}` | 设置心跳开关 | admin |

---

## 2. Gateway HTTP API

### 2.1 端点列表

| 方法 | 路径 | 说明 | 认证 |
|------|------|------|------|
| GET | `/health` | 健康检查 | 无 |
| GET | `/api/v1/status` | 网关状态 | read |
| POST | `/api/v1/sessions/send` | 发送消息 | write |
| GET | `/api/v1/sessions/:key/messages` | 获取消息历史 | read |
| POST | `/api/v1/config/set` | 设置配置 | admin |
| GET | `/api/v1/channels/status` | 渠道状态 | read |

### 2.2 HTTP 认证

HTTP API 使用 Bearer Token 认证:

```http
GET /api/v1/status HTTP/1.1
Host: localhost:18789
Authorization: Bearer <device-token>
```

### 2.3 OpenAPI 规范

详细的 OpenAPI 规范位于 `docs/openapi.yaml`。

---

## 3. Plugin SDK API

### 3.1 入口点

```typescript
// 插件主入口
import type { OpenClawPluginDefinition } from "openclaw/plugin-sdk/plugin-entry";

// 插件定义
const plugin: OpenClawPluginDefinition = {
  id: "my-plugin",
  name: "My Plugin",
  version: "1.0.0",
  description: "My plugin description",
  
  // 兼容性
  minHostVersion?: "1.0.0",
  openclaw?: ">=1.0.0",
  
  // 注册入口
  register(api: OpenClawPluginApi) {
    // 注册能力...
  },
  
  // 激活入口 (register的别名)
  activate?(api: OpenClawPluginApi) {
    // 激活逻辑...
  },
};

export default plugin;
```

### 3.2 Provider 注册

```typescript
// 注册文本推理Provider
api.registerProvider({
  id: "my-provider",
  label: "My Provider",
  description: "My custom provider",
  
  // 认证配置
  auth: [
    { type: "apiKey", label: "API Key", envVar: "MY_PROVIDER_API_KEY" },
    { type: "oauth", label: "OAuth", config: { /* OAuth配置 */ } },
  ],
  
  // 模型目录
  catalog: {
    order: "simple" | "priority" | "manual",
    run: async (ctx) => {
      const apiKey = ctx.resolveProviderApiKey("my-provider");
      if (!apiKey) return null;
      
      // 返回模型列表
      return {
        provider: {
          id: "my-provider",
          label: "My Provider",
          baseUrl: "https://api.myprovider.com/v1",
          apiKey,
          api: "openai-completions",
          models: [
            { id: "gpt-4", name: "GPT-4", cost: { input: 0.03, output: 0.06 } },
            { id: "gpt-3.5", name: "GPT-3.5", cost: { input: 0.001, output: 0.002 } },
          ],
        },
      };
    },
  },
  
  // 动态模型解析 (用于pass-through provider)
  resolveDynamicModel: (ctx) => ({
    id: ctx.modelId,
    name: ctx.modelId,
    provider: "my-provider",
    api: "openai-completions",
    baseUrl: "https://api.myprovider.com/v1",
    reasoning: false,
    input: ["text"],
    cost: { input: 0, output: 0, cacheRead: 0, cacheWrite: 0 },
    contextWindow: 128000,
    maxTokens: 8192,
  }),
});

// 注册语音Provider
api.registerSpeechProvider({
  id: "my-speech",
  label: "My Speech",
  
  isConfigured: ({ config }) => Boolean(config.messages?.tts),
  
  synthesize: async (req) => {
    // 合成语音
    const audioBuffer = await myTtsApi.synthesize(req.text, req.voice);
    
    return {
      audioBuffer,
      outputFormat: "mp3",
      fileExtension: ".mp3",
      voiceCompatible: true,
    };
  },
  
  listVoices: async () => {
    // 返回可用声音列表
    return [
      { id: "voice-1", name: "Voice 1", locale: "en-US", gender: "female" },
      { id: "voice-2", name: "Voice 2", locale: "en-US", gender: "male" },
    ];
  },
});

// 注册媒体理解Provider
api.registerMediaUnderstandingProvider({
  id: "my-media",
  capabilities: ["image", "audio", "video"],
  
  describeImage: async (req) => {
    const result = await myVisionApi.analyze(req.imageUrl || req.imageBase64);
    return { text: result.description };
  },
  
  transcribeAudio: async (req) => {
    const result = await myWhisperApi.transcribe(req.audioUrl || req.audioBuffer);
    return { text: result.text };
  },
  
  describeVideo: async (req) => {
    const result = await myVideoApi.analyze(req.videoUrl);
    return { text: result.description };
  },
});
```

### 3.3 工具注册

```typescript
// 注册工具
api.addTool({
  name: "my_tool",
  description: "Performs a custom action",
  schema: {
    type: "object",
    properties: {
      input: {
        type: "string",
        description: "Input text",
      },
      count: {
        type: "number",
        description: "Count",
        default: 1,
      },
    },
    required: ["input"],
  },
  
  // 工具处理函数
  handler: async (params, ctx) => {
    // params: 解析后的参数
    // ctx: 工具执行上下文
    
    const result = await performAction(params.input, params.count);
    
    return {
      success: true,
      result,
      metadata: {
        executionTime: Date.now() - ctx.startTime,
      },
    };
  },
  
  // 可选: 权限要求
  permissions?: ["read:filesystem", "write:network"],
  
  // 可选: 工作区限制
  workspaceOnly?: false,
});
```

### 3.4 钩子注册

```typescript
// 注册钩子
api.addHook("before_agent_start", async (ctx) => {
  // Agent启动前处理
  console.log("Agent starting with session:", ctx.sessionKey);
});

api.addHook("after_agent_reply", async (ctx) => {
  // Agent回复后处理
  console.log("Agent replied:", ctx.reply.substring(0, 100));
});

api.addHook("before_tool_call", async (ctx) => {
  // 工具调用前处理
  console.log("Tool call:", ctx.toolName, ctx.params);
});

api.addHook("after_tool_call", async (ctx) => {
  // 工具调用后处理
  console.log("Tool result:", ctx.result);
});

api.addHook("on_error", async (ctx) => {
  // 错误处理
  console.error("Error occurred:", ctx.error);
});
```

### 3.5 HTTP 路由注册

```typescript
// 注册HTTP路由
api.addRoute("GET", "/my-plugin/status", async (req, res) => {
  const status = await getMyPluginStatus();
  res.json({ status });
});

api.addRoute("POST", "/my-plugin/action", async (req, res) => {
  const { action, params } = req.body;
  const result = await executeAction(action, params);
  res.json({ result });
});

api.addRoute("WS", "/my-plugin/ws", async (ws, req) => {
  // WebSocket路由处理
  ws.on("message", async (data) => {
    // 处理消息
    const response = await processMessage(data);
    ws.send(JSON.stringify(response));
  });
});
```

### 3.6 服务注册

```typescript
// 注册后台服务
api.addService({
  name: "my-service",
  description: "My background service",
  
  start: async () => {
    // 启动服务
    console.log("Starting my-service");
    await myService.connect();
  },
  
  stop: async () => {
    // 停止服务
    console.log("Stopping my-service");
    await myService.disconnect();
  },
  
  // 健康检查
  healthCheck?: async () => {
    return myService.isHealthy();
  },
});
```

### 3.7 渠道注册

```typescript
// 注册消息渠道
api.registerChannel({
  id: "my-channel",
  label: "My Channel",
  
  // 渠道元数据
  meta: {
    markdownCapable: true,
    systemImage: "message.fill",
  },
  
  // 设置处理
  setup: {
    // CLI设置
    prompt: async (ctx) => { /* 交互式设置提示 */ },
    validate: async (input) => { /* 验证设置输入 */ },
    
    // Webhook配置 (可选)
    webhook?: {
      path: "/channels/my-channel/webhook",
      handler: async (req) => { /* 处理webhook */ },
    },
  },
  
  // 生命周期
  lifecycle: {
    onStart: async () => { /* 启动渠道 */ },
    onStop: async () => { /* 停止渠道 */ },
    onMessage: async (msg) => { /* 处理消息 */ },
  },
  
  // 消息操作
  actions: {
    send: async (target, content) => { /* 发送消息 */ },
    edit: async (messageId, content) => { /* 编辑消息 */ },
    react: async (messageId, emoji) => { /* 添加反应 */ },
  },
});
```

---

## 4. CLI API

### 4.1 CLI 命令结构

```
openclaw <command> [subcommand] [options]

Commands:
  openclaw gateway          # 启动网关
  openclaw agent            # 与Agent交互
  openclaw message          # 消息操作
  openclaw channels         # 渠道管理
  openclaw config           # 配置管理
  openclaw plugins          # 插件管理
  openclaw skills           # 技能管理
  openclaw pairing          # 配对管理
  openclaw status           # 状态查看
  openclaw onboard           # 引导设置
  openclaw doctor           # 诊断检查
  openclaw update           # 更新检查
```

### 4.2 主要命令

#### gateway
```bash
# 启动网关
openclaw gateway [options]

Options:
  --port <port>        # 端口 (默认: 18789)
  --bind <address>     # 绑定地址
  --verbose           # 详细输出
  --config <path>     # 配置文件路径
```

#### agent
```bash
# 与Agent对话
openclaw agent [options]

Options:
  --message <text>    # 发送的消息
  --thinking <level>  # 思考级别 (high/low)
  --model <model>     # 指定模型
  --session <key>     # 会话键
```

#### message
```bash
# 发送消息
openclaw message send [options]

Options:
  --to <target>       # 目标
  --message <text>    # 消息内容
  --channel <id>     # 渠道ID
```

#### config
```bash
# 配置管理
openclaw config get <path>           # 获取配置
openclaw config set <path> <value>   # 设置配置
openclaw config list                  # 列出配置
openclaw config reset                 # 重置配置
```

#### channels
```bash
# 渠道管理
openclaw channels status              # 渠道状态
openclaw channels list               # 列出渠道
openclaw channels enable <id>        # 启用渠道
openclaw channels disable <id>       # 禁用渠道
```

#### plugins
```bash
# 插件管理
openclaw plugins list                # 列出插件
openclaw plugins install <spec>      # 安装插件
openclaw plugins uninstall <id>      # 卸载插件
openclaw plugins update <id>        # 更新插件
openclaw plugins inspect <id>        # 检查插件
```

---

## 5. 内部模块接口

### 5.1 配置模块 (src/config/)

```typescript
// src/config/config.ts

// 加载配置
export async function loadConfig(): Promise<OpenClawConfig>;

// 获取运行时配置
export function getRuntimeConfig(): RuntimeConfig;

// 应用配置覆盖
export function applyConfigOverrides(
  config: OpenClawConfig,
  overrides: Partial<OpenClawConfig>
): OpenClawConfig;

// 写入配置文件
export async function writeConfigFile(
  config: OpenClawConfig
): Promise<void>;

// 注册配置写入监听器
export function registerConfigWriteListener(
  listener: ConfigWriteListener
): void;
```

### 5.2 会话模块 (src/sessions/)

```typescript
// src/sessions/types.ts

// 会话类型
export interface Session {
  key: SessionKey;
  id: string;
  agentId: string;
  title?: string;
  createdAt: number;
  updatedAt: number;
  metadata?: Record<string, unknown>;
}

// 会话键
export type SessionKey = string; // 格式: channelId:accountId[:threadId]

// 会话操作
export interface SessionStore {
  create(session: Omit<Session, "id" | "createdAt" | "updatedAt">): Promise<Session>;
  get(key: SessionKey): Promise<Session | null>;
  update(key: SessionKey, patch: Partial<Session>): Promise<Session>;
  delete(key: SessionKey): Promise<void>;
  list(filter?: SessionFilter): Promise<Session[]>;
  addMessage(key: SessionKey, message: Message): Promise<void>;
  getMessages(key: SessionKey, limit?: number): Promise<Message[]>;
}
```

### 5.3 消息管道 (src/auto-reply/)

```typescript
// src/auto-reply/types.ts

// 入站消息
export interface InboundMessage {
  channelId: string;
  accountId: string;
  sender: SenderIdentity;
  content: MessageContent;
  thread?: ThreadBinding;
  timestamp: number;
  raw: unknown; // 原始消息格式
}

// 消息信封
export interface Envelope {
  id: string;
  sessionKey: SessionKey;
  channelId: string;
  accountId: string;
  sender: SenderIdentity;
  content: MessageContent;
  thread?: ThreadBinding;
  timestamp: number;
  context: MessageContext;
}

// 消息分发器
export interface MessageDispatcher {
  dispatch(envelope: Envelope): Promise<DispatchResult>;
  registerHandler(channelId: string, handler: MessageHandler): void;
  unregisterHandler(channelId: string): void;
}

// 回复结果
export interface ReplyResult {
  success: boolean;
  messageId?: string;
  error?: string;
}
```

### 5.4 工具系统 (src/plugin-sdk/tools/)

```typescript
// src/plugin-sdk/tools/types.ts

// 工具定义
export interface ToolDefinition {
  name: string;
  description: string;
  schema: JsonSchema;
  handler: ToolHandler;
  permissions?: string[];
  workspaceOnly?: boolean;
  ownerOnly?: boolean;
}

// 工具处理器
export type ToolHandler = (
  params: unknown,
  context: ToolContext
) => Promise<ToolResult>;

// 工具上下文
export interface ToolContext {
  sessionKey: SessionKey;
  agentId: string;
  sender: SenderIdentity;
  startTime: number;
  attachments?: Attachment[];
  abortSignal?: AbortSignal;
}

// 工具结果
export interface ToolResult {
  success: boolean;
  result?: unknown;
  error?: string;
  metadata?: ToolMetadata;
}
```

### 5.5 渠道模块 (src/channels/)

```typescript
// src/channels/plugins/types.core.ts

// 渠道配置
export interface ChannelConfig {
  id: string;
  enabled: boolean;
  accountId: string;
  allowFrom?: string[];
  dmPolicy?: "open" | "pairing" | "closed";
}

// 渠道状态
export interface ChannelStatus {
  id: string;
  accountId: string;
  state: "running" | "stopped" | "error" | "reconnecting";
  connected: boolean;
  lastConnectedAt?: number;
  lastError?: string;
  busy?: boolean;
  activeRuns?: number;
}

// 渠道生命周期
export interface ChannelLifecycle {
  start(): Promise<void>;
  stop(): Promise<void>;
  send(target: string, content: MessageContent): Promise<SendResult>;
  onMessage(handler: MessageHandler): void;
}

// 消息处理器
export type MessageHandler = (message: InboundMessage) => Promise<void>;
```

---

## 附录: 类型定义速查

### A.1 常用类型

```typescript
// SessionKey: channelId:accountId[:threadId]
// 示例: "telegram:123456:789012"

// ChannelId: 渠道标识符
// 示例: "telegram", "discord", "slack"

// AccountId: 账户标识符
// 通常是对应平台的用户/机器人ID

// SenderIdentity: 发送者身份
interface SenderIdentity {
  id: string;
  name?: string;
  username?: string;
  avatar?: string;
}

// MessageContent: 消息内容
interface MessageContent {
  text?: string;
  html?: string;
  attachments?: Attachment[];
  replyTo?: string;
}

// Attachment: 附件
interface Attachment {
  type: "image" | "video" | "audio" | "file";
  url?: string;
  data?: Buffer;
  mimeType: string;
  filename?: string;
}
```

### A.2 错误代码

| 代码 | 说明 |
|------|------|
| `AUTH_TOKEN_INVALID` | 认证令牌无效 |
| `AUTH_TOKEN_EXPIRED` | 认证令牌过期 |
| `AUTH_SCOPE_INSUFFICIENT` | 权限不足 |
| `SESSION_NOT_FOUND` | 会话不存在 |
| `SESSION_LOCKED` | 会话被锁定 |
| `CHANNEL_NOT_FOUND` | 渠道不存在 |
| `CHANNEL_DISABLED` | 渠道已禁用 |
| `TOOL_NOT_FOUND` | 工具不存在 |
| `TOOL_EXECUTION_FAILED` | 工具执行失败 |
| `INVALID_REQUEST` | 无效请求 |
| `RATE_LIMITED` | 请求过于频繁 |

---

*本文档为接口参考文档，完整实现请参考源码。*
