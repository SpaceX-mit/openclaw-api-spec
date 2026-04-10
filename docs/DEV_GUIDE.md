# OpenClaw 开发者文档总结

> 本文档汇总所有架构、API、测试和开发资源

---

## 📚 文档概览

| 文档 | 描述 | 适用对象 |
|------|------|----------|
| [ARCHITECTURE.md](ARCHITECTURE.md) | 系统架构详解 | 架构师、开发者 |
| [API.md](API.md) | 完整API参考 | API使用者 |
| [PRINCIPLES.md](PRINCIPLES.md) | 核心设计原理 | 高级开发者 |
| [API_TEST_GUIDE.md](API_TEST_GUIDE.md) | 测试系统使用指南 | QA、开发者 |

---

## 🏗️ 架构速查

### 核心模块

```
┌─────────────────────────────────────────────────────────────┐
│                        OpenClaw                              │
├─────────────────────────────────────────────────────────────┤
│                                                              │
│  ┌──────────────┐    ┌──────────────┐    ┌──────────────┐   │
│  │   Gateway   │◄──►│  Channels   │◄──►│   Plugins   │   │
│  │  (控制平面)  │    │  (消息渠道)  │    │   (扩展)    │   │
│  └──────────────┘    └──────────────┘    └──────────────┘   │
│         │                   │                   │             │
│         └───────────────────┼───────────────────┘             │
│                             │                             │
│                      ┌──────▼──────┐                      │
│                      │    Pi       │                      │
│                      │   Agent     │                      │
│                      │  (推理引擎)  │                      │
│                      └─────────────┘                       │
└─────────────────────────────────────────────────────────────┘
```

### 数据流

```
用户消息 → Channel → Routing → Session → Agent → Reply → Channel → 用户
```

---

## 🔌 API速查

### 核心端点

| 端点 | 说明 | 协议 |
|------|------|------|
| `ws://host:18789` | Gateway WebSocket | WS |
| `http://host:18789/health` | 健康检查 | HTTP |

### 常用方法

```typescript
// 会话操作
sessions.list()           // 列出会话
sessions.create()         // 创建会话  
sessions.send()           // 发送消息

// 配置管理
config.get()             // 获取配置
config.patch()            // 更新配置

// 渠道状态
channels.status()         // 渠道状态

// 工具与技能
tools.catalog()           // 工具列表
skills.status()           // 技能状态
```

---

## 🧪 测试系统

### 测试组件

```
test/gateway-api-test/
├── gateway-api-tester.ts    # 测试框架 + 客户端
├── gateway-api-tests.ts     # 100+ 测试用例
├── gateway-api-report.ts    # 报告生成
└── README.md              # 使用说明
```

### 快速测试

```bash
# 自动测试
./scripts/run-api-tests.sh

# UI测试
open ui/gateway-api-tester/index.html
```

---

## 📁 关键文件

### 源代码

| 文件 | 说明 |
|------|------|
| `src/gateway/server.impl.ts` | Gateway服务器主入口 |
| `src/gateway/server-chat.ts` | 聊天处理 |
| `src/gateway/server-methods.ts` | RPC方法注册 |
| `src/gateway/protocol/schema.ts` | 协议定义 |
| `src/plugin-sdk/plugin-entry.ts` | 插件SDK入口 |
| `src/channels/plugins/types.core.ts` | 渠道类型定义 |

### 配置文件

| 文件 | 说明 |
|------|------|
| `openclaw.plugin.json` | 插件清单 |
| `openclaw.json` | 用户配置 |
| `.env` | 环境变量 |

---

## 🔍 开发工作流

### 1. 本地开发

```bash
# 安装依赖
pnpm install

# 启动开发服务器
pnpm gateway:watch

# 运行测试
pnpm test

# 构建
pnpm build
```

### 2. 调试API

```bash
# 打开UI测试器
open ui/gateway-api-tester/index.html

# 或使用CLI
openclaw status
openclaw channels status
```

### 3. 插件开发

```bash
# 创建插件
mkdir extensions/my-plugin
cd extensions/my-plugin
npm init

# 编写插件
# 编辑 openclaw.plugin.json
# 编辑 src/index.ts
```

---

## 📖 学习路径

### 新手 (1-3天)

1. 阅读 [README.md](../README.md) 了解项目
2. 运行 `openclaw onboard` 完成初始配置
3. 使用 UI测试器 体验核心功能
4. 阅读 [ARCHITECTURE.md](ARCHITECTURE.md) 理解架构

### 进阶 (1周)

1. 阅读 [PRINCIPLES.md](PRINCIPLES.md) 理解核心原理
2. 查看 `src/gateway/` 源码
3. 运行现有测试用例
4. 修改小功能并测试

### 专家 (长期)

1. 深入阅读所有架构文档
2. 开发新插件或渠道
3. 参与核心代码贡献
4. 编写测试用例

---

## 🛠️ 开发工具

| 工具 | 用途 |
|------|------|
| `pnpm` | 包管理 |
| `tsx` | TypeScript运行 |
| `vitest` | 测试框架 |
| `openclaw` | CLI工具 |

### 常用命令

```bash
# 开发
pnpm dev                    # 开发模式
pnpm build                  # 构建
pnpm tsgo                   # 类型检查

# 测试
pnpm test                   # 运行测试
pnpm test:coverage          # 覆盖率

# 代码质量
pnpm check                  # 格式+类型检查
pnpm format:fix             # 自动格式化
```

---

## 📊 贡献指南

### 提交流程

```bash
# 1. 创建分支
git checkout -b feature/my-feature

# 2. 开发
git add .
git commit -m "feat: add my feature"

# 3. 测试
pnpm test

# 4. 提交PR
git push origin feature/my-feature
```

### 代码规范

- 使用 TypeScript strict 模式
- 遵循现有代码风格
- 添加测试用例
- 更新相关文档

---

## 🌐 资源链接

- [官方文档](https://docs.openclaw.ai)
- [GitHub仓库](https://github.com/openclaw/openclaw)
- [Discord社区](https://discord.gg/clawd)
- [问题反馈](https://github.com/openclaw/openclaw/issues)

---

*最后更新: 2026-04-05*
