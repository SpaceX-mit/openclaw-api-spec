# OpenClaw API 测试系统使用指南

> 本文档说明如何使用自动测试系统和UI界面测试OpenClaw Gateway API。

---

## 📊 API完整性验证结果

### ✅ API文档完整性确认

**总计API方法: 100+**

| 分类 | 方法数 | 状态 |
|------|--------|------|
| System | 5 | ✅ 完整 |
| Sessions | 17 | ✅ 完整 |
| Chat | 4 | ✅ 完整 |
| Agents | 10 | ✅ 完整 |
| Models | 1 | ✅ 完整 |
| Tools | 2 | ✅ 完整 |
| Skills | 6 | ✅ 完整 |
| Channels | 2 | ✅ 完整 |
| Config | 6 | ✅ 完整 |
| Cron | 7 | ✅ 完整 |
| TTS | 6 | ✅ 完整 |
| Talk | 3 | ✅ 完整 |
| Devices | 6 | ✅ 完整 |
| Nodes | 16 | ✅ 完整 |
| Approvals | 10 | ✅ 完整 |
| Secrets | 2 | ✅ 完整 |
| Wizard | 4 | ✅ 完整 |
| Update | 1 | ✅ 完整 |
| Logs | 3 | ✅ 完整 |
| Usage | 2 | ✅ 完整 |
| Send | 2 | ✅ 完整 |
| Doctor | 1 | ✅ 完整 |
| Heartbeat | 2 | ✅ 完整 |

**结论**: API.md中的接口定义**完整**，可支持二次开发。

---

## 🧪 测试系统组件

### 文件结构

```
openclaw/
├── docs/
│   ├── ARCHITECTURE.md          # 架构文档
│   ├── API.md                   # 完整API参考
│   ├── PRINCIPLES.md            # 核心原理
│   └── API_TEST_GUIDE.md        # 本文档
│
├── test/
│   └── gateway-api-test/
│       ├── gateway-api-tester.ts   # 核心测试框架
│       ├── gateway-api-tests.ts    # 测试用例
│       ├── gateway-api-report.ts   # 报告生成器
│       ├── README.md              # 测试说明
│       └── package.json
│
├── ui/
│   └── gateway-api-tester/
│       ├── index.html             # UI主页面
│       ├── app.js                 # React应用
│       └── README.md              # UI说明
│
└── scripts/
    └── run-api-tests.sh          # 一键测试脚本
```

---

## 🚀 快速开始

### 1. 启动Gateway

```bash
# 开发模式
pnpm gateway:watch

# 或使用Docker
docker run -p 18789:18789 openclaw/openclaw
```

### 2. 运行自动测试

```bash
# 方式1: 使用脚本 (推荐)
./scripts/run-api-tests.sh

# 方式2: 直接运行
pnpm tsx test/gateway-api-test/gateway-api-tester.ts ws://localhost:18789

# 方式3: 带认证
pnpm tsx test/gateway-api-test/gateway-api-tester.ts ws://localhost:18789 YOUR_TOKEN
```

### 3. 打开UI测试

```bash
# 方式1: 直接打开
open ui/gateway-api-tester/index.html

# 方式2: 使用本地服务器
npx serve ui/gateway-api-tester
# 访问 http://localhost:3000
```

---

## 📋 测试用例说明

### 系统测试

| 方法 | 测试内容 | 预期结果 |
|------|----------|----------|
| `health` | Gateway健康检查 | 返回健康状态 |
| `status` | 完整状态信息 | 包含channels, agents等 |
| `gateway.identity.get` | 获取设备身份 | 返回deviceId |

### 会话测试

| 方法 | 测试内容 | 预期结果 |
|------|----------|----------|
| `sessions.list` | 列出所有会话 | 返回会话数组 |
| `sessions.create` | 创建新会话 | 返回会话对象含key |
| `sessions.send` | 发送消息 | 触发Agent执行 |
| `sessions.patch` | 更新设置 | 修改会话配置 |
| `sessions.reset` | 重置会话 | 清空历史 |
| `sessions.delete` | 删除会话 | 移除会话 |

