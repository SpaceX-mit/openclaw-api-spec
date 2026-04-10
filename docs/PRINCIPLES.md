# OpenClaw 关键原理

> 版本: 1.0 | 更新日期: 2026-04-05

---

## 目录

1. [消息信封机制](#1-消息信封机制)
2. [会话隔离模型](#2-会话隔离模型)
3. [工具策略管道](#3-工具策略管道)
4. [Provider 运行时钩子](#4-provider-运行时钩子)
5. [认证与权限模型](#5-认证与权限模型)
6. [插件生命周期](#6-插件生命周期)
7. [流式响应处理](#7-流式响应处理)
8. [媒体处理管道](#8-媒体处理管道)

---

## 1. 消息信封机制

### 1.1 核心抽象

信封(`Envelope`)是OpenClaw中消息的统一抽象，它封装了消息的完整上下文：

```typescript
// 简化版信封结构
interface Envelope {
  // 唯一标识
  id: string;
  
  // 路由信息
  sessionKey: SessionKey;      // 会话键
  channelId: string;           // 渠道ID
  accountId: string;            // 账户ID
  threadId?: string;            // 线程ID
  
  // 发送者信息
  sender: SenderIdentity;
  
  // 消息内容
  content: MessageContent;
  
  // 回复上下文
  replyTo?: MessageIdentity;
  
  // 元数据
  metadata: {
    timestamp: number;
    rawFormat: string;
    processed: boolean;
  };
  
  // 运行时上下文
  context: RuntimeContext;
}
```

### 1.2 信封流转

```
Channel Webhook
      │
      ▼
  Parse Raw
      │
      ▼
 Create Envelope
      │
      ▼
 Allowlist Check ─────► Reject/DM Policy
      │
      ▼
 Route Session
      │
      ▼
  Agent Execute
      │
      ▼
  Reply Pipeline
      │
      ▼
 Channel Adapter
      │
      ▼
  Deliver Reply
```

### 1.3 信封与上下文

信封在处理过程中不断累积上下文：

```typescript
// 初始创建
const envelope = createEnvelope(rawMessage, channelId, accountId);

// 路由阶段
enrichEnvelope(envelope, {
  session: await resolveSession(envelope.sessionKey),
  sender: await resolveSenderIdentity(envelope),
  thread: await resolveThreadBinding(envelope),
});

// 工具执行阶段
enrichEnvelope(envelope, {
  tools: await resolveAvailableTools(envelope),
  permissions: await resolveSenderPermissions(envelope),
});

// 回复阶段
enrichEnvelope(envelope, {
  replyContext: resolveReplyContext(envelope),
});
```

---

## 2. 会话隔离模型

### 2.1 会话键结构

```
SessionKey = channelId + ":" + accountId + [":" + threadId]

组件说明:
- channelId: 渠道标识 (telegram, discord, slack, etc.)
- accountId: 账户标识 (用户ID/机器人ID)
- threadId: 线程/频道标识 (可选)
```

### 2.2 会话类型

| 类型 | SessionKey 示例 | 说明 |
|------|-----------------|------|
| Direct | `telegram:123456` | 用户直接对话 |
| Group | `telegram:123456:group-789` | 群组会话 |
| Channel | `discord:bot-abc:channel-xyz` | 频道会话 |
| Thread | `slack:bot-123:thread-456` | 线程会话 |

### 2.3 会话隔离保证

```typescript
// 每个会话有独立的:
// 1. 消息历史
// 2. Agent状态
// 3. 工具上下文
// 4. 记忆/上下文

class Session {
  constructor(key: SessionKey) {
    this.key = key;
    this.messageHistory = new MessageStore(key);
    this.agentContext = new AgentContext(key);
    this.toolContext = new ToolContext(key);
  }
}

// 会话间完全隔离
const session1 = new Session("telegram:123");
const session2 = new Session("discord:456");

// session1无法访问session2的数据
session1.getMessages(); // 只返回telegram:123的消息
session2.getMessages(); // 只返回discord:456的消息
```

### 2.4 跨渠道消息

当需要跨渠道发送消息时：

```typescript
// 使用明确的会话键路由
async function sendToSession(
  targetSessionKey: SessionKey,
  content: MessageContent
) {
  const [channelId, accountId, threadId] = 
    parseSessionKey(targetSessionKey);
  
  const channel = await getChannel(channelId);
  await channel.send({
    to: threadId || accountId,
    content,
  });
}

// 跨渠道消息示例
await sendToSession(
  "telegram:123456",           // 目标会话
  { text: "来自Discord的消息" } // 消息内容
);
```

---

## 3. 工具策略管道

### 3.1 多层策略检查

```
Tool Call Request
      │
      ▼
┌─────────────────────────────────────────┐
│          Policy Match Layer             │
│  ┌───────────────────────────────────┐  │
│  │  1. Check tool.allow/deny        │  │
│  │  2. Check command-level rules    │  │
│  │  3. Check sender permissions     │  │
│  └───────────────────────────────────┘  │
└─────────────────────────────────────────┘
      │
      ▼
┌─────────────────────────────────────────┐
│          Sandbox Check Layer            │
│  ┌───────────────────────────────────┐  │
│  │  1. Workspace boundary guard     │  │
│  │  2. Mounted paths validation     │  │
│  │  3. Symlink traversal check      │  │
│  └───────────────────────────────────┘  │
└─────────────────────────────────────────┘
      │
      ▼
┌─────────────────────────────────────────┐
│          Mutation Check Layer           │
│  ┌───────────────────────────────────┐  │
│  │  1. Parameter sanitization       │  │
│  │  2. Dangerous pattern detection   │  │
│  │  3. Schema validation            │  │
│  └───────────────────────────────────┘  │
└─────────────────────────────────────────┘
      │
      ▼
┌─────────────────────────────────────────┐
│          Loop Detection Layer           │
│  ┌───────────────────────────────────┐  │
│  │  1. Tool call frequency check     │  │
│  │  2. Similar operation detection   │  │
│  │  3. Rate limiting                │  │
│  └───────────────────────────────────┘  │
└─────────────────────────────────────────┘
      │
      ▼
   Execute Tool
```

### 3.2 策略匹配示例

```typescript
// 工具策略配置
const toolPolicy: ToolPolicy = {
  // 允许的工具
  allow: [
    "read",
    "edit", 
    "glob",
    "grep",
  ],
  
  // 禁止的工具
  deny: [
    "bash",
    "exec",
    "sudo",
  ],
  
  // 命令级别限制
  commands: {
    "/config": {
      requireAdmin: true,
      allowedPaths: ["agents.*", "channels.*"],
    },
    "/exec": {
      requireApproval: true,
      maxDuration: 30000,
    },
  },
  
  // Sender级别权限
  senderPermissions: {
    "trusted-user": ["*"],
    "untrusted-user": ["read", "search"],
  },
};
```

### 3.3 工作区边界守卫

```typescript
// 工作区边界检查
function validateWorkspaceAccess(
  toolPath: string,
  workspaceRoots: string[]
): ValidationResult {
  // 解析绝对路径
  const absolutePath = resolve(toolPath);
  
  // 检查是否在工作区根目录内
  for (const root of workspaceRoots) {
    const absoluteRoot = resolve(root);
    if (absolutePath.startsWith(absoluteRoot)) {
      return { valid: true, root };
    }
  }
  
  // 检查符号链接
  if (isSymlink(absolutePath)) {
    const realPath = realpath(absolutePath);
    if (!realPath.startsWith(workspaceRoots)) {
      return { 
        valid: false, 
        reason: "Symlink escapes workspace" 
      };
    }
  }
  
  return { 
    valid: false, 
    reason: "Path outside workspace" 
  };
}
```

---

## 4. Provider 运行时钩子

### 4.1 钩子执行顺序

Provider插件通过钩子注入自定义逻辑，执行顺序如下：

```
Config Load
    │
    ▼
1. catalog ──────────────────► 发布provider配置
    │
    ▼
2. applyConfigDefaults ─────► 应用默认值
    │
    ▼
3. normalizeModelId ─────────► 规范化模型ID
    │
    ▼
4. normalizeTransport ──────► 规范化传输配置
    │
    ▼
5. normalizeConfig ─────────► 规范化配置
    │
    ▼
[Built-in Model Lookup]
    │
    ▼
6. resolveDynamicModel ─────► 解析动态模型
    │
    ▼
7. normalizeResolvedModel ─► 规范化已解析模型
    │
    ▼
8. capabilities ─────────────► 返回能力元数据
    │
    ▼
9. normalizeToolSchemas ────► 规范化工具schema
    │
    ▼
10. resolveReasoningOutputMode ► 推理输出模式
    │
    ▼
11. prepareExtraParams ─────► 准备额外参数
    │
    ▼
12. createStreamFn ──────────► 创建流函数
    │
    ▼
13. wrapStreamFn ───────────► 包装流函数
    │
    ▼
[Inference Execution]
    │
    ▼
14. onModelSelected ─────────► 模型选择后回调
```

### 4.2 钩子实现示例

```typescript
// 完整的Provider注册示例
api.registerProvider({
  id: "example-provider",
  label: "Example Provider",
  auth: [],
  
  // 钩子1: catalog - 发布配置
  catalog: {
    order: "simple",
    run: async (ctx) => {
      const apiKey = ctx.resolveProviderApiKey("example-provider");
      if (!apiKey) return null;
      
      return {
        provider: {
          baseUrl: "https://api.example.com/v1",
          apiKey,
          models: [
            { id: "example-model", name: "Example Model" },
          ],
        },
      };
    },
  },
  
  // 钩子2: applyConfigDefaults
  applyConfigDefaults: (cfg) => ({
    ...cfg,
    temperature: cfg.temperature ?? 0.7,
    maxTokens: cfg.maxTokens ?? 4096,
  }),
  
  // 钩子3: normalizeModelId
  normalizeModelId: (modelId) => {
    // 转换别名
    const aliases = {
      "gpt4": "gpt-4",
      "claude": "claude-3-opus",
    };
    return aliases[modelId] || modelId;
  },
  
  // 钩子4: resolveDynamicModel
  resolveDynamicModel: (ctx) => ({
    id: ctx.modelId,
    name: ctx.modelId,
    provider: "example-provider",
    contextWindow: 128000,
    maxTokens: 8192,
  }),
  
  // 钩子5: prepareRuntimeAuth
  prepareRuntimeAuth: async (ctx) => {
    const apiKey = await exchangeToken(ctx.apiKey);
    return {
      apiKey: apiKey.token,
      expiresAt: apiKey.expiresAt,
    };
  },
  
  // 钩子6: onModelSelected
  onModelSelected: (ctx) => {
    console.log("Model selected:", ctx.modelId);
    // 记录遥测、更新状态等
  },
});
```

### 4.3 钩子返回值约定

```typescript
// 大多数钩子返回修改后的值
type HookResult<T> = T | null | undefined;

// null/undefined 表示跳过/不修改
// 返回值表示修改后的值

// 示例: normalizeModelId
normalizeModelId: (modelId) => {
  if (isLegacyFormat(modelId)) {
    return convertToNewFormat(modelId); // 返回转换后的值
  }
  return modelId; // 返回原值表示不修改
}

// catalog 返回 null 表示provider未配置
catalog: async (ctx) => {
  if (!ctx.resolveProviderApiKey("provider")) {
    return null; // 未配置
  }
  return { provider: { /* ... */ } };
}
```

---

## 5. 认证与权限模型

### 5.1 多层认证

```
┌─────────────────────────────────────────────────────────────┐
│                    Authentication Stack                        │
├─────────────────────────────────────────────────────────────┤
│                                                              │
│  Layer 1: Transport Auth                                    │
│  ┌─────────────────────────────────────────────────────┐  │
│  │  TLS Certificate Verification                         │  │
│  │  - wss:// (WebSocket Secure)                         │  │
│  │  - https:// (HTTP Secure)                            │  │
│  └─────────────────────────────────────────────────────┘  │
│                                                              │
│  Layer 2: Gateway Auth                                      │
│  ┌─────────────────────────────────────────────────────┐  │
│  │  Token/Password Based Auth                           │  │
│  │  - connect.auth.token                                │  │
│  │  - connect.auth.password                             │  │
│  │  - deviceToken (paired device)                       │  │
│  └─────────────────────────────────────────────────────┘  │
│                                                              │
│  Layer 3: Scope Authorization                               │
│  ┌─────────────────────────────────────────────────────┐  │
│  │  Role + Scopes                                       │  │
│  │  - operator (CLI/UI)                                 │  │
│  │  - node (device node)                               │  │
│  │  - Scopes: read/write/admin/approvals/pairing       │  │
│  └─────────────────────────────────────────────────────┘  │
│                                                              │
│  Layer 4: Command-Level Auth                                 │
│  ┌─────────────────────────────────────────────────────┐  │
│  │  Per-Command Authorization                           │  │
│  │  - /config set → admin                               │  │
│  │  - /exec → approvals                                 │  │
│  │  - Channel DM → pairing                             │  │
│  └─────────────────────────────────────────────────────┘  │
│                                                              │
└─────────────────────────────────────────────────────────────┘
```

### 5.2 权限范围定义

```typescript
// 权限范围
const Scopes = {
  // 操作员权限
  "operator.read": "读取状态和配置",
  "operator.write": "发送消息、执行操作",
  "operator.admin": "修改配置、安装插件",
  "operator.approvals": "审批执行请求",
  "operator.pairing": "设备配对管理",
  "operator.talk.secrets": "查看Talk密钥",
  
  // 节点权限
  "node.invoke": "接收节点调用",
  "node.status": "节点状态上报",
  
  // 渠道权限
  "channel.send": "发送渠道消息",
  "channel.receive": "接收渠道消息",
} as const;

type Scope = keyof typeof Scopes;
```

### 5.3 权限检查流程

```typescript
async function checkPermission(
  request: Request,
  requiredScope: Scope
): Promise<AuthResult> {
  // 1. 检查设备令牌
  const deviceToken = request.headers.authorization;
  const device = await validateDeviceToken(deviceToken);
  if (!device.valid) {
    return { allowed: false, reason: "Invalid token" };
  }
  
  // 2. 检查范围
  if (!device.scopes.includes(requiredScope)) {
    return { 
      allowed: false, 
      reason: `Missing scope: ${requiredScope}`,
      required: requiredScope,
    };
  }
  
  // 3. 命令级别检查
  if (request.command) {
    const commandPerm = await checkCommandPermission(
      request.command,
      device
    );
    if (!commandPerm.allowed) {
      return commandPerm;
    }
  }
  
  return { allowed: true };
}
```

---

## 6. 插件生命周期

### 6.1 加载阶段

```
1. Discovery (发现)
   │
   ├── 扫描 workspace plugins
   ├── 扫描 global extension roots  
   ├── 扫描 bundled extensions
   │
   ▼
2. Manifest Validation (清单验证)
   │
   ├── 解析 openclaw.plugin.json
   ├── 验证 schema
   ├── 检查兼容性
   │
   ▼
3. Security Scan (安全扫描)
   │
   ├── 路径安全性检查
   ├── 世界可写检查
   └── 所有权验证
   │
   ▼
4. Enablement Decision (启用决策)
   │
   ├── 检查 plugins.enabled
   ├── 检查 plugins.allow/deny
   ├── 检查独占槽位 (slots)
   │
   ▼
5. Runtime Load (运行时加载)
   │
   ├── jiti 加载模块
   ├── 调用 register(api)
   └── 收集注册到中央注册表
```

### 6.2 执行阶段

```
Plugin Active
    │
    ├── 能力暴露
    │   ├── 工具注册
    │   ├── 渠道启动
    │   ├── Provider连接
    │   └── HTTP路由注册
    │
    ├── 事件处理
    │   ├── Hook触发
    │   ├── 工具调用
    │   └── 消息处理
    │
    └── 资源管理
        ├── 连接池
        ├── 缓存
        └── 后台任务
```

### 6.3 卸载阶段

```
Plugin Unload
    │
    ├── 停止新请求接收
    │
    ├── 等待进行中操作完成
    │   ├── 工具调用完成
    │   ├── 消息处理完成
    │   └── HTTP请求完成
    │
    ├── 清理资源
    │   ├── 关闭连接
    │   ├── 清除缓存
    │   └── 停止后台任务
    │
    └── 从注册表移除
        ├── 移除工具
        ├── 移除Provider
        ├── 移除Hook
        └── 移除HTTP路由
```

### 6.4 热重载支持

```typescript
// 插件热重载示例
async function reloadPlugin(pluginId: string) {
  // 1. 获取当前插件实例
  const currentPlugin = registry.get(pluginId);
  
  // 2. 停止插件
  await currentPlugin.stop();
  
  // 3. 从注册表移除
  registry.unregister(pluginId);
  
  // 4. 重新加载
  const newPlugin = await loader.load(pluginId);
  
  // 5. 注册新插件
  await registry.register(newPlugin);
  
  // 6. 启动插件
  await newPlugin.start();
}
```

---

## 7. 流式响应处理

### 7.1 流式架构

```
┌─────────────────────────────────────────────────────────────────┐
│                    Streaming Architecture                        │
├─────────────────────────────────────────────────────────────────┤
│                                                                  │
│  Provider Response                                               │
│  ┌─────────────────────────────────────────────────────────────┐│
│  │ SSE / WebSocket / Chunked Transfer                          ││
│  └─────────────────────────────────────────────────────────────┘│
│                            │                                     │
│                            ▼                                     │
│  ┌─────────────────────────────────────────────────────────────┐│
│  │              Stream Parser                                   ││
│  │  ┌─────────────┐  ┌─────────────┐  ┌─────────────┐          ││
│  │  │ Token Parse │→│ Chunk Merge │→│ Delta Build │          ││
│  │  └─────────────┘  └─────────────┘  └─────────────┘          ││
│  └─────────────────────────────────────────────────────────────┘│
│                            │                                     │
│                            ▼                                     │
│  ┌─────────────────────────────────────────────────────────────┐│
│  │              Stream Processor                                ││
│  │  ┌─────────────┐  ┌─────────────┐  ┌─────────────┐          ││
│  │  │ Block Split │→│ Type Detect │→│ Tag Process │          ││
│  │  └─────────────┘  └─────────────┘  └─────────────┘          ││
│  └─────────────────────────────────────────────────────────────┘│
│                            │                                     │
│                            ▼                                     │
│  ┌─────────────────────────────────────────────────────────────┐│
│  │              Output Channel                                   ││
│  │  ┌─────────────┐  ┌─────────────┐  ┌─────────────┐          ││
│  │  │  UI Stream │→│  WebSocket │→│   Storage   │          ││
│  │  └─────────────┘  └─────────────┘  └─────────────┘          ││
│  └─────────────────────────────────────────────────────────────┘│
│                                                                  │
└─────────────────────────────────────────────────────────────────┘
```

### 7.2 块处理

```typescript
// 流式块类型
interface StreamBlock {
  type: "text" | "reasoning" | "tool_call" | "tool_result" | "error";
  content: string;
  delta?: string;        // 增量内容
  done?: boolean;        // 是否完成
}

// 块处理流水线
class BlockProcessor {
  private buffer: string = "";
  
  processChunk(chunk: string): StreamBlock[] {
    this.buffer += chunk;
    
    const blocks: StreamBlock[] = [];
    
    // 检测完整的块
    while (this.hasCompleteBlock()) {
      const block = this.extractBlock();
      blocks.push(this.parseBlock(block));
    }
    
    return blocks;
  }
  
  private parseBlock(block: string): StreamBlock {
    // 根据块类型解析
    if (block.startsWith("<reasoning>")) {
      return { type: "reasoning", content: extractContent(block) };
    }
    if (block.startsWith("<filepath>")) {
      return { type: "tool_call", content: extractContent(block) };
    }
    return { type: "text", content: block };
  }
}
```

### 7.3 背压控制

```typescript
// 流式背压控制
class StreamBackpressure {
  private queue: StreamBlock[] = [];
  private maxQueueSize = 100;
  
  async processStream(stream: AsyncIterable<Block>) {
    for await (const block of stream) {
      // 入队前检查
      if (this.queue.length >= this.maxQueueSize) {
        // 等待消费
        await this.waitForSpace();
      }
      
      this.queue.push(block);
      
      // 异步消费
      this.consume();
    }
  }
  
  private async consume() {
    while (this.queue.length > 0) {
      const block = this.queue.shift()!;
      await this.sendToClient(block);
    }
  }
}
```

---

## 8. 媒体处理管道

### 8.1 入站媒体处理

```
Raw Media Input
      │
      ▼
┌─────────────────────────────────────────┐
│         Size Validation                  │
│  ┌───────────────────────────────────┐  │
│  │  - Check max file size           │  │
│  │  - Check dimensions (images)       │  │
│  │  - Check duration (audio/video)    │  │
│  └───────────────────────────────────┘  │
└─────────────────────────────────────────┘
      │
      ▼
┌─────────────────────────────────────────┐
│         Format Validation               │
│  ┌───────────────────────────────────┐  │
│  │  - MIME type verification         │  │
│  │  - Magic bytes check              │  │
│  │  - Extension validation           │  │
│  └───────────────────────────────────┘  │
└─────────────────────────────────────────┘
      │
      ▼
┌─────────────────────────────────────────┐
│         Transformation                  │
│  ┌───────────────────────────────────┐  │
│  │  - Resize large images            │  │
│  │  - Compress if needed             │  │
│  │  - Generate thumbnails            │  │
│  │  - Extract audio from video       │  │
│  └───────────────────────────────────┘  │
└─────────────────────────────────────────┘
      │
      ▼
┌─────────────────────────────────────────┐
│         Storage                          │
│  ┌───────────────────────────────────┐  │
│  │  - Save to temp directory         │  │
│  │  - Register in media store        │  │
│  │  - Generate content hash           │  │
│  └───────────────────────────────────┘  │
└─────────────────────────────────────────┘
      │
      ▼
   Reference in Message
```

### 8.2 出站媒体处理

```
Media Source
      │
      ▼
┌─────────────────────────────────────────┐
│         Encoding                         │
│  ┌───────────────────────────────────┐  │
│  │  - Format conversion if needed     │  │
│  │  - Quality optimization           │  │
│  │  - Bitrate adjustment            │  │
│  └───────────────────────────────────┘  │
└─────────────────────────────────────────┘
      │
      ▼
┌─────────────────────────────────────────┐
│         Size Check                       │
│  ┌───────────────────────────────────┐  │
│  │  - Enforce channel limits         │  │
│  │  - Split if too large            │  │
│  └───────────────────────────────────┘  │
└─────────────────────────────────────────┘
      │
      ▼
┌─────────────────────────────────────────┐
│         Upload                           │
│  ┌───────────────────────────────────┐  │
│  │  - Upload to CDN                  │  │
│  │  - Get public URL                 │  │
│  │  - Set expiration                 │  │
│  └───────────────────────────────────┘  │
└─────────────────────────────────────────┘
      │
      ▼
┌─────────────────────────────────────────┐
│         Channel Delivery                 │
│  ┌───────────────────────────────────┐  │
│  │  - Format for channel             │  │
│  │  - Send via API                  │  │
│  │  - Handle delivery status        │  │
│  └───────────────────────────────────┘  │
└─────────────────────────────────────────┘
```

### 8.3 临时文件生命周期

```typescript
// 临时文件管理
class TempMediaManager {
  private tempDir: string;
  private maxAge: number = 24 * 60 * 60 * 1000; // 24小时
  
  async saveTemp(data: Buffer, extension: string): Promise<string> {
    const hash = await this.computeHash(data);
    const filename = `${hash}${extension}`;
    const path = join(this.tempDir, filename);
    
    await writeFile(path, data);
    
    // 注册清理任务
    this.scheduleCleanup(path);
    
    return path;
  }
  
  private scheduleCleanup(path: string) {
    setTimeout(async () => {
      if (await exists(path)) {
        await unlink(path);
        this.removeFromRegistry(path);
      }
    }, this.maxAge);
  }
  
  // 启动时清理过期文件
  async startupCleanup() {
    const files = await readdir(this.tempDir);
    const now = Date.now();
    
    for (const file of files) {
      const stat = await stat(join(this.tempDir, file));
      if (now - stat.mtimeMs > this.maxAge) {
        await unlink(join(this.tempDir, file));
      }
    }
  }
}
```

---

## 附录: 关键常量

```typescript
// 媒体限制
const MediaLimits = {
  // 图片
  imageMaxSize: 20 * 1024 * 1024,      // 20MB
  imageMaxDimensions: { width: 4096, height: 4096 },
  
  // 音频
  audioMaxSize: 50 * 1024 * 1024,     // 50MB
  audioMaxDuration: 600,               // 10分钟
  
  // 视频
  videoMaxSize: 100 * 1024 * 1024,    // 100MB
  videoMaxDuration: 300,               // 5分钟
  
  // 文件
  fileMaxSize: 100 * 1024 * 1024,    // 100MB
};

// 速率限制
const RateLimits = {
  messagesPerMinute: 60,
  toolCallsPerMinute: 120,
  apiCallsPerMinute: 300,
};

// 会话限制
const SessionLimits = {
  maxHistoryMessages: 1000,
  maxConcurrentSessions: 50,
  sessionIdleTimeout: 30 * 60 * 1000, // 30分钟
};
```

---

*本文档解释了OpenClaw的核心设计原理。*
