# OpenClaw Gateway API 测试指南

> 本指南详细说明如何使用测试系统和UI界面测试OpenClaw Gateway API。

---

## 目录

1. [测试系统概述](#1-测试系统概述)
2. [环境准备](#2-环境准备)
3. [自动测试系统](#3-自动测试系统)
4. [UI测试界面](#4-ui测试界面)
5. [API测试用例](#5-api测试用例)
6. [常见问题](#6-常见问题)

---

## 1. 测试系统概述

### 1.1 组件

```
test/gateway-api-test/
├── gateway-api-tester.ts    # 核心测试框架和Gateway客户端
├── gateway-api-tests.ts     # 完整测试用例定义
├── gateway-api-report.ts    # 测试报告生成器
└── README.md               # 本文档
```

```
ui/gateway-api-tester/
├── index.html              # UI主页面
├── app.js                  # React应用
└── README.md               # 使用说明
```

### 1.2 测试覆盖

| 类别 | 方法数 | 说明 |
|------|--------|------|
| System | 5 | 健康检查、状态、身份 |
| Sessions | 17 | 会话管理全操作 |
| Chat | 4 | 聊天交互 |
| Agents | 10 | 智能体管理 |
| Models | 1 | 模型列表 |
| Tools | 2 | 工具目录 |
| Skills | 6 | 技能管理 |
| Channels | 2 | 渠道状态 |
| Config | 6 | 配置管理 |
| Cron | 7 | 定时任务 |
| TTS | 6 | 语音合成 |
| Talk | 3 | 对话模式 |
| Devices | 6 | 设备配对 |
| Nodes | 16 | 节点管理 |
| Approvals | 10 | 审批管理 |
| Secrets | 2 | 密钥管理 |
| Wizard | 4 | 向导流程 |
| Update | 1 | 更新检查 |
| Logs | 3 | 日志查看 |
| Usage | 2 | 使用统计 |

**总计: 100+ API方法**

---

## 2. 环境准备

### 2.1 前置条件

- Node.js 22+
- OpenClaw Gateway 运行中
- 已配置认证令牌（可选）

### 2.2 安装依赖

```bash
# 安装测试框架依赖
cd test/gateway-api-test

# 如果需要ws模块
npm install ws
```

### 2.3 Gateway配置

确保Gateway已启动并可访问：

```bash
# 启动Gateway（开发模式）
pnpm gateway:watch

# 或使用Docker
docker run -p 18789:18789 openclaw/openclaw gateway
```

### 2.4 获取认证令牌

```bash
# 查看当前认证配置
openclaw config get gateway.auth.mode

# 或使用默认令牌
cat ~/.openclaw/gateway-token
```

---

## 3. 自动测试系统

### 3.1 运行所有测试

```bash
# 基本用法
pnpm tsx gateway-api-tester.ts ws://localhost:18789

# 带认证令牌
pnpm tsx gateway-api-tester.ts ws://localhost:18789 YOUR_AUTH_TOKEN

# 指定输出目录
OPENCLAW_GATEWAY_URL=ws://localhost:18789 \
OPENCLAW_AUTH_TOKEN=your_token \
pnpm tsx gateway-api-tester.ts
```

### 3.2 运行特定测试

使用Vitest运行测试套件：

```bash
# 运行所有测试
pnpm vitest run test/gateway-api-test/gateway-api-tests.ts

# 运行特定测试文件
pnpm vitest run test/gateway-api-test/gateway-api-tests.ts --grep "Sessions"

# 运行带UI的测试
pnpm vitest test test/gateway-api-test/gateway-api-tests.ts
```

### 3.3 生成报告

```bash
# 生成HTML报告
pnpm tsx gateway-api-report.ts test-report.json html

# 生成Markdown报告
pnpm tsx gateway-api-report.ts test-report.json markdown

# 报告将保存到 test-reports/ 目录
```

### 3.4 测试输出示例

```
🚀 Starting Gateway API Tests

Gateway URL: ws://localhost:18789
Auth Token: ***
============================================================

📂 Testing System...
  ✅ health
  ✅ status
  ✅ gateway.identity.get
  ✅ system-presence

📂 Testing Sessions...
  ✅ sessions.list
  ✅ sessions.create
  ✅ sessions.get
  ❌ sessions.send: Agent not configured

============================================================
📊 TEST REPORT
============================================================

📈 Summary:
   Total:  25
   Passed: 23 (92.0%)
   Failed: 2 (8.0%)
   Duration: 15234ms

📂 By Category:
   ✅ System: 4/4
   ⚠️ Sessions: 3/4
   ✅ Chat: 2/2
   ...

============================================================
```

---

## 4. UI测试界面

### 4.1 启动UI

```bash
# 方式1: 直接打开HTML文件
open ui/gateway-api-tester/index.html

# 方式2: 使用本地服务器
npx serve ui/gateway-api-tester

# 方式3: 集成到现有服务
# 访问 http://localhost:3000/gateway-api-tester
```

### 4.2 连接Gateway

1. 打开UI界面
2. 输入Gateway URL (默认: `ws://localhost:18789`)
3. 输入认证令牌（如果有）
4. 点击 **Connect**

### 4.3 界面说明

```
┌─────────────────────────────────────────────────────────────────────┐
│ Gateway API Tester                    [Connected] [Disconnect]         │
├──────────────────┬────────────────────────────────────────────────────┤
│ API Methods     │ Method: sessions.send                            │
│ ───────────────  │ Parameters: {key: "..."}                        │
│ 🔍 Search...    │                                                │
│                  │ [Params] [Response] [History]                   │
│ 📂 System       │ ┌─────────────────────────────────────────────┐ │
│   health        │ │ {                                            │ │
│   status        │ │   "key": "webchat:default:main",          │ │
│   ...           │ │   "message": "Hello!"                       │ │
│ 📂 Sessions     │ │ }                                            │ │
│   sessions.list │ └─────────────────────────────────────────────┘ │
│   sessions.send │                                                │
│   ...           │ [▶ Execute]                                    │
│ 📂 Chat        │                                                │
│   ...           │ Response:                                       │
│                  │ ┌─────────────────────────────────────────────┐ │
│                  │ │ ✓ Success (234ms)                          │ │
│                  │ │ {                                          │ │
│                  │ │   "runId": "abc123",                       │ │
│                  │ │   "status": "running"                      │ │
│                  │ │ }                                          │ │
│                  │ └─────────────────────────────────────────────┘ │
└──────────────────┴────────────────────────────────────────────────┘
```

### 4.4 功能说明

| 功能 | 说明 |
|------|------|
| 搜索方法 | 在左侧边栏输入关键词搜索API方法 |
| 选择方法 | 点击方法名自动选择并加载模板参数 |
| 编辑参数 | 在Parameters标签编辑JSON参数 |
| 执行调用 | 点击Execute发送请求 |
| 查看响应 | Response标签显示格式化响应 |
| 历史记录 | History标签显示最近50次调用 |
| 快速操作 | 底部快捷按钮快速测试常用方法 |

---

## 5. API测试用例

### 5.1 系统接口

```typescript
// 健康检查
await client.request('health');

// 获取完整状态
await client.request('status');

// 获取Gateway身份
await client.request('gateway.identity.get');

// 获取在线设备
await client.request('system-presence');
```

### 5.2 会话接口

```typescript
// 列出所有会话
await client.request('sessions.list', {
  limit: 10,
  includeDerivedTitles: true,
  includeLastMessage: true
});

// 创建会话
const session = await client.request('sessions.create', {
  agentId: 'default',
  label: 'Test Session'
});

// 发送消息
await client.request('sessions.send', {
  key: session.key,
  message: 'Hello, how are you?',
  thinking: 'high'
});

// 更新会话设置
await client.request('sessions.patch', {
  key: session.key,
  thinkingLevel: 'low',
  verboseLevel: 'default'
});

// 重置会话
await client.request('sessions.reset', {
  key: session.key,
  reason: 'test'
});

// 删除会话
await client.request('sessions.delete', {
  key: session.key
});
```

### 5.3 聊天接口

```typescript
// 发送聊天消息
await client.request('chat.send', {
  key: 'webchat:default:main',
  message: 'What is the weather today?',
  thinking: 'high'
});

// 中止运行
await client.request('chat.abort', {
  key: 'webchat:default:main'
});

// 获取历史
await client.request('chat.history', {
  key: 'webchat:default:main',
  limit: 50
});
```

### 5.4 配置接口

```typescript
// 获取配置
const config = await client.request('config.get');

// 获取Schema
const schema = await client.request('config.schema');

// 更新配置 (需要admin权限)
await client.request('config.patch', {
  patch: {
    gateway: {
      verbose: true
    }
  }
});

// 查询配置路径
await client.request('config.schema.lookup', {
  path: 'gateway'
});
```

### 5.5 工具和技能

```typescript
// 获取工具目录
await client.request('tools.catalog', {
  agentId: 'default'
});

// 获取技能状态
await client.request('skills.status', {
  agentId: 'default'
});

// 获取技能Bins
await client.request('skills.bins');
```

### 5.6 渠道管理

```typescript
// 获取渠道状态
const channels = await client.request('channels.status');

// 登出渠道
await client.request('channels.logout', {
  channelId: 'telegram'
});
```

### 5.7 Cron定时任务

```typescript
// 列出Cron任务
await client.request('cron.list');

// 添加Cron任务
await client.request('cron.add', {
  spec: '*/5 * * * *',
  handler: 'wake',
  params: { text: 'Check news' }
});

// 运行Cron任务
await client.request('cron.run', {
  id: 'task-123'
});
```

### 5.8 设备配对

```typescript
// 列出已配对设备
await client.request('device.pair.list');

// 审批设备配对
await client.request('device.pair.approve', {
  deviceId: 'device-abc'
});

// 撤销设备令牌
await client.request('device.token.revoke', {
  deviceId: 'device-abc'
});
```

---

## 6. 常见问题

### 6.1 连接失败

**问题**: `WebSocket connection failed`

**解决**:
1. 确认Gateway正在运行: `ss -ltnp | grep 18789`
2. 检查防火墙设置
3. 验证URL是否正确 (ws:// vs wss://)

### 6.2 认证错误

**问题**: `AUTH_TOKEN_INVALID`

**解决**:
1. 检查认证令牌是否正确
2. 确认令牌未过期
3. 验证Gateway认证模式

### 6.3 权限不足

**问题**: `AUTH_SCOPE_INSUFFICIENT`

**解决**:
连接时需要请求完整权限范围:
```javascript
{
  scopes: [
    'operator.read',
    'operator.write',
    'operator.admin',
    'operator.approvals',
    'operator.pairing'
  ]
}
```

### 6.4 超时问题

**问题**: `Request timeout`

**解决**:
1. 增加超时时间: `client.request(method, params, { timeout: 60000 })`
2. 检查Gateway负载
3. 确认网络连接稳定

### 6.5 会话不存在

**问题**: `SESSION_NOT_FOUND`

**解决**:
1. 先创建会话: `sessions.create`
2. 使用正确的sessionKey格式: `channelId:accountId[:threadId]`

---

## 附录A: 测试配置环境变量

| 变量 | 说明 | 默认值 |
|------|------|--------|
| `OPENCLAW_GATEWAY_URL` | Gateway WebSocket URL | `ws://localhost:18789` |
| `OPENCLAW_AUTH_TOKEN` | 认证令牌 | 无 |
| `TEST_TIMEOUT_MS` | 测试超时 | 30000 |
| `REPORT_OUTPUT_DIR` | 报告输出目录 | `./test-reports` |

## 附录B: 测试报告格式

```typescript
interface TestReport {
  summary: {
    total: number;       // 总测试数
    passed: number;      // 通过数
    failed: number;     // 失败数
    skipped: number;     // 跳过数
    duration: number;    // 总耗时(ms)
  };
  results: TestCaseResult[];
  errors: Error[];       // 系统错误
}

interface TestCaseResult {
  name: string;          // 测试名称
  category: string;      // 分类
  method?: string;      // API方法
  passed: boolean;       // 是否通过
  duration: number;     // 耗时(ms)
  error?: string;        // 错误信息
  data?: unknown;        // 响应数据
}
```

## 附录C: 报告查看

报告文件位于 `test-reports/` 目录：

- `report-2024-01-01T12-00-00.html` - HTML可视化报告
- `report-2024-01-01T12-00-00.json` - JSON原始数据
- `report-2024-01-01T12-00-00.md` - Markdown格式

---

*文档版本: 1.0.0 | 更新日期: 2026-04-05*
