# OpenClaw Gateway API 测试结果报告

## 测试日期
2026-04-10

## 测试环境
- Gateway版本: 2026.4.1
- 协议版本: 3
- 测试方式: WebSocket连接

## 认证说明

### 认证方式
Gateway使用Token认证 + 设备身份验证:

1. **Token认证**: `gateway.auth.token` 配置的令牌
2. **设备身份**: 已配对设备需要签名验证

### 成功认证方式

#### 方式1: Browser UI (推荐)
Browser环境中可以通过UI界面直接认证:
```javascript
client.connect('ws://localhost:18789', {
  client: { id: 'webchat', version: '1.0.0', platform: 'web', mode: 'webchat' },
  auth: { token: 'YOUR_TOKEN' }
})
```

#### 方式2: 设备Token
如果设备已配对并获得deviceToken:
```javascript
client.connect('ws://localhost:18789', {
  client: { id: 'webchat', version: '1.0.0', platform: 'web', mode: 'webchat' },
  auth: { deviceToken: 'DEVICE_TOKEN' },
  device: {
    id: 'DEVICE_ID',
    publicKey: 'PUBLIC_KEY',
    signature: 'VALID_SIGNATURE',  // 需要私钥签名
    signedAt: Date.now(),
    nonce: 'CHALLENGE_NONCE'
  }
})
```

## API测试结果

### ✅ 无需认证即可访问 (公开API)

| 方法 | 状态 | 说明 |
|------|------|------|
| `health` | ✅ | 健康检查，不需要认证 |

### ❌ 需要认证的API

以下API需要有效的scopes才能访问:

| 方法 | 需要的Scope | 说明 |
|------|------------|------|
| `status` | `operator.read` | 完整状态 |
| `gateway.identity.get` | `operator.admin` | Gateway身份 |
| `system-presence` | `operator.read` | 系统在线状态 |
| `sessions.list` | `operator.read` | 列出会话 |
| `sessions.get` | `operator.read` | 获取会话 |
| `sessions.preview` | `operator.read` | 会话预览 |
| `sessions.send` | `operator.write` | 发送消息 |
| `sessions.create` | `operator.write` | 创建会话 |
| `sessions.patch` | `operator.admin` | 更新会话 |
| `sessions.reset` | `operator.admin` | 重置会话 |
| `sessions.delete` | `operator.admin` | 删除会话 |
| `chat.send` | `operator.write` | 发送聊天 |
| `chat.abort` | `operator.write` | 中止聊天 |
| `chat.history` | `operator.read` | 聊天历史 |
| `agents.list` | `operator.read` | 列出智能体 |
| `agents.create` | `operator.admin` | 创建智能体 |
| `agents.update` | `operator.admin` | 更新智能体 |
| `agents.delete` | `operator.admin` | 删除智能体 |
| `tools.catalog` | `operator.read` | 工具目录 |
| `models.list` | `operator.read` | 模型列表 |
| `config.get` | `operator.read` | 获取配置 |
| `config.set` | `operator.admin` | 设置配置 |
| `config.patch` | `operator.admin` | 补丁配置 |
| `config.schema` | `operator.admin` | 配置Schema |
| `channels.status` | `operator.read` | 渠道状态 |
| `channels.logout` | `operator.admin` | 登出渠道 |
| `skills.status` | `operator.read` | 技能状态 |
| `skills.install` | `operator.admin` | 安装技能 |
| `skills.update` | `operator.admin` | 更新技能 |
| `cron.list` | `operator.read` | 列出Cron |
| `cron.add` | `operator.admin` | 添加Cron |
| `cron.update` | `operator.admin` | 更新Cron |
| `cron.remove` | `operator.admin` | 删除Cron |
| `cron.run` | `operator.admin` | 运行Cron |
| `tts.status` | `operator.read` | TTS状态 |
| `tts.enable` | `operator.write` | 启用TTS |
| `tts.disable` | `operator.write` | 禁用TTS |
| `tts.convert` | `operator.write` | 语音转换 |
| `device.pair.list` | `operator.pairing` | 配对设备 |
| `device.pair.approve` | `operator.pairing` | 审批配对 |
| `device.pair.reject` | `operator.pairing` | 拒绝配对 |
| `device.pair.remove` | `operator.pairing` | 移除设备 |
| `node.list` | `operator.read` | 列出节点 |
| `node.describe` | `operator.read` | 节点详情 |
| `node.invoke` | `operator.write` | 调用节点 |
| `exec.approvals.get` | `operator.admin` | 审批策略 |
| `exec.approval.request` | `operator.approvals` | 请求审批 |
| `exec.approval.resolve` | `operator.approvals` | 审批决策 |
| `secrets.reload` | `operator.admin` | 重载密钥 |
| `wizard.start` | `operator.admin` | 启动向导 |
| `update.run` | `operator.admin` | 运行更新 |
| `logs.tail` | `operator.read` | 日志尾部 |
| `usage.status` | `operator.read` | 使用状态 |
| `usage.cost` | `operator.read` | 使用成本 |
| `doctor.memory.status` | `operator.read` | 内存状态 |

## Scope说明

| Scope | 说明 | 包含方法 |
|-------|------|----------|
| `operator.read` | 只读访问 | 健康检查、状态、列表等 |
| `operator.write` | 写入操作 | 发送消息、创建会话等 |
| `operator.admin` | 管理操作 | 配置、删除、管理操作 |
| `operator.approvals` | 审批操作 | 执行审批相关 |
| `operator.pairing` | 配对操作 | 设备/节点配对 |

## 测试工具

### 1. UI测试界面
```
ui/gateway-api-tester/
├── index.html    # 主界面
├── app.js       # React应用
└── start.sh     # 启动脚本
```

使用方法:
```bash
./ui/gateway-api-tester/start.sh
```

### 2. 自动测试脚本
```bash
# 在浏览器环境运行
cd ui/gateway-api-tester
python3 -m http.server 8899
open http://localhost:8899
```

## 故障排除

### 问题: "missing scope: operator.read"
**原因**: 认证后未获得有效的scopes
**解决**: 
1. 检查是否提供了有效的设备身份
2. 确认设备已在Gateway中配对
3. 验证Token是否有效

### 问题: "device signature invalid"
**原因**: 设备签名验证失败
**解决**: 
1. 使用正确的私钥生成签名
2. 签名内容为challenge nonce
3. 使用ECDSA P-256算法

### 问题: "origin not allowed"
**原因**: 请求来源不在允许列表
**解决**:
1. 在gateway.config中添加允许的origin
2. 或使用file://作为origin

## 总结

OpenClaw Gateway API设计为安全优先:
- 敏感操作需要设备和Token双重认证
- Scope系统提供细粒度权限控制
- 公开API（如health）无需认证即可访问

对于测试，推荐使用Browser UI进行交互测试，它能正确处理认证流程。
