# OpenClaw Gateway API 手动测试操作指南

> 面向开发者的实操手册，帮助你快速上手 Gateway API 的手动测试与接口调试。

---

## 目录

- [环境准备](#环境准备)
- [快速开始](#快速开始)
- [两种测试方式](#两种测试方式)
- [手动调试单个接口](#手动调试单个接口)
- [连接与认证调试](#连接与认证调试)
- [UI 界面测试](#ui-界面测试)
- [查看测试报告](#查看测试报告)
- [常见问题排查](#常见问题排查)
- [附录：环境变量](#附录环境变量)

---

## 环境准备

### 前置条件

- Node.js 22+
- OpenClaw Gateway 已启动（默认 `ws://localhost:18789`）
- 设备已完成配对（`~/.openclaw/identity/device.json` 存在）

### 安装依赖

```bash
cd test/gateway-api-test
npm install
```

安装完成后目录结构：

```
test/gateway-api-test/
├── gateway-api-tester.ts    # 核心客户端 + 独立测试脚本
├── gateway-api-tests.ts     # Vitest 测试套件（47 个用例）
├── gateway-api-report.ts    # 报告生成器
├── vitest.config.ts         # Vitest 配置
├── package.json
├── GATEWAY-API.md           # 接口文档
├── TEST-REPORT.md           # 测试报告
└── test-reports/            # JSON 测试结果
```

### 确认 Gateway 运行

```bash
# 检查端口是否监听
ss -ltnp | grep 18789
# 或
lsof -i :18789
```

---

## 快速开始

30 秒跑通全部测试：

```bash
cd test/gateway-api-test

# 方式一：独立脚本（34 个接口，快速冒烟）
OPENCLAW_GATEWAY_TOKEN=your-token npm test

# 方式二：Vitest 套件（47 个用例，含生命周期测试）
OPENCLAW_GATEWAY_TOKEN=your-token npm run test:vitest
```

不需要 token 时可以省略环境变量，客户端会尝试无 token 连接。

---

## 两种测试方式

### 方式一：独立脚本 `npm test`

直接执行 `gateway-api-tester.ts`，逐个调用 34 个核心接口，终端实时输出结果：

```
🚀 OpenClaw Gateway API Tester

📡 连接Gateway...
✅ 连接成功!

🧪 health... ✅ (3ms)
🧪 status... ✅ (10ms)
🧪 sessions.list... ✅ (14ms)
...

📊 测试结果汇总
  ✅ 通过: 34
  ❌ 失败: 0
  📈 总计: 34

📄 报告已保存: ./test-reports/test-results-xxx.json
```

适合快速验证 Gateway 是否正常工作。

### 方式二：Vitest 套件 `npm run test:vitest`

运行 `gateway-api-tests.ts`，包含 47 个测试用例，覆盖完整的 CRUD 生命周期：

```bash
# 运行全部
OPENCLAW_GATEWAY_TOKEN=your-token npm run test:vitest

# 详细输出
OPENCLAW_GATEWAY_TOKEN=your-token npx vitest run --config vitest.config.ts --reporter=verbose

# 只运行某个分类
OPENCLAW_GATEWAY_TOKEN=your-token npx vitest run --config vitest.config.ts -t "Sessions API"

# 只运行某个用例
OPENCLAW_GATEWAY_TOKEN=your-token npx vitest run --config vitest.config.ts -t "sessions.create"
```

输出示例：

```
 ✓ gateway-api-tests.ts > System API > health 3ms
 ✓ gateway-api-tests.ts > System API > status 12ms
 ✓ gateway-api-tests.ts > Sessions API > sessions.list 14ms
 ✓ gateway-api-tests.ts > Sessions API > sessions.create 21ms
 ...

 Test Files  1 passed (1)
      Tests  47 passed (47)
   Duration  1.99s
```

---

## 手动调试单个接口

当你需要单独测试某个接口、调整参数观察返回值时，写一个小脚本最方便。

### 方法一：写 tsx 脚本

创建 `debug.ts`：

```typescript
import { GatewayClient } from './gateway-api-tester.js';

const client = new GatewayClient({
  gatewayUrl: 'ws://localhost:18789',
  authToken: process.env['OPENCLAW_GATEWAY_TOKEN'] ?? '',
});

await client.connect();
console.log('Connected!');

// ---- 在这里调用你要测试的接口 ----

// 例1：列出会话
const sessions = await client.request('sessions.list', { limit: 5 });
console.log('sessions.list:', JSON.stringify(sessions, null, 2));

// 例2：创建会话
const created = await client.request('sessions.create', {
  agentId: 'tester',
  label: `Debug ${Date.now()}`
});
console.log('sessions.create:', JSON.stringify(created, null, 2));

// 例3：获取聊天历史
const history = await client.request('chat.history', {
  sessionKey: 'agent:tester:main',
  limit: 3
});
console.log('chat.history:', JSON.stringify(history, null, 2));

// 例4：获取配置 schema
const schema = await client.request('config.schema.lookup', { path: 'gateway' });
console.log('config.schema.lookup:', JSON.stringify(schema, null, 2));

// ---- 结束 ----

client.disconnect();
```

运行：

```bash
OPENCLAW_GATEWAY_TOKEN=your-token npx tsx debug.ts
```

### 方法二：用 Node REPL 交互式调试

```bash
OPENCLAW_GATEWAY_TOKEN=your-token npx tsx
```

然后在 REPL 中：

```typescript
const { GatewayClient } = await import('./gateway-api-tester.js');
const c = new GatewayClient({ gatewayUrl: 'ws://localhost:18789', authToken: process.env.OPENCLAW_GATEWAY_TOKEN });
await c.connect();

// 随意调用
await c.request('health');
await c.request('agents.list');
await c.request('models.list');

c.disconnect();
```

### 方法三：修改 Vitest 用例

直接在 `gateway-api-tests.ts` 中修改参数，用 `test.only` 只跑一个用例：

```typescript
test.only('sessions.list', async () => {
  const r = await call('sessions.list', { limit: 5, agentId: 'tester' });
  console.log(JSON.stringify(r, null, 2));  // 打印完整响应
  expect(r.success).toBe(true);
});
```

```bash
OPENCLAW_GATEWAY_TOKEN=your-token npx vitest run --config vitest.config.ts
```

---

## 连接与认证调试

### 认证流程

```
客户端                              Gateway
  |                                    |
  |--- WebSocket 连接 ----------------->|
  |                                    |
  |<-- connect.challenge (nonce) ------|
  |                                    |
  |--- connect (v3签名+设备信息) ------>|
  |                                    |
  |<-- hello-ok (连接成功) ------------|
  |                                    |
  |--- req: health ------------------->|
  |<-- res: { ok: true } -------------|
```

### 设备身份文件

客户端自动加载 `~/.openclaw/identity/device.json`：

```json
{
  "version": 1,
  "deviceId": "704e979a...",
  "publicKeyPem": "-----BEGIN PUBLIC KEY-----\n...",
  "privateKeyPem": "-----BEGIN PRIVATE KEY-----\n..."
}
```

如果文件不存在，客户端会自动生成新的 Ed25519 密钥对，但新设备需要完成配对才能连接。

### 检查设备是否已配对

```bash
cat ~/.openclaw/devices/paired.json | python3 -m json.tool
```

查找你的 `deviceId` 是否在列表中。

### 连接模式

| 模式 | 说明 | 适用场景 |
|------|------|----------|
| `backend` | 后端服务模式 | 自动化测试、服务集成 |
| `ui` | UI 客户端模式 | 浏览器界面 |

测试客户端默认使用 `backend` 模式。

### 手动验证连接

```bash
# 快速验证：只跑 health 接口
OPENCLAW_GATEWAY_TOKEN=your-token npx tsx -e "
  const { GatewayClient } = await import('./gateway-api-tester.js');
  const c = new GatewayClient({ gatewayUrl: 'ws://localhost:18789', authToken: process.env.OPENCLAW_GATEWAY_TOKEN });
  await c.connect();
  console.log('OK:', await c.request('health'));
  c.disconnect();
"
```

---

## UI 界面测试

除了命令行，还可以用浏览器 UI 手动测试接口。

### 启动 UI

```bash
# 方式一：直接打开
open ui/gateway-api-tester/index.html

# 方式二：本地服务器
cd ui/gateway-api-tester
npx serve .
# 然后访问 http://localhost:3000
```

### UI 操作流程

1. 输入 Gateway URL（默认 `ws://localhost:18789`）
2. 输入认证 Token（可选）
3. 点击 Connect 连接
4. 左侧选择 API 方法
5. 中间编辑 JSON 参数
6. 点击 Execute 执行
7. 右侧查看响应结果

### UI 界面布局

```
┌──────────────────────────────────────────────────────────┐
│  Gateway URL: [ws://localhost:18789]  Token: [***]       │
│  [Connect]  [Disconnect]                    [Connected]  │
├──────────────┬───────────────────────────────────────────┤
│ API Methods  │  Method: sessions.list                    │
│              │                                           │
│ 🔍 Search   │  Parameters:                              │
│              │  ┌─────────────────────────────────────┐  │
│ System       │  │ { "limit": 10 }                     │  │
│  health      │  └─────────────────────────────────────┘  │
│  status      │                                           │
│ Sessions     │  [Execute]                                │
│  sessions.   │                                           │
│  sessions.   │  Response:                                │
│ Chat         │  ┌─────────────────────────────────────┐  │
│  chat.send   │  │ ✅ Success (14ms)                    │  │
│  chat.hist   │  │ { "sessions": [...], "count": 10 }  │  │
│ ...          │  └─────────────────────────────────────┘  │
└──────────────┴───────────────────────────────────────────┘
```

---

## 查看测试报告

### JSON 报告

独立脚本每次运行后自动保存：

```bash
ls test-reports/
# test-results-1775801771515.json

cat test-reports/test-results-*.json | python3 -m json.tool
```

### 生成 HTML 报告

```bash
npx tsx gateway-api-report.ts test-reports/test-results-xxx.json html
# => test-reports/report-xxx.html
```

### 生成 Markdown 报告

```bash
npx tsx gateway-api-report.ts test-reports/test-results-xxx.json markdown
# => test-reports/report-xxx.md
```

---

## 常见问题排查

### 连接失败：`WebSocket connection failed`

```bash
# 1. 确认 Gateway 在运行
ss -ltnp | grep 18789

# 2. 确认 URL 正确（ws:// 不是 wss://）
echo $OPENCLAW_GATEWAY_URL

# 3. 尝试直接连接
npx wscat -c ws://localhost:18789
```

### 认证失败：`device identity mismatch`

设备身份文件路径不对，或者生成了新的密钥但未配对。

```bash
# 检查身份文件是否存在
cat ~/.openclaw/identity/device.json | head -5

# 检查是否已配对
cat ~/.openclaw/devices/paired.json | python3 -c "
import json, sys
data = json.load(sys.stdin)
for d in data.get('devices', []):
    print(d.get('deviceId', '')[:16], d.get('clientId'), d.get('mode'))
"
```

### 认证失败：`pairing required`

设备未配对。需要通过已配对的客户端（如 OpenClaw Mac App）批准配对请求。

### 参数错误：`invalid xxx params`

参数格式不符合 schema。常见问题：

| 错误 | 原因 | 修复 |
|------|------|------|
| `must have required property 'sessionKey'` | `chat.history` 用了 `key` 而不是 `sessionKey` | 改为 `{ sessionKey: '...' }` |
| `must be equal to constant` | `sessions.reset` 的 `reason` 只接受 `"new"` 或 `"reset"` | 不要传自定义字符串 |
| `label already in use` | `sessions.create` 的 label 重复 | 加时间戳：`` `Test ${Date.now()}` `` |

### 权限不足：`unauthorized role: operator`

部分方法仅限 `node` 角色调用：

| 方法 | 所需角色 |
|------|----------|
| `skills.bins` | node |

operator 角色无法调用这些方法，属于正常行为。

### 超时：`Timeout waiting for xxx`

```bash
# 部分接口较慢，增加超时
# 在代码中修改 rawSend 的 timeout 值（默认 30s）
# 或在 vitest.config.ts 中调整 testTimeout
```

### 运行时错误：`Cannot find module '@buape/carbon'`

当前环境缺少可选依赖，影响 `sessions.reset` 和 `sessions.delete`。这是环境问题，不影响其他接口测试。

---

## 附录：环境变量

| 变量 | 说明 | 默认值 |
|------|------|--------|
| `OPENCLAW_GATEWAY_URL` | Gateway WebSocket 地址 | `ws://localhost:18789` |
| `OPENCLAW_GATEWAY_TOKEN` | 认证令牌 | 空 |
| `OPENCLAW_AUTH_TOKEN` | 认证令牌（别名） | 空 |
| `OPENCLAW_STATE_DIR` | 状态目录（含设备身份） | `~/.openclaw` |

## 附录：相关文件

| 文件 | 说明 |
|------|------|
| `GATEWAY-API.md` | 完整接口文档（22 个分类、100+ 方法） |
| `TEST-REPORT.md` | 最近一次测试报告 |
| `gateway-api-tester.ts` | 核心客户端和独立测试脚本 |
| `gateway-api-tests.ts` | Vitest 测试套件（47 个用例） |
| `gateway-api-report.ts` | HTML/Markdown/JSON 报告生成器 |
| `vitest.config.ts` | Vitest 配置 |

---

*最后更新：2026-04-10*
