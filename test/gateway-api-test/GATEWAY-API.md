# OpenClaw Gateway API 二次开发接口文档

> 本文档面向第三方开发者，详细说明如何通过 WebSocket 连接 OpenClaw Gateway 并调用所有可用 API。

## 目录

- [连接与认证](#连接与认证)
- [协议格式](#协议格式)
- [System API](#1-system-api)
- [Sessions API](#2-sessions-api)
- [Chat API](#3-chat-api)
- [Agents API](#4-agents-api)
- [Models API](#5-models-api)
- [Tools API](#6-tools-api)
- [Skills API](#7-skills-api)
- [Channels API](#8-channels-api)
- [Config API](#9-config-api)
- [Cron API](#10-cron-api)
- [TTS API](#11-tts-api)
- [Talk API](#12-talk-api)
- [Devices API](#13-devices-api)
- [Nodes API](#14-nodes-api)
- [Approvals API](#15-approvals-api)
- [Secrets API](#16-secrets-api)
- [Wizard API](#17-wizard-api)
- [Update API](#18-update-api)
- [Logs API](#19-logs-api)
- [Usage API](#20-usage-api)
- [Doctor API](#21-doctor-api)
- [Wake API](#22-wake-api)
- [错误处理](#错误处理)

---

## 连接与认证

### WebSocket 连接

```
ws://localhost:18789
```

连接时需设置 Origin header：

```javascript
const ws = new WebSocket('ws://localhost:18789', {
  headers: { Origin: 'http://localhost:8899' }
});
```

### 认证握手流程

1. 客户端建立 WebSocket 连接
2. 服务端发送 `connect.challenge` 事件（含 nonce）
3. 客户端构造 v3 签名 payload 并发送 `connect` 请求
4. 服务端返回 `hello-ok` 响应，连接建立完成

### v3 签名 payload 格式

```
v3|{deviceId}|{clientId}|{clientMode}|{role}|{scopes}|{signedAtMs}|{authToken}|{nonce}|{platform}|{deviceFamily}
```

各字段说明：

| 字段 | 说明 | 示例 |
|------|------|------|
| deviceId | 设备指纹 = SHA-256(Ed25519 公钥原始字节) | `704e979a...` |
| clientId | 客户端标识 | `my-app` |
| clientMode | 连接模式 | `backend` / `ui` |
| role | 角色 | `operator` |
| scopes | 权限范围，逗号分隔 | `operator.read,operator.write` |
| signedAtMs | 签名时间戳（毫秒） | `1775800263866` |
| authToken | 认证 token（可为空） | `clawx-090a...` |
| nonce | 服务端下发的随机数 | `abc123` |
| platform | 操作系统 | `darwin` / `linux` / `win32` |
| deviceFamily | 设备类型（可为空） | `` |

### connect 请求示例

```json
{
  "type": "req",
  "id": "req-1",
  "method": "connect",
  "params": {
    "minProtocol": 3,
    "maxProtocol": 3,
    "client": {
      "id": "my-app",
      "displayName": "My Application",
      "version": "1.0.0",
      "platform": "darwin",
      "mode": "backend"
    },
    "role": "operator",
    "scopes": ["operator.read", "operator.write", "operator.admin"],
    "auth": {
      "token": "your-auth-token",
      "deviceToken": "your-device-token"
    },
    "device": {
      "id": "your-device-id",
      "publicKey": "base64url-encoded-public-key",
      "signature": "base64url-encoded-signature",
      "signedAt": 1775800263866,
      "nonce": "server-provided-nonce"
    }
  }
}
```

### hello-ok 响应

```json
{
  "type": "hello-ok",
  "protocol": 3,
  "server": { "version": "2026.4.1", "connId": "conn-xxx" },
  "features": {
    "methods": ["health", "status", "sessions.list", "..."],
    "events": ["sessions.changed", "chat.event", "..."]
  },
  "auth": {
    "deviceToken": "issued-device-token",
    "role": "operator",
    "scopes": ["operator.read", "operator.write"]
  }
}
```

---

## 协议格式

### 请求帧 (Request)

```json
{ "type": "req", "id": "req-1", "method": "方法名", "params": { ... } }
```

### 响应帧 (Response)

成功：
```json
{ "type": "res", "id": "req-1", "ok": true, "payload": { ... } }
```

失败：
```json
{ "type": "res", "id": "req-1", "ok": false, "error": { "code": "ERROR_CODE", "message": "描述" } }
```

### 事件帧 (Event)

```json
{ "type": "event", "event": "事件名", "payload": { ... } }
```

### Node.js 调用示例

```typescript
import WebSocket from 'ws';

function call(ws: WebSocket, method: string, params: object = {}): Promise<any> {
  return new Promise((resolve, reject) => {
    const id = `req-${Date.now()}`;
    const timeout = setTimeout(() => reject(new Error('timeout')), 30000);

    const handler = (data: WebSocket.Data) => {
      const frame = JSON.parse(data.toString());
      if (frame.type === 'res' && frame.id === id) {
        clearTimeout(timeout);
        ws.off('message', handler);
        frame.ok ? resolve(frame.payload) : reject(new Error(frame.error?.message));
      }
    };

    ws.on('message', handler);
    ws.send(JSON.stringify({ type: 'req', id, method, params }));
  });
}

// 使用
const result = await call(ws, 'health');
```

---

## 1. System API

基础系统状态查询，无需额外参数。

### `health`

健康检查。

**参数：** 无

**响应：** 服务健康状态对象

```javascript
await call('health')
// => { status: 'ok', uptime: 123456, ... }
```

### `status`

获取完整系统状态。

**参数：** 无

**响应：** 包含版本、运行时间、连接数等完整状态

```javascript
await call('status')
// => { version: '2026.4.1', uptime: 123456, connections: 3, ... }
```

### `gateway.identity.get`

获取 Gateway 设备身份信息。

**参数：** 无

**响应：**

| 字段 | 类型 | 说明 |
|------|------|------|
| deviceId | string | 设备 ID |
| publicKey | string | 公钥 |

```javascript
await call('gateway.identity.get')
// => { deviceId: '704e979a...', publicKey: '...' }
```

### `system-presence`

查询系统在线状态。

**参数：** 无

```javascript
await call('system-presence')
```

### `last-heartbeat`

获取最后一次心跳时间。

**参数：** 无

```javascript
await call('last-heartbeat')
// => { ts: 1775800306557 }
```

---

## 2. Sessions API

会话管理，支持创建、查询、修改、删除会话。

### `sessions.list`

列出会话。

**参数：**

| 字段 | 类型 | 必填 | 说明 |
|------|------|:----:|------|
| limit | integer | 否 | 返回数量上限，最小 1 |
| activeMinutes | integer | 否 | 仅返回最近 N 分钟活跃的会话 |
| agentId | string | 否 | 按 agent 过滤 |
| search | string | 否 | 搜索关键词 |
| includeGlobal | boolean | 否 | 包含全局会话 |
| includeUnknown | boolean | 否 | 包含未知会话 |
| includeDerivedTitles | boolean | 否 | 包含派生标题 |
| includeLastMessage | boolean | 否 | 包含最后一条消息 |
| label | string | 否 | 按标签过滤 |
| spawnedBy | string | 否 | 按父会话过滤 |

**响应：**

```json
{
  "ts": 1775800657840,
  "count": 10,
  "sessions": [
    {
      "key": "agent:tester:main",
      "kind": "direct",
      "displayName": "heartbeat",
      "updatedAt": 1775800306557,
      "sessionId": "64e160e3-...",
      "status": "done",
      "modelProvider": "minimax-portal",
      "model": "MiniMax-M2.7"
    }
  ]
}
```

```javascript
await call('sessions.list', { limit: 10, agentId: 'tester' })
```

### `sessions.create`

创建新会话。

**参数：**

| 字段 | 类型 | 必填 | 说明 |
|------|------|:----:|------|
| agentId | string | 否 | Agent ID，默认使用系统默认 agent |
| label | string | 否 | 会话标签（同一 agent 下不可重复） |
| key | string | 否 | 自定义会话 key |
| model | string | 否 | 指定模型 |
| parentSessionKey | string | 否 | 父会话 key（子 agent 场景） |
| task | string | 否 | 任务描述 |
| message | string | 否 | 初始消息 |

**响应：**

```json
{
  "ok": true,
  "key": "agent:default:dashboard:a9e30e97-...",
  "sessionId": "c9132d35-...",
  "entry": {
    "sessionId": "c9132d35-...",
    "updatedAt": 1775800738272,
    "label": "My Session"
  }
}
```

```javascript
await call('sessions.create', { agentId: 'tester', label: 'My Session' })
```

### `sessions.get`

获取会话详情。

**参数：**

| 字段 | 类型 | 必填 | 说明 |
|------|------|:----:|------|
| key | string | 是 | 会话 key |

```javascript
await call('sessions.get', { key: 'agent:tester:main' })
```

### `sessions.resolve`

解析/查找会话。

**参数：**

| 字段 | 类型 | 必填 | 说明 |
|------|------|:----:|------|
| key | string | 否 | 会话 key |
| sessionId | string | 否 | 会话 ID |
| label | string | 否 | 按标签查找 |
| agentId | string | 否 | Agent ID |
| spawnedBy | string | 否 | 父会话 key |
| includeGlobal | boolean | 否 | 包含全局会话 |

```javascript
await call('sessions.resolve', { key: 'agent:tester:main' })
```

### `sessions.preview`

预览多个会话的最近内容。

**参数：**

| 字段 | 类型 | 必填 | 说明 |
|------|------|:----:|------|
| keys | string[] | 是 | 会话 key 数组（至少 1 个） |
| limit | integer | 否 | 每个会话返回的消息数 |
| maxChars | integer | 否 | 每个会话最大字符数（最小 20） |

```javascript
await call('sessions.preview', { keys: ['agent:tester:main'], maxChars: 200 })
```

### `sessions.send`

向会话发送消息（触发 agent 回复）。

**参数：**

| 字段 | 类型 | 必填 | 说明 |
|------|------|:----:|------|
| key | string | 是 | 会话 key |
| message | string | 是 | 消息内容 |
| thinking | string | 否 | 思考级别 |
| attachments | array | 否 | 附件列表 |
| timeoutMs | integer | 否 | 超时时间（毫秒） |
| idempotencyKey | string | 否 | 幂等键 |

```javascript
await call('sessions.send', {
  key: 'agent:tester:main',
  message: 'Hello!',
  thinking: 'low'
})
```

### `sessions.subscribe` / `sessions.unsubscribe`

订阅/取消订阅会话消息流。

**参数：**

| 字段 | 类型 | 必填 | 说明 |
|------|------|:----:|------|
| key | string | 是 | 会话 key |

```javascript
await call('sessions.subscribe', { key: 'agent:tester:main' })
// 之后会收到 event 帧推送会话消息
await call('sessions.unsubscribe', { key: 'agent:tester:main' })
```

### `sessions.abort`

中止正在运行的会话。

**参数：**

| 字段 | 类型 | 必填 | 说明 |
|------|------|:----:|------|
| key | string | 是 | 会话 key |
| runId | string | 否 | 指定运行 ID |

```javascript
await call('sessions.abort', { key: 'agent:tester:main' })
```

### `sessions.patch`

修改会话属性。

**参数：**

| 字段 | 类型 | 必填 | 说明 |
|------|------|:----:|------|
| key | string | 是 | 会话 key |
| label | string\|null | 否 | 修改标签 |
| thinkingLevel | string\|null | 否 | 思考级别 |
| fastMode | boolean\|null | 否 | 快速模式 |
| model | string\|null | 否 | 切换模型 |
| reasoningLevel | string\|null | 否 | 推理级别 |
| responseUsage | "off"\|"tokens"\|"full"\|"on"\|null | 否 | 响应用量显示 |

```javascript
await call('sessions.patch', {
  key: 'agent:tester:main',
  label: 'New Label',
  model: 'minimax-portal/MiniMax-M2.7'
})
```

### `sessions.usage`

查询会话用量统计。

**参数：**

| 字段 | 类型 | 必填 | 说明 |
|------|------|:----:|------|
| key | string | 否 | 指定会话 key（不传则返回全局统计） |
| startDate | string | 否 | 开始日期 `YYYY-MM-DD` |
| endDate | string | 否 | 结束日期 `YYYY-MM-DD` |
| mode | "utc"\|"gateway"\|"specific" | 否 | 时区模式 |
| limit | integer | 否 | 返回数量上限 |

```javascript
await call('sessions.usage')
await call('sessions.usage', { startDate: '2026-04-01', endDate: '2026-04-10' })
```

### `sessions.reset`

重置会话（清空历史）。

**参数：**

| 字段 | 类型 | 必填 | 说明 |
|------|------|:----:|------|
| key | string | 是 | 会话 key |
| reason | "new"\|"reset" | 否 | 重置原因 |

```javascript
await call('sessions.reset', { key: 'agent:tester:main', reason: 'reset' })
```

### `sessions.compact`

压缩会话历史。

**参数：**

| 字段 | 类型 | 必填 | 说明 |
|------|------|:----:|------|
| key | string | 是 | 会话 key |
| maxLines | integer | 否 | 最大保留行数（最小 1） |

```javascript
await call('sessions.compact', { key: 'agent:tester:main', maxLines: 100 })
```

### `sessions.delete`

删除会话。

**参数：**

| 字段 | 类型 | 必填 | 说明 |
|------|------|:----:|------|
| key | string | 是 | 会话 key |
| deleteTranscript | boolean | 否 | 同时删除聊天记录文件 |

```javascript
await call('sessions.delete', { key: 'agent:tester:dashboard:xxx' })
```

---

## 3. Chat API

面向聊天场景的消息收发接口。

### `chat.send`

发送聊天消息并触发 AI 回复。

**参数：**

| 字段 | 类型 | 必填 | 说明 |
|------|------|:----:|------|
| sessionKey | string | 是 | 会话 key |
| message | string | 是 | 消息内容 |
| thinking | string | 否 | 思考级别 (`low`/`medium`/`high`) |
| deliver | boolean | 否 | 是否投递到渠道 |
| attachments | array | 否 | 附件列表 |
| timeoutMs | integer | 否 | 超时时间（毫秒） |
| idempotencyKey | string | 是 | 幂等键（防重复提交） |

```javascript
await call('chat.send', {
  sessionKey: 'agent:tester:main',
  message: '你好，请帮我分析一下数据',
  thinking: 'low',
  idempotencyKey: `msg-${Date.now()}`
})
```

> 发送后会通过 `chat.event` 事件流式推送 AI 回复。

### `chat.history`

获取聊天历史。

**参数：**

| 字段 | 类型 | 必填 | 说明 |
|------|------|:----:|------|
| sessionKey | string | 是 | 会话 key |
| limit | integer | 否 | 返回消息数（1-1000） |
| maxChars | integer | 否 | 最大字符数（1-500000） |

**响应：**

```json
{
  "sessionKey": "agent:tester:main",
  "sessionId": "64e160e3-...",
  "messages": [
    { "role": "user", "content": [{ "type": "text", "text": "你好" }] },
    { "role": "assistant", "content": [{ "type": "text", "text": "你好！" }] }
  ],
  "thinkingLevel": "off"
}
```

```javascript
await call('chat.history', { sessionKey: 'agent:tester:main', limit: 20 })
```

### `chat.abort`

中止正在进行的 AI 回复。

**参数：**

| 字段 | 类型 | 必填 | 说明 |
|------|------|:----:|------|
| sessionKey | string | 是 | 会话 key |
| runId | string | 否 | 指定运行 ID |

```javascript
await call('chat.abort', { sessionKey: 'agent:tester:main' })
```

### `chat.inject`

向会话注入系统消息（不触发 AI 回复）。

**参数：**

| 字段 | 类型 | 必填 | 说明 |
|------|------|:----:|------|
| sessionKey | string | 是 | 会话 key |
| message | string | 是 | 注入的消息内容 |
| label | string | 否 | 消息标签（最长 100 字符） |

```javascript
await call('chat.inject', {
  sessionKey: 'agent:tester:main',
  message: '当前时间是 2026-04-10',
  label: 'system-context'
})
```

### 事件：`chat.event`

AI 回复的流式事件推送。

```json
{
  "type": "event",
  "event": "chat.event",
  "payload": {
    "runId": "run-xxx",
    "sessionKey": "agent:tester:main",
    "seq": 0,
    "state": "delta",
    "message": { "role": "assistant", "content": [{ "type": "text", "text": "你" }] }
  }
}
```

`state` 取值：
- `delta` — 增量内容
- `final` — 最终完整回复
- `aborted` — 被中止
- `error` — 出错

---

## 4. Agents API

Agent（智能体）管理。

### `agents.list`

列出所有 agent。

**参数：** 无

**响应：**

```json
{
  "defaultId": "tester",
  "mainKey": "main",
  "scope": "per-sender",
  "agents": [
    {
      "id": "tester",
      "name": "tester",
      "workspace": "/Users/xxx/.openclaw/workspace-tester",
      "model": { "primary": "minimax-portal/MiniMax-M2.7" }
    }
  ]
}
```

```javascript
await call('agents.list')
```

### `agents.create`

创建新 agent。

**参数：**

| 字段 | 类型 | 必填 | 说明 |
|------|------|:----:|------|
| name | string | 是 | Agent 名称 |
| workspace | string | 是 | 工作目录路径 |
| emoji | string | 否 | Emoji 图标 |
| avatar | string | 否 | 头像 URL |

**响应：**

```json
{ "ok": true, "agentId": "agent-18", "name": "My Agent", "workspace": "/path/to/workspace" }
```

```javascript
await call('agents.create', {
  name: '数据分析师',
  workspace: '/Users/xxx/.openclaw/workspace-analyst'
})
```

### `agents.update`

更新 agent 配置。

**参数：**

| 字段 | 类型 | 必填 | 说明 |
|------|------|:----:|------|
| agentId | string | 是 | Agent ID |
| name | string | 否 | 新名称 |
| workspace | string | 否 | 新工作目录 |
| model | string | 否 | 新模型 |
| avatar | string | 否 | 新头像 |

```javascript
await call('agents.update', { agentId: 'agent-18', name: '高级分析师' })
```

### `agents.delete`

删除 agent。

**参数：**

| 字段 | 类型 | 必填 | 说明 |
|------|------|:----:|------|
| agentId | string | 是 | Agent ID |
| deleteFiles | boolean | 否 | 同时删除工作目录文件 |

```javascript
await call('agents.delete', { agentId: 'agent-18' })
```

### `agents.files.list`

列出 agent 工作目录中的配置文件。

**参数：**

| 字段 | 类型 | 必填 | 说明 |
|------|------|:----:|------|
| agentId | string | 是 | Agent ID |

**响应：**

```json
{
  "agentId": "tester",
  "workspace": "/Users/xxx/.openclaw/workspace-tester",
  "files": [
    { "name": "SYSTEM.md", "path": "/full/path/SYSTEM.md", "missing": false, "size": 1234 }
  ]
}
```

```javascript
await call('agents.files.list', { agentId: 'tester' })
```

### `agents.files.get`

读取 agent 配置文件内容。

**参数：**

| 字段 | 类型 | 必填 | 说明 |
|------|------|:----:|------|
| agentId | string | 是 | Agent ID |
| name | string | 是 | 文件名（如 `SYSTEM.md`） |

```javascript
await call('agents.files.get', { agentId: 'tester', name: 'SYSTEM.md' })
```

### `agents.files.set`

写入 agent 配置文件。

**参数：**

| 字段 | 类型 | 必填 | 说明 |
|------|------|:----:|------|
| agentId | string | 是 | Agent ID |
| name | string | 是 | 文件名 |
| content | string | 是 | 文件内容 |

```javascript
await call('agents.files.set', {
  agentId: 'tester',
  name: 'SYSTEM.md',
  content: '你是一个数据分析助手...'
})
```

### `agent.identity.get`

获取 agent 身份信息。

**参数：**

| 字段 | 类型 | 必填 | 说明 |
|------|------|:----:|------|
| agentId | string | 否 | Agent ID（默认使用当前 agent） |

**响应：**

```json
{ "agentId": "tester", "name": "tester", "avatar": null, "emoji": null }
```

```javascript
await call('agent.identity.get', { agentId: 'tester' })
```

### `agent.wait`

等待 agent 运行完成。

**参数：**

| 字段 | 类型 | 必填 | 说明 |
|------|------|:----:|------|
| runId | string | 是 | 运行 ID |
| timeoutMs | integer | 否 | 超时时间（毫秒） |

```javascript
await call('agent.wait', { runId: 'run-xxx', timeoutMs: 60000 })
```

---

## 5. Models API

查询可用模型。

### `models.list`

列出所有可用模型。

**参数：** 无

**响应：**

```json
{
  "models": [
    {
      "id": "minimax-portal/MiniMax-M2.7",
      "name": "MiniMax-M2.7",
      "provider": "minimax-portal",
      "contextWindow": 200000,
      "reasoning": false
    }
  ]
}
```

```javascript
await call('models.list')
```

---

## 6. Tools API

工具目录与有效工具查询。

### `tools.catalog`

获取工具目录（所有可用工具分组）。

**参数：**

| 字段 | 类型 | 必填 | 说明 |
|------|------|:----:|------|
| agentId | string | 否 | Agent ID |
| includePlugins | boolean | 否 | 包含插件工具 |

**响应：**

```json
{
  "agentId": "tester",
  "profiles": [
    { "id": "full", "label": "Full" },
    { "id": "coding", "label": "Coding" }
  ],
  "groups": [
    {
      "id": "core-exec",
      "label": "Execution",
      "source": "core",
      "tools": [
        { "id": "exec", "label": "Execute Command", "description": "...", "source": "core" }
      ]
    }
  ]
}
```

```javascript
await call('tools.catalog', { agentId: 'tester' })
```

### `tools.effective`

获取会话中实际生效的工具列表。

**参数：**

| 字段 | 类型 | 必填 | 说明 |
|------|------|:----:|------|
| sessionKey | string | 是 | 会话 key |
| agentId | string | 否 | Agent ID |

```javascript
await call('tools.effective', { sessionKey: 'agent:tester:main' })
```

---

## 7. Skills API

技能（插件）管理。

### `skills.status`

获取技能状态。

**参数：**

| 字段 | 类型 | 必填 | 说明 |
|------|------|:----:|------|
| agentId | string | 否 | Agent ID |

```javascript
await call('skills.status', { agentId: 'tester' })
```

### `skills.bins`

获取技能可执行文件列表。

> **注意：** 此方法仅限 `node` 角色调用，`operator` 角色会返回 `unauthorized`。

**参数：** 无

```javascript
await call('skills.bins')
```

### `skills.search`

搜索 ClawHub 技能市场。

**参数：**

| 字段 | 类型 | 必填 | 说明 |
|------|------|:----:|------|
| query | string | 否 | 搜索关键词 |
| limit | integer | 否 | 返回数量（1-100） |

**响应：**

```json
{
  "results": [
    { "score": 0.95, "slug": "web-search", "displayName": "Web Search", "summary": "..." }
  ]
}
```

```javascript
await call('skills.search', { query: 'web', limit: 10 })
```

### `skills.detail`

获取技能详情。

**参数：**

| 字段 | 类型 | 必填 | 说明 |
|------|------|:----:|------|
| slug | string | 是 | 技能标识 |

```javascript
await call('skills.detail', { slug: 'web-search' })
```

### `skills.install`

安装技能。

**参数（方式一 — 按名称）：**

| 字段 | 类型 | 必填 | 说明 |
|------|------|:----:|------|
| name | string | 是 | 技能名称 |
| installId | string | 是 | 安装 ID |
| timeoutMs | integer | 否 | 超时（最小 1000） |

**参数（方式二 — 从 ClawHub）：**

| 字段 | 类型 | 必填 | 说明 |
|------|------|:----:|------|
| source | "clawhub" | 是 | 固定值 |
| slug | string | 是 | 技能标识 |
| version | string | 否 | 指定版本 |
| force | boolean | 否 | 强制重装 |

```javascript
await call('skills.install', { source: 'clawhub', slug: 'web-search' })
```

### `skills.update`

更新技能配置或版本。

**参数（方式一 — 按 key）：**

| 字段 | 类型 | 必填 | 说明 |
|------|------|:----:|------|
| skillKey | string | 是 | 技能 key |
| enabled | boolean | 否 | 启用/禁用 |
| apiKey | string | 否 | API Key |
| env | Record | 否 | 环境变量 |

**参数（方式二 — 从 ClawHub 批量更新）：**

| 字段 | 类型 | 必填 | 说明 |
|------|------|:----:|------|
| source | "clawhub" | 是 | 固定值 |
| slug | string | 否 | 指定技能 |
| all | boolean | 否 | 更新全部 |

```javascript
await call('skills.update', { skillKey: 'web-search', enabled: true })
```

---

## 8. Channels API

消息渠道管理（飞书、微信、Telegram 等）。

### `channels.status`

获取所有渠道状态。

**参数：**

| 字段 | 类型 | 必填 | 说明 |
|------|------|:----:|------|
| probe | boolean | 否 | 是否主动探测渠道健康 |
| timeoutMs | integer | 否 | 探测超时（毫秒） |

**响应：**

```json
{
  "ts": 1775800657890,
  "channelOrder": ["feishu", "openclaw-weixin"],
  "channelMeta": [
    { "id": "feishu", "label": "Feishu", "detailLabel": "Feishu/Lark (飞书)" }
  ],
  "channels": {
    "feishu": { "configured": true, "running": true }
  },
  "channelAccounts": {
    "feishu": [
      {
        "accountId": "default",
        "enabled": true,
        "configured": true,
        "running": true,
        "lastStartAt": 1775794639494,
        "appId": "cli_a9402e24cab85ccf"
      }
    ]
  },
  "channelDefaultAccountId": { "feishu": "default" }
}
```

```javascript
await call('channels.status')
await call('channels.status', { probe: true, timeoutMs: 5000 })
```

### `channels.logout`

登出指定渠道。

**参数：**

| 字段 | 类型 | 必填 | 说明 |
|------|------|:----:|------|
| channel | string | 是 | 渠道 ID |
| accountId | string | 否 | 账号 ID |

```javascript
await call('channels.logout', { channel: 'feishu', accountId: 'default' })
```

---

## 9. Config API

系统配置管理。

### `config.get`

获取当前配置。

**参数：** 无

```javascript
await call('config.get')
// => { raw: '...yaml content...', hash: 'abc123', parsed: { ... } }
```

### `config.set`

覆盖写入配置。

**参数：**

| 字段 | 类型 | 必填 | 说明 |
|------|------|:----:|------|
| raw | string | 是 | 完整配置内容（YAML） |
| baseHash | string | 否 | 乐观锁 hash（防并发覆盖） |

```javascript
await call('config.set', { raw: 'gateway:\n  port: 18789\n', baseHash: 'abc123' })
```

### `config.patch`

增量修改配置。

**参数：**

| 字段 | 类型 | 必填 | 说明 |
|------|------|:----:|------|
| raw | string | 是 | 增量配置内容（YAML） |
| baseHash | string | 否 | 乐观锁 hash |
| sessionKey | string | 否 | 关联会话 |
| note | string | 否 | 变更备注 |
| restartDelayMs | integer | 否 | 重启延迟（毫秒） |

```javascript
await call('config.patch', {
  raw: 'gateway:\n  mode: local\n',
  note: 'switch to local mode'
})
```

### `config.apply`

应用配置变更（与 patch 类似，但会触发重启）。

**参数：** 同 `config.patch`

```javascript
await call('config.apply', { raw: '...', restartDelayMs: 1000 })
```

### `config.schema`

获取配置 JSON Schema。

**参数：** 无

**响应：**

```json
{
  "schema": { "type": "object", "properties": { ... } },
  "uiHints": {
    "gateway.port": { "label": "Port", "help": "Gateway listening port", "group": "Gateway" }
  },
  "version": "2026.4.1"
}
```

```javascript
await call('config.schema')
```

### `config.schema.lookup`

查询指定配置路径的 Schema 信息。

**参数：**

| 字段 | 类型 | 必填 | 说明 |
|------|------|:----:|------|
| path | string | 是 | 配置路径（如 `gateway`、`gateway.port`） |

**响应：**

```json
{
  "path": "gateway",
  "schema": { "type": "object", "properties": { ... } },
  "hint": { "label": "Gateway", "help": "Gateway configuration" },
  "children": [
    { "key": "port", "path": "gateway.port", "type": "integer", "required": false, "hasChildren": false }
  ]
}
```

```javascript
await call('config.schema.lookup', { path: 'gateway' })
```

---

## 10. Cron API

定时任务管理。

### `cron.list`

列出定时任务。

**参数：**

| 字段 | 类型 | 必填 | 说明 |
|------|------|:----:|------|
| includeDisabled | boolean | 否 | 包含已禁用任务 |
| limit | integer | 否 | 返回数量（1-200） |
| offset | integer | 否 | 偏移量 |
| query | string | 否 | 搜索关键词 |
| enabled | "all"\|"enabled"\|"disabled" | 否 | 按启用状态过滤 |
| sortBy | "nextRunAtMs"\|"updatedAtMs"\|"name" | 否 | 排序字段 |
| sortDir | "asc"\|"desc" | 否 | 排序方向 |

```javascript
await call('cron.list')
await call('cron.list', { enabled: 'enabled', sortBy: 'nextRunAtMs' })
```

### `cron.status`

获取 Cron 调度器状态。

**参数：** 无

```javascript
await call('cron.status')
```

### `cron.add`

添加定时任务。

**参数：**

| 字段 | 类型 | 必填 | 说明 |
|------|------|:----:|------|
| name | string | 是 | 任务名称 |
| agentId | string | 否 | Agent ID |
| description | string | 否 | 任务描述 |
| enabled | boolean | 否 | 是否启用 |
| schedule | object | 是 | 调度配置（见下方） |
| sessionTarget | string | 是 | 会话目标：`main`/`isolated`/`current` |
| wakeMode | string | 是 | 唤醒模式：`now`/`next-heartbeat` |
| payload | object | 是 | 执行内容（见下方） |
| delivery | object | 否 | 投递配置 |

**schedule 类型：**

```javascript
// cron 表达式
{ kind: 'cron', expr: '0 9 * * *', tz: 'Asia/Shanghai' }

// 固定间隔
{ kind: 'every', everyMs: 3600000 }

// 一次性
{ kind: 'at', at: '2026-04-10T09:00:00Z' }
```

**payload 类型：**

```javascript
// Agent 对话
{ kind: 'agentTurn', message: '请生成今日报告', thinking: 'low' }

// 系统事件
{ kind: 'systemEvent', text: '定时检查' }
```

```javascript
await call('cron.add', {
  name: '每日报告',
  schedule: { kind: 'cron', expr: '0 9 * * *', tz: 'Asia/Shanghai' },
  sessionTarget: 'main',
  wakeMode: 'now',
  payload: { kind: 'agentTurn', message: '请生成今日AI新闻摘要' }
})
```

### `cron.update`

更新定时任务。

**参数：**

| 字段 | 类型 | 必填 | 说明 |
|------|------|:----:|------|
| id | string | 是 | 任务 ID |
| patch | object | 是 | 要更新的字段 |

```javascript
await call('cron.update', {
  id: 'cron-xxx',
  patch: { enabled: false }
})
```

### `cron.remove`

删除定时任务。

**参数：**

| 字段 | 类型 | 必填 | 说明 |
|------|------|:----:|------|
| id | string | 是 | 任务 ID |

```javascript
await call('cron.remove', { id: 'cron-xxx' })
```

### `cron.run`

手动触发定时任务。

**参数：**

| 字段 | 类型 | 必填 | 说明 |
|------|------|:----:|------|
| id | string | 是 | 任务 ID |
| mode | "due"\|"force" | 否 | 触发模式 |

```javascript
await call('cron.run', { id: 'cron-xxx', mode: 'force' })
```

### `cron.runs`

查询任务执行历史。

**参数：**

| 字段 | 类型 | 必填 | 说明 |
|------|------|:----:|------|
| id | string | 否 | 任务 ID |
| scope | "job"\|"all" | 否 | 查询范围 |
| limit | integer | 否 | 返回数量（1-200） |
| offset | integer | 否 | 偏移量 |
| status | "all"\|"ok"\|"error"\|"skipped" | 否 | 按状态过滤 |

```javascript
await call('cron.runs', { id: 'cron-xxx', limit: 20 })
```

---

## 11. TTS API

文本转语音服务。

### `tts.status`

获取 TTS 服务状态。

**参数：** 无

```javascript
await call('tts.status')
```

### `tts.providers`

列出可用的 TTS 提供商。

**参数：** 无

```javascript
await call('tts.providers')
```

### `tts.enable` / `tts.disable`

启用/禁用 TTS。

**参数：** 无

```javascript
await call('tts.enable')
await call('tts.disable')
```

### `tts.convert`

文本转语音。

**参数：** 参考 `talk.speak`

### `tts.setProvider`

设置 TTS 提供商。

**参数：** 提供商配置对象

---

## 12. Talk API

语音对话配置。

### `talk.config`

获取语音对话配置。

**参数：**

| 字段 | 类型 | 必填 | 说明 |
|------|------|:----:|------|
| includeSecrets | boolean | 否 | 包含敏感配置 |

**响应：**

```json
{
  "config": {
    "talk": {
      "provider": "elevenlabs",
      "config": { "voiceId": "xxx", "modelId": "xxx" },
      "resolved": { "provider": "elevenlabs", "config": { ... } }
    },
    "session": { "mainKey": "agent:tester:main" }
  }
}
```

```javascript
await call('talk.config')
```

### `talk.speak`

文本转语音合成。

**参数：**

| 字段 | 类型 | 必填 | 说明 |
|------|------|:----:|------|
| text | string | 是 | 要合成的文本 |
| voiceId | string | 否 | 语音 ID |
| modelId | string | 否 | 模型 ID |
| outputFormat | string | 否 | 输出格式 |
| speed | number | 否 | 语速 |
| language | string | 否 | 语言 |

**响应：**

```json
{
  "audioBase64": "UklGRi...",
  "provider": "elevenlabs",
  "outputFormat": "mp3",
  "mimeType": "audio/mpeg"
}
```

```javascript
await call('talk.speak', { text: '你好世界' })
```

### `talk.mode`

切换语音对话模式。

**参数：**

| 字段 | 类型 | 必填 | 说明 |
|------|------|:----:|------|
| enabled | boolean | 是 | 启用/禁用 |
| phase | string | 否 | 阶段 |

```javascript
await call('talk.mode', { enabled: true })
```

---

## 13. Devices API

设备配对管理。

### `device.pair.list`

列出已配对设备。

**参数：** 无

**响应：** 已配对设备列表

```javascript
await call('device.pair.list')
```

### `device.pair.approve`

批准设备配对请求。

**参数：**

| 字段 | 类型 | 必填 | 说明 |
|------|------|:----:|------|
| requestId | string | 是 | 配对请求 ID |

```javascript
await call('device.pair.approve', { requestId: 'req-xxx' })
```

### `device.pair.reject`

拒绝设备配对请求。

**参数：**

| 字段 | 类型 | 必填 | 说明 |
|------|------|:----:|------|
| requestId | string | 是 | 配对请求 ID |

```javascript
await call('device.pair.reject', { requestId: 'req-xxx' })
```

### `device.pair.remove`

移除已配对设备。

**参数：**

| 字段 | 类型 | 必填 | 说明 |
|------|------|:----:|------|
| deviceId | string | 是 | 设备 ID |

```javascript
await call('device.pair.remove', { deviceId: 'device-xxx' })
```

### `device.token.rotate`

轮换设备 token。

**参数：**

| 字段 | 类型 | 必填 | 说明 |
|------|------|:----:|------|
| deviceId | string | 是 | 设备 ID |
| role | string | 是 | 角色 |
| scopes | string[] | 否 | 权限范围 |

```javascript
await call('device.token.rotate', { deviceId: 'device-xxx', role: 'operator' })
```

### `device.token.revoke`

吊销设备 token。

**参数：**

| 字段 | 类型 | 必填 | 说明 |
|------|------|:----:|------|
| deviceId | string | 是 | 设备 ID |
| role | string | 是 | 角色 |

```javascript
await call('device.token.revoke', { deviceId: 'device-xxx', role: 'operator' })
```

---

## 14. Nodes API

远程节点管理（多机协作）。

### `node.list`

列出已连接的节点。

**参数：** 无

```javascript
await call('node.list')
```

### `node.describe`

获取节点详情。

**参数：**

| 字段 | 类型 | 必填 | 说明 |
|------|------|:----:|------|
| nodeId | string | 是 | 节点 ID |

```javascript
await call('node.describe', { nodeId: 'node-xxx' })
```

### `node.rename`

重命名节点。

**参数：**

| 字段 | 类型 | 必填 | 说明 |
|------|------|:----:|------|
| nodeId | string | 是 | 节点 ID |
| displayName | string | 是 | 新名称 |

```javascript
await call('node.rename', { nodeId: 'node-xxx', displayName: 'My Server' })
```

### `node.invoke`

在远程节点上执行命令。

**参数：**

| 字段 | 类型 | 必填 | 说明 |
|------|------|:----:|------|
| nodeId | string | 是 | 节点 ID |
| command | string | 是 | 命令名称 |
| params | any | 否 | 命令参数 |
| timeoutMs | integer | 否 | 超时时间 |
| idempotencyKey | string | 是 | 幂等键 |

```javascript
await call('node.invoke', {
  nodeId: 'node-xxx',
  command: 'exec',
  params: { argv: ['ls', '-la'] },
  idempotencyKey: `inv-${Date.now()}`
})
```

### `node.pair.list`

列出待配对节点请求。

**参数：** 无

```javascript
await call('node.pair.list')
```

### `node.pair.approve` / `node.pair.reject`

批准/拒绝节点配对。

**参数：**

| 字段 | 类型 | 必填 | 说明 |
|------|------|:----:|------|
| requestId | string | 是 | 配对请求 ID |

```javascript
await call('node.pair.approve', { requestId: 'req-xxx' })
```

### `node.event`

发送节点事件。

**参数：**

| 字段 | 类型 | 必填 | 说明 |
|------|------|:----:|------|
| event | string | 是 | 事件名称 |
| payload | any | 否 | 事件数据 |

```javascript
await call('node.event', { event: 'status.update', payload: { cpu: 45 } })
```

---

## 15. Approvals API

命令执行审批管理。

### `exec.approvals.get`

获取当前执行审批策略。

**参数：** 无

```javascript
await call('exec.approvals.get')
```

### `exec.approvals.set`

设置执行审批策略。

**参数：**

| 字段 | 类型 | 必填 | 说明 |
|------|------|:----:|------|
| file | object | 是 | 审批策略文件内容 |
| baseHash | string | 否 | 乐观锁 hash |

```javascript
await call('exec.approvals.set', { file: { rules: [...] } })
```

### `exec.approval.request`

请求执行审批。

**参数：**

| 字段 | 类型 | 必填 | 说明 |
|------|------|:----:|------|
| command | string | 否 | 命令 |
| commandArgv | string[] | 否 | 命令参数数组 |
| cwd | string | 否 | 工作目录 |
| agentId | string | 否 | Agent ID |
| sessionKey | string | 否 | 会话 key |
| timeoutMs | integer | 否 | 超时时间 |

```javascript
await call('exec.approval.request', {
  command: 'rm',
  commandArgv: ['rm', '-rf', '/tmp/test'],
  cwd: '/home/user'
})
```

### `exec.approval.resolve`

审批决策。

**参数：**

| 字段 | 类型 | 必填 | 说明 |
|------|------|:----:|------|
| id | string | 是 | 审批请求 ID |
| decision | string | 是 | 决策（approve/reject） |

```javascript
await call('exec.approval.resolve', { id: 'approval-xxx', decision: 'approve' })
```

### `exec.approvals.node.get` / `exec.approvals.node.set`

获取/设置节点级审批策略。

**参数：**

| 字段 | 类型 | 必填 | 说明 |
|------|------|:----:|------|
| nodeId | string | 是 | 节点 ID |
| file | object | 是 | 审批策略（仅 set） |

```javascript
await call('exec.approvals.node.get', { nodeId: 'node-xxx' })
```

---

## 16. Secrets API

密钥管理。

### `secrets.reload`

重新加载密钥配置。

**参数：** 无

```javascript
await call('secrets.reload')
```

### `secrets.resolve`

解析密钥引用。

**参数：**

| 字段 | 类型 | 必填 | 说明 |
|------|------|:----:|------|
| commandName | string | 是 | 命令名称 |
| targetIds | string[] | 是 | 目标 ID 列表 |

**响应：**

```json
{
  "ok": true,
  "assignments": [
    { "pathSegments": ["api", "key"], "value": "sk-xxx" }
  ],
  "diagnostics": []
}
```

```javascript
await call('secrets.resolve', {
  commandName: 'openai',
  targetIds: ['api-key']
})
```

---

## 17. Wizard API

配置向导（引导式设置）。

### `wizard.start`

启动配置向导。

**参数：**

| 字段 | 类型 | 必填 | 说明 |
|------|------|:----:|------|
| mode | "local"\|"remote" | 否 | 向导模式 |
| workspace | string | 否 | 工作目录 |

**响应：**

```json
{
  "sessionId": "wizard-xxx",
  "done": false,
  "step": { "id": "step-1", "type": "select", "label": "选择模型提供商", "options": [...] }
}
```

```javascript
await call('wizard.start', { mode: 'local' })
```

### `wizard.next`

提交向导步骤答案，进入下一步。

**参数：**

| 字段 | 类型 | 必填 | 说明 |
|------|------|:----:|------|
| sessionId | string | 是 | 向导会话 ID |
| answer | object | 否 | 当前步骤的答案 |
| answer.stepId | string | 是 | 步骤 ID |
| answer.value | any | 否 | 答案值 |

```javascript
await call('wizard.next', {
  sessionId: 'wizard-xxx',
  answer: { stepId: 'step-1', value: 'openai' }
})
```

### `wizard.cancel`

取消向导。

**参数：**

| 字段 | 类型 | 必填 | 说明 |
|------|------|:----:|------|
| sessionId | string | 是 | 向导会话 ID |

```javascript
await call('wizard.cancel', { sessionId: 'wizard-xxx' })
```

### `wizard.status`

查询向导状态。

**参数：**

| 字段 | 类型 | 必填 | 说明 |
|------|------|:----:|------|
| sessionId | string | 是 | 向导会话 ID |

**响应：**

```json
{ "status": "running" }
```

status 取值：`running`、`done`、`cancelled`、`error`

```javascript
await call('wizard.status', { sessionId: 'wizard-xxx' })
```

---

## 18. Update API

系统更新。

### `update.run`

检查并执行更新。

**参数：**

| 字段 | 类型 | 必填 | 说明 |
|------|------|:----:|------|
| sessionKey | string | 否 | 关联会话 |
| note | string | 否 | 更新备注 |
| restartDelayMs | integer | 否 | 重启延迟（毫秒） |
| timeoutMs | integer | 否 | 超时时间 |

```javascript
await call('update.run')
await call('update.run', { timeoutMs: 30000 })
```

---

## 19. Logs API

日志查询。

### `logs.tail`

获取最新日志。

**参数：**

| 字段 | 类型 | 必填 | 说明 |
|------|------|:----:|------|
| cursor | integer | 否 | 游标位置（用于增量拉取） |
| limit | integer | 否 | 返回行数（1-5000） |
| maxBytes | integer | 否 | 最大字节数（1-1000000） |

**响应：**

```json
{
  "file": "/Users/user/.openclaw/logs/gateway.log",
  "cursor": 12345,
  "size": 67890,
  "lines": [
    "[2026-04-10 14:00:00] INFO  gateway started on :18789",
    "[2026-04-10 14:00:01] INFO  feishu channel connected"
  ],
  "truncated": false
}
```

```javascript
// 首次拉取
const r = await call('logs.tail', { limit: 100 })

// 增量拉取（传入上次的 cursor）
const r2 = await call('logs.tail', { cursor: r.cursor, limit: 100 })
```

### `voicewake.get`

获取语音唤醒配置。

**参数：** 无

```javascript
await call('voicewake.get')
```

### `voicewake.set`

设置语音唤醒配置。

**参数：** 语音唤醒配置对象

```javascript
await call('voicewake.set', { enabled: true, keyword: 'hey openclaw' })
```

---

## 20. Usage API

用量统计。

### `usage.status`

获取用量状态。

**参数：** 无

**响应：** 包含 token 用量、费用统计等信息

```javascript
await call('usage.status')
```

### `usage.cost`

获取费用详情。

**参数：** 无

```javascript
await call('usage.cost')
```

---

## 21. Doctor API

系统诊断。

### `doctor.memory.status`

获取内存使用状态。

**参数：** 无

**响应：** 内存使用详情

```javascript
await call('doctor.memory.status')
```

---

## 22. Wake API

唤醒 Agent。

### `wake`

唤醒 Agent 执行任务。

**参数：**

| 字段 | 类型 | 必填 | 说明 |
|------|------|:----:|------|
| mode | "now"\|"next-heartbeat" | 是 | 唤醒模式 |
| text | string | 是 | 唤醒文本/指令 |

```javascript
await call('wake', { mode: 'now', text: '请检查系统状态' })
```

### `send`

发送消息到指定目标。

**参数：**

| 字段 | 类型 | 必填 | 说明 |
|------|------|:----:|------|
| to | string | 是 | 目标（渠道:用户） |
| message | string | 否 | 文本消息 |
| mediaUrl | string | 否 | 媒体 URL |
| mediaUrls | string[] | 否 | 多个媒体 URL |
| channel | string | 否 | 指定渠道 |
| accountId | string | 否 | 指定账号 |
| agentId | string | 否 | Agent ID |
| threadId | string | 否 | 线程 ID |
| sessionKey | string | 否 | 会话 key |
| idempotencyKey | string | 是 | 幂等键 |

```javascript
await call('send', {
  to: 'user@feishu',
  message: '你好！',
  channel: 'feishu',
  idempotencyKey: `send-${Date.now()}`
})
```

---

## 错误处理

### 错误响应格式

```json
{
  "type": "res",
  "id": "req-1",
  "ok": false,
  "error": {
    "code": "INVALID_PARAMS",
    "message": "invalid sessions.reset params: at /reason: must be equal to constant",
    "retryable": false
  }
}
```

### 常见错误码

| 错误码 | 说明 |
|--------|------|
| `INVALID_PARAMS` | 参数校验失败 |
| `NOT_FOUND` | 资源不存在 |
| `UNAUTHORIZED` | 未授权（角色/权限不足） |
| `TIMEOUT` | 请求超时 |
| `RATE_LIMITED` | 请求频率限制 |
| `INTERNAL_ERROR` | 服务端内部错误 |

### 角色权限

| 角色 | 说明 |
|------|------|
| `operator` | 操作员，可调用大部分 API |
| `node` | 节点角色，可调用 `skills.bins` 等节点专属方法 |

### 超时处理

建议为每个请求设置 30 秒超时。部分接口（如 `chat.send`、`update.run`）可能需要更长超时。

```javascript
const timeout = setTimeout(() => reject(new Error('timeout')), 30000);
```

---

## 完整集成示例

```typescript
import WebSocket from 'ws';
import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import os from 'os';

// 1. 加载设备身份
const stateDir = process.env.OPENCLAW_STATE_DIR ?? path.join(os.homedir(), '.openclaw');
const identity = JSON.parse(
  fs.readFileSync(path.join(stateDir, 'identity', 'device.json'), 'utf8')
);

// 2. 连接 Gateway
const ws = new WebSocket('ws://localhost:18789', {
  headers: { Origin: 'http://localhost:8899' }
});

// 3. 处理认证握手
ws.on('message', (data) => {
  const frame = JSON.parse(data.toString());

  if (frame.type === 'event' && frame.event === 'connect.challenge') {
    const nonce = frame.payload.nonce;
    const signedAt = Date.now();

    // 构造 v3 签名
    const payload = [
      'v3', identity.deviceId, 'my-app', 'backend', 'operator',
      'operator.read,operator.write', String(signedAt),
      '', nonce, process.platform, ''
    ].join('|');

    const key = crypto.createPrivateKey(identity.privateKeyPem);
    const signature = crypto.sign(null, Buffer.from(payload), key)
      .toString('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');

    // 发送 connect
    call(ws, 'connect', {
      minProtocol: 3, maxProtocol: 3,
      client: { id: 'my-app', displayName: 'My App', version: '1.0.0', platform: process.platform, mode: 'backend' },
      role: 'operator',
      scopes: ['operator.read', 'operator.write'],
      auth: { deviceToken: 'your-device-token' },
      device: { id: identity.deviceId, publicKey: '...', signature, signedAt, nonce }
    });
  }

  // 4. 处理响应和事件
  if (frame.type === 'res') {
    // 分发到对应的 Promise
  }
  if (frame.type === 'event' && frame.event === 'chat.event') {
    // 处理 AI 流式回复
    console.log('AI:', frame.payload.message);
  }
});

// 5. 调用 API
async function main() {
  // 列出 agents
  const agents = await call(ws, 'agents.list');
  console.log('Agents:', agents.agents.map(a => a.name));

  // 创建会话
  const session = await call(ws, 'sessions.create', {
    agentId: 'tester',
    label: `My Session ${Date.now()}`
  });

  // 发送消息
  await call(ws, 'chat.send', {
    sessionKey: session.key,
    message: '你好，请帮我分析数据',
    idempotencyKey: `msg-${Date.now()}`
  });

  // 获取历史
  const history = await call(ws, 'chat.history', {
    sessionKey: session.key,
    limit: 10
  });
  console.log('Messages:', history.messages.length);
}
```

---

> 本文档基于 OpenClaw Gateway Protocol v3，覆盖 22 个 API 分类、100+ 个方法。
> 完整的 TypeScript 类型定义见 `src/gateway/protocol/schema/`。
> 测试用例见 `test/gateway-api-test/gateway-api-tests.ts`。
