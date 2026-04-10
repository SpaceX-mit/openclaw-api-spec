# OpenClaw 架构文档

> 版本: 1.0 | 更新日期: 2026-04-05

---

## 目录

1. [项目概述](#1-项目概述)
2. [核心架构](#2-核心架构)
3. [模块关系图](#3-模块关系图)
4. [关键模块详解](#4-关键模块详解)
5. [业务流程](#5-业务流程)
6. [接口文档](#6-接口文档)
7. [插件系统](#7-插件系统)
8. [关键原理](#8-关键原理)

---

## 1. 项目概述

### 1.1 项目定位

**OpenClaw** 是一个**本地优先的个人AI助手**，运行在用户自己的设备上。它支持多渠道消息收发（WhatsApp、Telegram、Slack、Discord等），提供语音交互、实时对话、Canvas画布等能力。

### 1.2 核心特性

- **多渠道消息**: 支持 25+ 消息平台
- **本地网关**: 单控制平面管理会话、渠道、工具和事件
- **多智能体路由**: 将入站渠道/账户/对等端路由到隔离的智能体
- **语音唤醒 + 对话模式**: macOS/iOS 唤醒词和 Android 连续语音
- **实时画布**: AI驱动的可视化工作区
- **工具系统**: 浏览器、画布、节点、Cron、会话等工具
- **插件系统**: 可扩展的能力注册模型

### 1.3 技术栈

| 层级 | 技术 |
|------|------|
| 运行时 | Node.js 22+/24+ (TypeScript) |
| 构建工具 | pnpm, tsx, tsdown |
| 测试框架 | Vitest |
| 核心语言 | TypeScript (ESM) |
| 桌面端 | Swift/SwiftUI (macOS/iOS) |
| 移动端 | Swift (iOS), Kotlin (Android) |

---

## 2. 核心架构

### 2.1 整体架构

```
┌─────────────────────────────────────────────────────────────────┐
│                         OpenClaw 系统架构                          │
├─────────────────────────────────────────────────────────────────┤
│                                                                 │
│  ┌─────────────┐  ┌─────────────┐  ┌─────────────┐            │
│  │   CLI/Web   │  │  macOS App  │  │ Mobile Node │            │
│  │   Client    │  │   (Swift)   │  │  (iOS/And) │            │
│  └──────┬──────┘  └──────┬──────┘  └──────┬──────┘            │
│         │                │                │                     │
│         └────────────────┼────────────────┘                     │
│                          │                                      │
│                   ┌──────▼──────┐                              │
│                   │  Gateway    │ ◄── WebSocket 控制平面        │
│                   │  (Node.js)  │                              │
│                   └──────┬──────┘                              │
│                          │                                      │
│         ┌────────────────┼────────────────┐                    │
│         │                │                │                     │
│  ┌──────▼──────┐  ┌──────▼──────┐  ┌──────▼──────┐          │
│  │   Agent     │  │  Channels   │  │   Plugin    │          │
│  │   Runtime   │  │  Registry   │  │   Registry   │          │
│  └──────┬──────┘  └──────┬──────┘  └──────┬──────┘          │
│         │                │                │                     │
│         └────────────────┼────────────────┘                     │
│                          │                                      │
│         ┌────────────────┼────────────────┐                    │
│         │                │                │                     │
│  ┌──────▼──────┐  ┌──────▼──────┐  ┌──────▼──────┐          │
│  │  Pi Agent   │  │   Auto      │  │  Provider    │          │
│  │  (推理引擎) │  │   Reply     │  │  Plugins     │          │
│  └─────────────┘  └─────────────┘  └─────────────┘          │
│                                                                 │
└─────────────────────────────────────────────────────────────────┘
```

### 2.2 核心组件

| 组件 | 路径 | 职责 |
|------|------|------|
| **Gateway** | `src/gateway/` | WebSocket控制平面，处理所有RPC调用 |
| **CLI** | `src/cli/` | 命令行接口 |
| **Agent Runtime** | `src/plugin-sdk/` | AI推理运行时和工具管理 |
| **Channels** | `src/channels/` | 消息渠道实现 |
| **Plugins** | `src/plugins/` | 插件发现、加载、注册 |
| **Auto-Reply** | `src/auto-reply/` | 自动回复引擎 |
| **Sessions** | `src/sessions/` | 会话管理 |
| **Config** | `src/config/` | 配置管理 |

---

## 3. 模块关系图

### 3.1 入口流程

```
                    ┌─────────────────┐
                    │   CLI Entry     │
                    │   (src/index)   │
                    └────────┬────────┘
                             │
                             ▼
┌──────────────────────────────────────────────────────────────┐
│                    Gateway Server                              │
│                 (src/gateway/server.impl.ts)                   │
│                                                               │
│  ┌─────────────┐  ┌─────────────┐  ┌─────────────┐         │
│  │  Boot       │  │  Auth       │  │  Channels   │         │
│  │  (启动)     │  │  (认证)     │  │  (渠道)     │         │
│  └─────────────┘  └─────────────┘  └─────────────┘         │
│                                                               │
│  ┌─────────────┐  ┌─────────────┐  ┌─────────────┐         │
│  │  Sessions  │  │  Cron       │  │  Plugins    │         │
│  │  (会话)    │  │  (定时)     │  │  (插件)    │         │
│  └─────────────┘  └─────────────┘  └─────────────┘         │
└──────────────────────────────────────────────────────────────┘
                             │
                             ▼
┌──────────────────────────────────────────────────────────────┐
│                    Pi Agent Runtime                            │
│                 (src/plugin-sdk/pi-*)                         │
│                                                               │
│  ┌─────────────┐  ┌─────────────┐  ┌─────────────┐         │
│  │  Runner     │  │  Subscribe  │  │   Tools     │         │
│  │  (运行器)   │  │  (订阅)     │  │  (工具)     │         │
│  └─────────────┘  └─────────────┘  └─────────────┘         │
└──────────────────────────────────────────────────────────────┘
```

### 3.2 消息流程

```
┌─────────┐    ┌──────────┐    ┌─────────┐    ┌──────────┐    ┌─────────┐
│ Channel │───►│ Routing  │───►│ Session │───►│ Agent    │───►│ Reply   │
│ Plugin  │    │ (路由)   │    │ (会话)  │    │ Runtime  │    │ (回复)   │
└─────────┘    └──────────┘    └─────────┘    └──────────┘    └─────────┘
     │              │              │              │              │
     ▼              ▼              ▼              ▼              ▼
┌─────────────────────────────────────────────────────────────────┐
│                      Auto-Reply Pipeline                          │
│                                                               │
│  inbound-debounce ──► command-control ──► dispatch ──► reply    │
│                                                               │
│  ┌──────────────┐  ┌──────────────┐  ┌──────────────┐         │
│  │ heartbeat    │  │ thinking     │  │ envelope     │         │
│  │ (心跳)       │  │ (思考)       │  │ (消息封装)   │         │
│  └──────────────┘  └──────────────┘  └──────────────┘         │
└─────────────────────────────────────────────────────────────┘
```

---

## 4. 关键模块详解

### 4.1 Gateway 模块 (`src/gateway/`)

Gateway 是整个系统的核心控制平面，提供 WebSocket 控制接口。

#### 4.1.1 核心文件

| 文件 | 职责 |
|------|------|
| `server.impl.ts` | Gateway服务器主实现 |
| `server-chat.ts` | 聊天会话处理 |
| `server-methods.ts` | RPC方法注册 |
| `server-methods/*.ts` | 各类RPC方法实现 |
| `server-http.ts` | HTTP端点处理 |
| `server-ws-runtime.ts` | WebSocket运行时 |
| `auth.ts` | 认证逻辑 |
| `client.ts` | 客户端连接管理 |

#### 4.1.2 Gateway 启动流程

```typescript
// src/gateway/server.impl.ts (简化流程)
async function createGatewayServer() {
  // 1. 加载配置
  const config = await loadConfig();
  
  // 2. 初始化插件注册表
  const registry = createEmptyPluginRegistry();
  
  // 3. 启动插件
  await loadGatewayStartupPlugins(registry);
  
  // 4. 创建通道管理器
  const channelManager = createChannelManager();
  
  // 5. 启动通道
  await channelManager.start();
  
  // 6. 初始化会话管理
  await initSubagentRegistry();
  
  // 7. 启动Cron服务
  buildGatewayCronService();
  
  // 8. 绑定WebSocket处理器
  attachGatewayWsHandlers();
  
  // 9. 启动HTTP服务器
  startGatewayHttpServer();
}
```

### 4.2 Plugin SDK (`src/plugin-sdk/`)

插件SDK是OpenClaw的扩展性核心。

#### 4.2.1 能力模型

| 能力类型 | 注册方法 | 示例插件 |
|----------|----------|----------|
| 文本推理 | `registerProvider()` | openai, anthropic |
| CLI推理后端 | `registerCliBackend()` | openai, anthropic |
| 语音合成 | `registerSpeechProvider()` | elevenlabs, microsoft |
| 实时转录 | `registerRealtimeTranscriptionProvider()` | openai |
| 实时语音 | `registerRealtimeVoiceProvider()` | openai |
| 媒体理解 | `registerMediaUnderstandingProvider()` | openai, google |
| 图片生成 | `registerImageGenerationProvider()` | openai, google, fal |
| 视频生成 | `registerVideoGenerationProvider()` | qwen |
| Web获取 | `registerWebFetchProvider()` | firecrawl |
| Web搜索 | `registerWebSearchProvider()` | google |
| 消息渠道 | `registerChannel()` | msteams, matrix |

#### 4.2.2 插件注册示例

```typescript
// 插件注册入口
const plugin: OpenClawPluginDefinition = {
  id: "my-plugin",
  name: "My Plugin",
  register(api) {
    // 注册provider
    api.registerProvider({
      id: "my-provider",
      label: "My Provider",
      auth: [],
      catalog: { /* 模型目录 */ },
      resolveDynamicModel: (ctx) => ({ /* 动态模型解析 */ }),
    });
    
    // 注册hook
    api.addHook("before_agent_start", async (ctx) => {
      // 前置处理
    });
    
    // 注册工具
    api.addTool({
      name: "my_tool",
      description: "My custom tool",
      schema: { /* JSON Schema */ },
      handler: async (params) => { /* 处理逻辑 */ },
    });
  },
};

export default plugin;
```

### 4.3 Channels 模块 (`src/channels/`)

消息渠道实现层。

#### 4.3.1 渠道架构

```
src/channels/
├── plugins/           # 渠道插件系统
│   ├── types.core.ts   # 核心类型定义
│   ├── types.plugin.ts # 插件类型定义
│   ├── registry.ts     # 渠道注册表
│   └── lifecycle-*.ts # 生命周期管理
├── telegram/          # Telegram实现
├── discord/          # Discord实现
├── slack/            # Slack实现
├── whatsapp/         # WhatsApp实现
├── matrix/           # Matrix实现
└── ...               # 其他渠道
```

#### 4.3.2 渠道生命周期

```typescript
// 渠道状态机
type ChannelLifecycle = 
  | { state: "stopped" }
  | { state: "starting" }
  | { state: "running"; connected: boolean }
  | { state: "reconnecting"; attempt: number }
  | { state: "error"; error: Error }
  | { state: "stopping" };

// 核心生命周期事件
interface ChannelLifecycleEvents {
  onStart: () => Promise<void>;
  onStop: () => Promise<void>;
  onReconnect: (attempt: number) => Promise<void>;
  onError: (error: Error) => void;
}
```

### 4.4 Auto-Reply 模块 (`src/auto-reply/`)

自动回复引擎，处理消息路由和回复。

#### 4.4.1 处理流水线

```
inbound (入站消息)
    │
    ▼
┌─────────────────────┐
│  inbound-debounce   │  防抖处理
└──────────┬──────────┘
           │
           ▼
┌─────────────────────┐
│  command-control    │  命令检测和控制
└──────────┬──────────┘
           │
           ▼
┌─────────────────────┐
│      dispatch       │  消息分发
└──────────┬──────────┘
           │
           ▼
┌─────────────────────┐
│      reply         │  回复处理
└──────────┬──────────┘
           │
           ▼
   outbound (出站消息)
```

#### 4.4.2 关键组件

| 组件 | 文件 | 职责 |
|------|------|------|
| envelope | `envelope.ts` | 消息封装和路由上下文 |
| dispatch | `dispatch.ts` | 消息分发到正确处理器 |
| command-control | `command-control.ts` | 命令检测和权限控制 |
| heartbeat | `heartbeat.ts` | 心跳保活处理 |
| thinking | `thinking.ts` | 思考模式管理 |

### 4.5 Config 模块 (`src/config/`)

配置管理模块。

#### 4.5.1 配置结构

```typescript
interface OpenClawConfig {
  gateway: {
    port: number;
    mode: "local" | "remote";
    auth: GatewayAuthConfig;
  };
  
  agents: {
    defaults: AgentDefaults;
    entries: Record<string, AgentConfig>;
  };
  
  channels: {
    telegram?: TelegramConfig;
    discord?: DiscordConfig;
    slack?: SlackConfig;
    // ...其他渠道配置
  };
  
  models: {
    providers: Record<string, ProviderConfig>;
    defaults: ModelDefaults;
  };
  
  plugins: {
    enabled: string[];
    allow: string[];
    deny: string[];
    entries: Record<string, PluginEntry>;
    slots: PluginSlots;
  };
  
  skills?: SkillsConfig;
  hooks?: HooksConfig;
}
```

---

## 5. 业务流程

### 5.1 消息接收与回复流程

```
┌──────────────────────────────────────────────────────────────────────┐
│                     消息处理完整流程                                   │
└──────────────────────────────────────────────────────────────────────┘

1. Channel Receive (渠道接收)
   ┌──────────┐     ┌──────────┐     ┌──────────┐
   │ Webhook  │────►│ Parse    │────►│ Validate │
   │ 回调      │     │ 解析     │     │ 验证      │
   └──────────┘     └──────────┘     └──────────┘
                                              │
                                              ▼
2. Allowlist Check (白名单检查)
   ┌──────────┐     ┌──────────┐     ┌──────────┐
   │ DMPolicy │────►│ Allowlist│────►│ Pairing  │
   │ 策略     │     │ 白名单    │     │ 配对     │
   └──────────┘     └──────────┘     └──────────┘
                                              │
                                              ▼
3. Session Resolve (会话解析)
   ┌──────────┐     ┌──────────┐     ┌──────────┐
   │ Route    │────►│ Session  │────►│ Context  │
   │ 路由     │     │ 会话     │     │ 上下文   │
   └──────────┘     └──────────┘     └──────────┘
                                              │
                                              ▼
4. Agent Execute (智能体执行)
   ┌──────────┐     ┌──────────┐     ┌──────────┐
   │ Pi Agent │────►│ Tool     │────►│ Stream   │
   │ 推理     │     │ 调用     │     │ 流式处理 │
   └──────────┘     └──────────┘     └──────────┘
                                              │
                                              ▼
5. Reply Pipeline (回复管道)
   ┌──────────┐     ┌──────────┐     ┌──────────┐
   │ Payload  │────►│ Channel  │────►│ Delivery │
   │ 构建     │     │ 适配     │     │ 投递     │
   └──────────┘     └──────────┘     └──────────┘
```

### 5.2 插件加载流程

```
1. Discovery (发现)
   ┌──────────────────────────────────────┐
   │  扫描配置的插件路径                    │
   │  - workspace plugins                  │
   │  - global extension roots             │
   │  - bundled extensions                 │
   └──────────────────────────────────────┘

2. Manifest Read (清单读取)
   ┌──────────────────────────────────────┐
   │  读取 openclaw.plugin.json           │
   │  - 插件ID、名称、版本                 │
   │  - 声明的渠道/技能/配置schema          │
   └──────────────────────────────────────┘

3. Validation (验证)
   ┌──────────────────────────────────────┐
   │  安全检查                             │
   │  - 路径安全                           │
   │  - 世界可写检查                        │
   │  - 路径所有权验证                       │
   └──────────────────────────────────────┘

4. Enablement (启用决策)
   ┌──────────────────────────────────────┐
   │  根据配置决定                          │
   │  - plugins.enabled                     │
   │  - plugins.allow/deny                  │
   │  - slots (独占槽位)                    │
   └──────────────────────────────────────┘

5. Runtime Load (运行时加载)
   ┌──────────────────────────────────────┐
   │  动态导入并执行                        │
   │  - jiti 加载模块                      │
   │  - 调用 register(api)                 │
   │  - 收集注册到中央注册表                 │
   └──────────────────────────────────────┘

6. Surface Exposure (表面暴露)
   ┌──────────────────────────────────────┐
   │  向其他模块暴露能力                     │
   │  - 工具注册                           │
   │  - 渠道注册                           │
   │  - Provider注册                       │
   │  - Hook注册                           │
   └──────────────────────────────────────┘
```

### 5.3 认证握手流程 (WebSocket)

```
Client                              Gateway
  │                                    │
  │◄──── connect.challenge ────────────│  (服务器发送挑战)
  │                                    │
  │──── connect (with nonce) ─────────►│  (客户端带签名nonce连接)
  │                                    │
  │◄──── hello-ok (with device token) ──│  (成功握手，返回设备令牌)
  │                                    │
  │──── [RPC Methods] ─────────────────►│  (开始RPC调用)
  │                                    │
  │◄──── [Events] ─────────────────────│  (接收事件推送)
```

---

## 6. 接口文档

### 6.1 Gateway WebSocket Protocol

#### 6.1.1 连接参数

```typescript
interface ConnectParams {
  minProtocol: number;        // 最小协议版本
  maxProtocol: number;       // 最大协议版本
  client: {
    id: string;             // 客户端ID
    version: string;       // 客户端版本
    platform: string;      // 平台 (macos/ios/android/linux/windows)
    mode: "operator" | "node";
  };
  role: "operator" | "node";
  scopes: string[];         // 权限范围
  auth: {
    token?: string;         // 认证令牌
    password?: string;     // 密码
  };
  device?: {
    id: string;
    publicKey: string;
    signature: string;
    signedAt: number;
    nonce: string;
  };
}
```

#### 6.1.2 核心 RPC 方法

**会话管理**

| 方法 | 参数 | 返回 | 权限 |
|------|------|------|------|
| `sessions.list` | - | `Session[]` | read |
| `sessions.create` | `{agentId, title?}` | `Session` | write |
| `sessions.send` | `{sessionKey, message}` | `SendResult` | write |
| `sessions.subscribe` | `{sessionKey}` | `void` | read |
| `sessions.unsubscribe` | `{sessionKey}` | `void` | read |
| `sessions.abort` | `{sessionKey}` | `void` | write |
| `sessions.reset` | `{sessionKey}` | `void` | write |
| `sessions.patch` | `{sessionKey, patch}` | `Session` | write |
| `sessions.get` | `{sessionKey}` | `Session` | read |

**聊天操作**

| 方法 | 参数 | 返回 | 权限 |
|------|------|------|------|
| `chat.send` | `{sessionKey, message, options?}` | `RunResult` | write |
| `chat.abort` | `{runId}` | `void` | write |
| `chat.history` | `{sessionKey, limit?}` | `Message[]` | read |
| `chat.inject` | `{sessionKey, message}` | `void` | write |

**渠道管理**

| 方法 | 参数 | 返回 | 权限 |
|------|------|------|------|
| `channels.status` | - | `ChannelStatus[]` | read |
| `channels.logout` | `{channelId}` | `void` | admin |

**工具和技能**

| 方法 | 参数 | 返回 | 权限 |
|------|------|------|------|
| `tools.catalog` | `{agentId?}` | `ToolCatalog` | read |
| `tools.effective` | `{sessionKey}` | `Tool[]` | read |
| `skills.status` | `{agentId?}` | `SkillStatus[]` | read |
| `skills.install` | `{slug, version?, source?}` | `InstallResult` | admin |

**配置管理**

| 方法 | 参数 | 返回 | 权限 |
|------|------|------|------|
| `config.get` | - | `ConfigSnapshot` | read |
| `config.set` | `{config}` | `void` | admin |
| `config.patch` | `{patch}` | `void` | admin |
| `config.schema` | - | `ConfigSchema` | read |

**自动化**

| 方法 | 参数 | 返回 | 权限 |
|------|------|------|------|
| `cron.list` | - | `CronJob[]` | read |
| `cron.add` | `{spec, handler}` | `CronJob` | admin |
| `cron.remove` | `{id}` | `void` | admin |
| `cron.run` | `{id}` | `void` | write |
| `wake` | `{text, immediate?}` | `void` | write |

### 6.2 事件系统

#### 6.2.1 核心事件

| 事件 | 载荷 | 说明 |
|------|------|------|
| `tick` | `{ts: number}` | 定期心跳 |
| `health` | `HealthSnapshot` | 健康状态更新 |
| `presence` | `PresenceSnapshot` | 在线状态更新 |
| `sessions.changed` | `{type, sessionKey}` | 会话变更 |
| `session.message` | `MessageEvent` | 会话消息事件 |
| `session.tool` | `ToolEvent` | 工具执行事件 |
| `chat.inject` | `InjectEvent` | 消息注入 |
| `cron.run` | `CronRunEvent` | Cron执行 |
| `heartbeat` | `HeartbeatEvent` | 心跳 |
| `shutdown` | `{reason}` | 关闭通知 |
| `node.pair.requested` | `NodePairEvent` | 节点配对请求 |
| `node.pair.resolved` | `NodePairEvent` | 节点配对结果 |
| `exec.approval.requested` | `ApprovalEvent` | 执行审批请求 |
| `exec.approval.resolved` | `ApprovalEvent` | 执行审批结果 |

### 6.3 Plugin SDK API

#### 6.3.1 OpenClawPluginApi

```typescript
interface OpenClawPluginApi {
  // 注册能力
  registerProvider(config: ProviderConfig): void;
  registerSpeechProvider(config: SpeechConfig): void;
  registerMediaUnderstandingProvider(config: MediaConfig): void;
  registerImageGenerationProvider(config: ImageConfig): void;
  registerVideoGenerationProvider(config: VideoConfig): void;
  registerWebFetchProvider(config: WebFetchConfig): void;
  registerWebSearchProvider(config: WebSearchConfig): void;
  registerChannel(config: ChannelConfig): void;
  
  // 注册钩子
  addHook(hook: HookName, handler: HookHandler): void;
  
  // 注册工具
  addTool(tool: ToolDefinition): void;
  addCommand(command: CommandDefinition): void;
  
  // 注册服务
  addService(service: ServiceDefinition): void;
  
  // 注册HTTP路由
  addRoute(method: string, path: string, handler: RequestHandler): void;
  
  // 配置访问
  readonly config: OpenClawConfig;
  
  // 运行时访问
  readonly runtime: RuntimeContext;
}
```

---

## 7. 插件系统

### 7.1 插件类型

| 类型 | 描述 | 示例 |
|------|------|------|
| **Provider** | 模型提供商 | openai, anthropic, google |
| **Channel** | 消息渠道 | telegram, discord, slack |
| **Speech** | 语音合成 | elevenlabs, microsoft |
| **Memory** | 记忆存储 | memory-core, memory-lancedb |
| **Hook-only** | 仅钩子 | 自定义钩子插件 |

### 7.2 插件加载器

```typescript
// 插件加载流程
class PluginLoader {
  // 1. 发现插件
  async discover(roots: string[]): Promise<PluginCandidate[]>;
  
  // 2. 验证清单
  async validate(manifest: PluginManifest): Promise<ValidationResult>;
  
  // 3. 安全扫描
  async securityScan(path: string): Promise<SecurityResult>;
  
  // 4. 加载插件
  async load(plugin: PluginCandidate): Promise<LoadedPlugin>;
  
  // 5. 注册能力
  async register(plugin: LoadedPlugin, registry: PluginRegistry): Promise<void>;
}
```

### 7.3 Provider 运行时钩子

OpenClaw为Provider插件提供40+个运行时钩子，按执行顺序：

| # | 钩子 | 用途 |
|---|------|------|
| 1 | `catalog` | 发布provider配置到models.json |
| 2 | `applyConfigDefaults` | 应用provider拥有的全局配置默认值 |
| 3 | `normalizeModelId` | 在lookup前规范化legacy/preview model-id |
| 4 | `normalizeTransport` | 规范化provider-family api/baseUrl |
| 5 | `normalizeConfig` | 在runtime/provider解析前规范化配置 |
| ... | ... | ... |
| 40 | `onModelSelected` | 运行provider拥有的model选择后副作用 |

---

## 8. 关键原理

### 8.1 消息信封机制

消息信封(`Envelope`)是OpenClaw的核心抽象，封装了消息的所有上下文：

```typescript
interface Envelope {
  // 路由信息
  sessionKey: SessionKey;      // 会话键
  channelId: string;          // 渠道ID
  accountId: string;          // 账户ID
  
  // 消息内容
  sender: SenderIdentity;     // 发送者
  content: MessageContent;    // 消息内容
  
  // 元数据
  thread?: ThreadBinding;     // 线程绑定
  replyTo?: string;           // 回复目标
  
  // 上下文
  context: MessageContext;    // 完整上下文
}
```

### 8.2 会话隔离

每个渠道/账户对对应独立的会话：

```
sessionKey = `${channelId}:${accountId}:${threadId || 'main'}`

示例:
- telegram:123456789:main      (Telegram主会话)
- discord:987654321:channel-1  (Discord特定频道)
- slack:ABC123:main             (Slack主会话)
```

### 8.3 工具策略管道

工具执行经过多层策略检查：

```
Tool Call Request
       │
       ▼
┌──────────────────┐
│ Policy Match     │  匹配工具策略
└────────┬─────────┘
         │
         ▼
┌──────────────────┐
│ Sandbox Check    │  沙箱路径检查
└────────┬─────────┘
         │
         ▼
┌──────────────────┐
│ Workspace Guard   │  工作区边界守卫
└────────┬─────────┘
         │
         ▼
┌──────────────────┐
│ Tool Mutation    │  工具变异处理
└────────┬─────────┘
         │
         ▼
┌──────────────────┐
│ Loop Detection   │  循环检测
└────────┬─────────┘
         │
         ▼
   Execute Tool
```

### 8.4 媒体管道

```
Inbound Media:
  Raw File → Size Check → Virus Scan → Transform → Store → Reference

Outbound Media:
  Source → Encoding → Size Check → Upload → CDN URL → Message
```

### 8.5 认证模型

```
┌─────────────────────────────────────────────────────────────┐
│                      认证层级                               │
├─────────────────────────────────────────────────────────────┤
│                                                              │
│  Layer 1: Gateway Auth                                      │
│  ┌─────────────────────────────────────────────────────┐   │
│  │  - connect.auth.token (WS)                          │   │
│  │  - connect.auth.password                            │   │
│  │  - deviceToken (已配对设备)                         │   │
│  └─────────────────────────────────────────────────────┘   │
│                                                              │
│  Layer 2: Scope Authorization                               │
│  ┌─────────────────────────────────────────────────────┐   │
│  │  operator.read / operator.write / operator.admin   │   │
│  │  operator.approvals / operator.pairing             │   │
│  │  operator.talk.secrets                             │   │
│  └─────────────────────────────────────────────────────┘   │
│                                                              │
│  Layer 3: Command-Level Auth                                │
│  ┌─────────────────────────────────────────────────────┐   │
│  │  - /config set → operator.admin                    │   │
│  │  - /exec → operator.approvals                      │   │
│  │  - /pair → operator.pairing                        │   │
│  └─────────────────────────────────────────────────────┘   │
│                                                              │
└─────────────────────────────────────────────────────────────┘
```

---

## 附录 A: 目录结构

```
openclaw/
├── src/                    # 源代码
│   ├── cli/               # CLI命令
│   ├── gateway/           # Gateway服务器
│   ├── channels/          # 消息渠道
│   ├── plugins/           # 插件系统
│   ├── plugin-sdk/        # Plugin SDK
│   ├── auto-reply/        # 自动回复引擎
│   ├── agents/            # Agent运行时
│   ├── config/            # 配置管理
│   ├── sessions/          # 会话管理
│   ├── infra/             # 基础设施
│   └── ...                # 其他模块
├── extensions/            # 捆绑插件
│   ├── openai/           # OpenAI插件
│   ├── anthropic/        # Anthropic插件
│   ├── google/           # Google插件
│   ├── telegram/         # Telegram插件
│   └── ...               # 其他插件
├── apps/                  # 原生应用
│   ├── macos/           # macOS应用
│   ├── ios/             # iOS应用
│   └── android/         # Android应用
├── docs/                  # 文档
├── test/                  # 测试
└── scripts/               # 脚本
```

---

## 附录 B: 核心常量

```typescript
// 协议版本
const PROTOCOL_VERSION = 3;

// 默认端口
const DEFAULT_GATEWAY_PORT = 18789;

// WebSocket心跳间隔
const DEFAULT_TICK_INTERVAL_MS = 15000;

// 会话消息历史限制
const DEFAULT_HISTORY_LIMIT = 50;

// 工具调用超时
const DEFAULT_TOOL_TIMEOUT_MS = 120000;

// Cron最大并发
const MAX_CRON_CONCURRENCY = 5;
```

---

## 附录 C: 相关文档

- [Plugin SDK 文档](docs/plugins/sdk-overview.md)
- [Channel Plugins 文档](docs/plugins/sdk-channel-plugins.md)
- [Provider Plugins 文档](docs/plugins/sdk-provider-plugins.md)
- [Gateway Protocol](docs/gateway/protocol.md)
- [Security 文档](SECURITY.md)

---

*本文档由代码分析自动生成，如有疑问请查阅源码或联系维护者。*
