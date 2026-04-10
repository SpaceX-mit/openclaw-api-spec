# OpenClaw Gateway API Tester UI

> 基于浏览器的Gateway API手动测试界面

## 快速开始

### 方式1: 直接打开
```bash
# 直接在浏览器中打开
open index.html
```

### 方式2: 使用本地服务器
```bash
# 安装serve
npx serve .

# 或使用Python
python3 -m http.server 8080

# 访问 http://localhost:8080
```

## 功能特性

- ✅ **100+ API方法** - 完整的Gateway API覆盖
- 🔍 **实时搜索** - 快速找到需要的API方法
- 📝 **参数模板** - 常见方法自动填充参数模板
- 📊 **格式化响应** - JSON语法高亮
- 📜 **调用历史** - 记录最近50次API调用
- ⚡ **快速操作** - 一键测试常用方法

## 连接配置

| 字段 | 说明 | 默认值 |
|------|------|--------|
| Gateway URL | WebSocket地址 | ws://localhost:18789 |
| Auth Token | 认证令牌 | (可选) |
| Device ID | 设备标识 | 自动生成 |

## API分类

| 分类 | 方法数 | 说明 |
|------|--------|------|
| System | 5 | 系统状态、身份 |
| Sessions | 17 | 会话CRUD |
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
| Approvals | 10 | 审批流 |
| Secrets | 2 | 密钥管理 |
| Wizard | 4 | 向导 |
| Update | 1 | 更新 |
| Logs | 3 | 日志 |
| Usage | 2 | 统计 |

## 快速测试

### 健康检查
1. 点击左侧 **System** 分类
2. 点击 **health** 方法
3. 点击 **Execute**
4. 查看响应面板

### 创建会话
1. 点击左侧 **Sessions** 分类
2. 点击 **sessions.create** 方法
3. 参数模板已自动填充:
   ```json
   {
     "agentId": "default",
     "label": "Test Session"
   }
   ```
4. 点击 **Execute**

### 发送消息
1. 创建会话获取 `key`
2. 点击 **sessions.send** 方法
3. 填写参数:
   ```json
   {
     "key": "获取的sessionKey",
     "message": "Hello!",
     "thinking": "high"
   }
   ```
4. 点击 **Execute**

## 响应格式

```json
{
  "success": true,
  "data": { ... },
  "duration": 123,
  "timestamp": "2024-01-01T12:00:00Z"
}
```

错误响应:
```json
{
  "success": false,
  "error": {
    "code": "SESSION_NOT_FOUND",
    "message": "Session not found",
    "details": { ... }
  },
  "duration": 45,
  "timestamp": "2024-01-01T12:00:00Z"
}
```

## 常见问题

### 连接失败
1. 确认Gateway已启动: `ss -ltnp | grep 18789`
2. 检查防火墙设置
3. 确认WebSocket URL正确 (ws:// vs wss://)

### 认证失败
1. 检查Token是否正确
2. 确认Token未过期
3. 验证Gateway认证配置

### 方法不存在
1. 检查协议版本 (需要v3)
2. 确认Gateway已加载该插件
3. 查看Gateway日志获取详情

## 技术栈

- React 18
- Bootstrap 5.3
- Bootstrap Icons
- 原生WebSocket API

## License

MIT