### 聊天测试

| 方法 | 测试内容 | 预期结果 |
|------|----------|----------|
| `chat.send` | 发送消息 | 返回runId |
| `chat.abort` | 中止执行 | 停止运行 |
| `chat.history` | 获取历史 | 返回消息列表 |

### 配置测试

| 方法 | 测试内容 | 预期结果 |
|------|----------|----------|
| `config.get` | 获取配置 | 返回完整配置 |
| `config.schema` | 获取Schema | 返回类型定义 |
| `config.patch` | 补丁更新 | 部分更新配置 |

---

## 🎨 UI界面功能

### 连接配置

```
┌─────────────────────────────────────────┐
│  Gateway URL: ws://localhost:18789      │
│  Auth Token: [••••••••••••]           │
│  Device ID: [自动生成]                 │
│                                         │
│         [Connect]                      │
└─────────────────────────────────────────┘
```

### API调用流程

```
1. 选择方法 ──► 2. 编辑参数 ──► 3. 点击执行 ──► 4. 查看结果
     │                │                │                │
     ▼                ▼                ▼                ▼
  左侧分类        JSON编辑器       Execute按钮      响应面板
  方法列表        参数模板         Loading状态     语法高亮
```

### 快速操作按钮

- **Health Check**: 测试Gateway状态
- **List Sessions**: 列出所有会话
- **Channel Status**: 渠道连接状态
- **List Models**: 可用模型列表
- **Get Config**: 当前配置
- **Tool Catalog**: 工具目录

---

## 📝 测试报告

### 报告格式

```json
{
  "summary": {
    "total": 100,
    "passed": 95,
    "failed": 5,
    "duration": 12500
  },
  "results": [
    {
      "name": "Sessions/sessions.list",
      "category": "Sessions",
      "method": "sessions.list",
      "passed": true,
      "duration": 45
    }
  ],
  "errors": []
}
```

### HTML报告

报告自动生成在 `test-reports/` 目录:

- `report_20240101_120000.html` - 可视化报告
- `test_output_20240101_120000.txt` - 原始输出

---

## ⚠️ 常见问题

### 连接失败

```bash
# 检查Gateway是否运行
ss -ltnp | grep 18789

# 检查日志
tail -f ~/.openclaw/logs/gateway.log
```

### 认证错误

```bash
# 查看当前认证配置
openclaw config get gateway.auth.mode

# 获取新令牌
openclaw gateway token
```

### 超时

UI默认30秒超时，可通过修改代码调整:
```javascript
// app.js
const timeout = setTimeout(() => {
  reject(new Error('Request timeout'));
}, 60000); // 改为60秒
```

---

## 🔧 开发调试

### 调试特定方法

```bash
# 在Node中测试单个方法
node --loader tsx/esm << 'EOF'
import { GatewayClient } from './test/gateway-api-test/gateway-api-tester.ts';

const client = new GatewayClient({
  gatewayUrl: 'ws://localhost:18789',
});

await client.connect();
const result = await client.request('health');
console.log(result);

client.disconnect();
EOF
```

### 添加新测试用例

在 `test/gateway-api-test/gateway-api-tests.ts` 中添加:

```typescript
test('my.new.method - Description', async () => {
  const result = await client.request('my.new.method', {
    param1: 'value',
  });
  expect(result.success).toBe(true);
});
```

---

## 📚 相关文档

- [架构文档](ARCHITECTURE.md)
- [API参考](API.md)
- [核心原理](PRINCIPLES.md)
- [插件开发指南](plugins/building-plugins.md)
- [Gateway协议](gateway/protocol.md)

---

*文档版本: 1.0.0 | 更新日期: 2026-04-05*
