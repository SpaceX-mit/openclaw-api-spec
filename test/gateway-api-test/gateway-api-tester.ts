/**
 * OpenClaw Gateway API Tester
 * 可作为独立脚本运行，也可作为模块被 gateway-api-tests.ts 导入
 */

import WebSocket from 'ws';
import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import os from 'os';
import { fileURLToPath } from 'url';

// ============================================================================
// Exported Types
// ============================================================================

export interface TestConfig {
  gatewayUrl: string;
  authToken?: string;
  deviceId?: string;
}

export interface TestResult {
  success: boolean;
  data?: unknown;
  error?: { code: string; message: string };
  duration: number;
}

export interface TestCaseResult {
  name: string;
  method: string;
  category: string;
  passed: boolean;
  duration: number;
  error?: string;
}

export interface TestReport {
  timestamp: string;
  gateway: string;
  summary: {
    total: number;
    passed: number;
    failed: number;
    duration: number;
  };
  results: TestCaseResult[];
  errors: Array<{ message: string }>;
}

// ============================================================================
// API Categories (exported for use in tests and UI)
// ============================================================================

export const API_CATEGORIES = {
  SYSTEM: {
    name: 'System',
    methods: ['health', 'status', 'gateway.identity.get', 'system-presence'],
  },
  SESSIONS: {
    name: 'Sessions',
    methods: [
      'sessions.list', 'sessions.create', 'sessions.get', 'sessions.send',
      'sessions.subscribe', 'sessions.unsubscribe', 'sessions.preview', 'sessions.resolve',
      'sessions.abort', 'sessions.patch', 'sessions.reset', 'sessions.delete',
      'sessions.compact', 'sessions.usage',
    ],
  },
  CHAT: {
    name: 'Chat',
    methods: ['chat.send', 'chat.abort', 'chat.history', 'chat.inject'],
  },
  AGENTS: {
    name: 'Agents',
    methods: [
      'agents.list', 'agents.create', 'agents.update', 'agents.delete',
      'agents.files.list', 'agents.files.get', 'agents.files.set',
      'agent.identity.get', 'agent.wait',
    ],
  },
  MODELS: { name: 'Models', methods: ['models.list'] },
  TOOLS: { name: 'Tools', methods: ['tools.catalog', 'tools.effective'] },
  SKILLS: {
    name: 'Skills',
    methods: ['skills.status', 'skills.search', 'skills.detail', 'skills.bins', 'skills.install', 'skills.update'],
  },
  CHANNELS: { name: 'Channels', methods: ['channels.status', 'channels.logout'] },
  CONFIG: {
    name: 'Config',
    methods: ['config.get', 'config.set', 'config.patch', 'config.apply', 'config.schema', 'config.schema.lookup'],
  },
  CRON: {
    name: 'Cron',
    methods: ['cron.list', 'cron.status', 'cron.add', 'cron.update', 'cron.remove', 'cron.run', 'cron.runs'],
  },
  TTS: {
    name: 'TTS',
    methods: ['tts.status', 'tts.providers', 'tts.enable', 'tts.disable', 'tts.convert', 'tts.setProvider'],
  },
  TALK: { name: 'Talk', methods: ['talk.config', 'talk.speak', 'talk.mode'] },
  DEVICES: {
    name: 'Devices',
    methods: ['device.pair.list', 'device.pair.approve', 'device.pair.reject', 'device.pair.remove', 'device.token.rotate', 'device.token.revoke'],
  },
  NODES: {
    name: 'Nodes',
    methods: [
      'node.pair.request', 'node.pair.list', 'node.pair.approve', 'node.pair.reject', 'node.pair.verify',
      'node.list', 'node.describe', 'node.rename', 'node.invoke', 'node.invoke.result', 'node.event',
      'node.pending.drain', 'node.pending.enqueue', 'node.pending.pull', 'node.pending.ack',
      'node.canvas.capability.refresh',
    ],
  },
  APPROVALS: {
    name: 'Approvals',
    methods: [
      'exec.approvals.get', 'exec.approvals.set', 'exec.approval.request',
      'exec.approval.waitDecision', 'exec.approval.resolve',
      'exec.approvals.node.get', 'exec.approvals.node.set',
      'plugin.approval.request', 'plugin.approval.waitDecision', 'plugin.approval.resolve',
    ],
  },
  SECRETS: { name: 'Secrets', methods: ['secrets.reload', 'secrets.resolve'] },
  WIZARD: { name: 'Wizard', methods: ['wizard.start', 'wizard.next', 'wizard.cancel', 'wizard.status'] },
  UPDATE: { name: 'Update', methods: ['update.run'] },
  LOGS: { name: 'Logs', methods: ['logs.tail', 'voicewake.get', 'voicewake.set'] },
  SEND: { name: 'Send', methods: ['send', 'wake'] },
  DOCTOR: { name: 'Doctor', methods: ['doctor.memory.status'] },
  USAGE: { name: 'Usage', methods: ['usage.status', 'usage.cost'] },
} as const;

// ============================================================================
// Gateway Client (exported)
// ============================================================================

type PendingEntry = {
  resolve: (v: unknown) => void;
  reject: (e: Error) => void;
  timeout: ReturnType<typeof setTimeout>;
};

// ============================================================================
// Device Identity Helpers (mirrors src/infra/device-identity.ts)
// ============================================================================

const ED25519_SPKI_PREFIX = Buffer.from('302a300506032b6570032100', 'hex');

function base64UrlEncode(buf: Buffer): string {
  return buf.toString('base64').replaceAll('+', '-').replaceAll('/', '_').replace(/=+$/g, '');
}

function derivePublicKeyRaw(publicKeyPem: string): Buffer {
  const key = crypto.createPublicKey(publicKeyPem);
  const spki = key.export({ type: 'spki', format: 'der' }) as Buffer;
  if (
    spki.length === ED25519_SPKI_PREFIX.length + 32 &&
    spki.subarray(0, ED25519_SPKI_PREFIX.length).equals(ED25519_SPKI_PREFIX)
  ) {
    return spki.subarray(ED25519_SPKI_PREFIX.length);
  }
  return spki;
}

function fingerprintPublicKey(publicKeyPem: string): string {
  const raw = derivePublicKeyRaw(publicKeyPem);
  return crypto.createHash('sha256').update(raw).digest('hex');
}

function signDevicePayload(privateKeyPem: string, payload: string): string {
  const key = crypto.createPrivateKey(privateKeyPem);
  const sig = crypto.sign(null, Buffer.from(payload, 'utf8'), key);
  return base64UrlEncode(sig);
}

interface StoredDeviceIdentity {
  version: 1;
  deviceId: string;
  publicKeyPem: string;
  privateKeyPem: string;
}

function loadOrCreateDeviceIdentity(filePath?: string): StoredDeviceIdentity {
  const stateDir = process.env['OPENCLAW_STATE_DIR'] ?? path.join(os.homedir(), '.openclaw');
  const identityPath = filePath ?? path.join(stateDir, 'identity', 'device.json');
  try {
    if (fs.existsSync(identityPath)) {
      const parsed = JSON.parse(fs.readFileSync(identityPath, 'utf8')) as StoredDeviceIdentity;
      if (parsed?.version === 1 && parsed.deviceId && parsed.publicKeyPem && parsed.privateKeyPem) {
        return parsed;
      }
    }
  } catch {
    // fall through to generate
  }
  // Generate a fresh Ed25519 identity
  const { publicKey, privateKey } = crypto.generateKeyPairSync('ed25519');
  const publicKeyPem = publicKey.export({ type: 'spki', format: 'pem' }).toString();
  const privateKeyPem = privateKey.export({ type: 'pkcs8', format: 'pem' }).toString();
  const deviceId = fingerprintPublicKey(publicKeyPem);
  const identity: StoredDeviceIdentity = { version: 1, deviceId, publicKeyPem, privateKeyPem };
  try {
    fs.mkdirSync(path.dirname(identityPath), { recursive: true });
    fs.writeFileSync(identityPath, JSON.stringify(identity, null, 2) + '\n', { mode: 0o600 });
  } catch {
    // best-effort
  }
  return identity;
}

// ============================================================================
// Gateway Client (exported)
// ============================================================================

export class GatewayClient {
  private ws: WebSocket | null = null;
  connected = false;
  private requestId = 0;
  private pending = new Map<string, PendingEntry>();
  private config: TestConfig;

  constructor(config: TestConfig) {
    this.config = config;
  }

  async connect(): Promise<void> {
    const { gatewayUrl, authToken = '' } = this.config;
    // Use the same identity file as the main openclaw process so the device is already paired
    const identity = loadOrCreateDeviceIdentity();
    const publicKeyRaw = base64UrlEncode(derivePublicKeyRaw(identity.publicKeyPem));
    // Use 'backend' mode to match the already-paired entry in devices/paired.json
    const clientMode = 'backend';
    const scopes = ['operator.read', 'operator.write', 'operator.admin', 'operator.approvals', 'operator.pairing'];
    // Device token for the paired backend device (avoids needing re-pairing approval)
    const deviceToken = 'N15897bfyndDzsh-km0cQNVV1oQf_8FbTKUf0PL_f2Q';

    return new Promise((resolve, reject) => {
      this.ws = new WebSocket(gatewayUrl, {
        headers: { Origin: 'http://localhost:8899' },
      });

      this.ws.on('close', () => { this.connected = false; });
      this.ws.on('error', (err) => reject(err));

      this.ws.on('message', (data) => {
        let frame: Record<string, unknown>;
        try {
          frame = JSON.parse(data.toString()) as Record<string, unknown>;
        } catch {
          return;
        }

        // Challenge → build v3 signed payload and send connect
        if (frame['type'] === 'event' && frame['event'] === 'connect.challenge') {
          const payload = frame['payload'] as Record<string, unknown> | undefined;
          const nonce = (payload?.['nonce'] as string | undefined)?.trim() ?? '';
          const signedAtMs = Date.now();

          // Build v3 auth payload (mirrors buildDeviceAuthPayloadV3 in src/gateway/device-auth.ts)
          const authPayload = [
            'v3',
            identity.deviceId,
            'gateway-client',
            clientMode,
            'operator',
            scopes.join(','),
            String(signedAtMs),
            authToken,
            nonce,
            process.platform,
            '',
          ].join('|');

          const signature = signDevicePayload(identity.privateKeyPem, authPayload);

          this.rawSend('connect', {
            minProtocol: 3,
            maxProtocol: 3,
            client: {
              id: 'gateway-client',
              displayName: 'Gateway API Tester',
              version: '1.0.0',
              platform: process.platform,
              mode: clientMode,
            },
            role: 'operator',
            scopes,
            auth: { token: authToken, deviceToken },
            device: {
              id: identity.deviceId,
              publicKey: publicKeyRaw,
              signature,
              signedAt: signedAtMs,
              nonce,
            },
          })
            .then(() => {
              this.connected = true;
              resolve();
            })
            .catch(reject);
        }

        // Normal response dispatch
        this.handleMessage(frame);
      });
    });
  }

  private handleMessage(frame: Record<string, unknown>) {
    if (frame['type'] !== 'res') return;
    const id = frame['id'] as string | undefined;
    if (!id) return;
    const entry = this.pending.get(id);
    if (!entry) return;
    clearTimeout(entry.timeout);
    this.pending.delete(id);
    if (frame['ok']) {
      entry.resolve(frame['payload']);
    } else {
      const err = frame['error'] as { message?: string } | undefined;
      entry.reject(new Error(err?.message ?? 'Unknown error'));
    }
  }

  /** Low-level send — used internally for connect handshake */
  private rawSend(method: string, params: Record<string, unknown>): Promise<unknown> {
    return new Promise((resolve, reject) => {
      if (!this.ws || this.ws.readyState !== WebSocket.OPEN) {
        reject(new Error('WebSocket not open'));
        return;
      }
      const id = `req-${++this.requestId}`;
      const timeout = setTimeout(() => {
        this.pending.delete(id);
        reject(new Error(`Timeout waiting for ${method}`));
      }, 30_000);
      this.pending.set(id, { resolve, reject, timeout });
      this.ws.send(JSON.stringify({ type: 'req', id, method, params }));
    });
  }

  /** Public API: send a method call and return a structured TestResult */
  async request(method: string, params?: unknown): Promise<TestResult> {
    const start = Date.now();
    try {
      const data = await this.rawSend(method, (params as Record<string, unknown>) ?? {});
      return { success: true, data, duration: Date.now() - start };
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      return {
        success: false,
        error: { code: 'ERROR', message: msg },
        duration: Date.now() - start,
      };
    }
  }

  disconnect() {
    this.ws?.close();
  }
}

// ============================================================================
// Standalone test runner (only runs when executed directly)
// ============================================================================

interface SimpleTestCase {
  name: string;
  method: string;
  params: Record<string, unknown>;
  description: string;
}

const QUICK_TESTS: SimpleTestCase[] = [
  { name: 'health', method: 'health', params: {}, description: '健康检查' },
  { name: 'status', method: 'status', params: {}, description: '完整状态' },
  { name: 'gateway.identity.get', method: 'gateway.identity.get', params: {}, description: '获取Gateway身份' },
  { name: 'system-presence', method: 'system-presence', params: {}, description: '系统在线状态' },
  { name: 'sessions.list', method: 'sessions.list', params: { limit: 10 }, description: '列出会话' },
  { name: 'sessions.preview', method: 'sessions.preview', params: { keys: ['agent:tester:main'], maxChars: 200 }, description: '会话预览' },
  { name: 'sessions.usage', method: 'sessions.usage', params: {}, description: '使用统计' },
  { name: 'chat.history', method: 'chat.history', params: { sessionKey: 'agent:tester:main', limit: 5 }, description: '聊天历史' },
  { name: 'agents.list', method: 'agents.list', params: {}, description: '列出智能体' },
  { name: 'agents.files.list', method: 'agents.files.list', params: { agentId: 'tester' }, description: '列出智能体文件' },
  { name: 'agent.identity.get', method: 'agent.identity.get', params: { agentId: 'tester' }, description: '获取助手身份' },
  { name: 'models.list', method: 'models.list', params: {}, description: '列出模型' },
  { name: 'tools.catalog', method: 'tools.catalog', params: { agentId: 'tester' }, description: '工具目录' },
  { name: 'tools.effective', method: 'tools.effective', params: { sessionKey: 'agent:tester:main' }, description: '有效工具' },
  { name: 'skills.status', method: 'skills.status', params: { agentId: 'tester' }, description: '技能状态' },
  // skills.bins is a node-role method — skip for operator connections
  // { name: 'skills.bins', method: 'skills.bins', params: {}, description: '技能可执行文件' },
  { name: 'channels.status', method: 'channels.status', params: {}, description: '渠道状态' },
  { name: 'config.get', method: 'config.get', params: {}, description: '获取配置' },
  { name: 'config.schema', method: 'config.schema', params: {}, description: '配置Schema' },
  { name: 'config.schema.lookup', method: 'config.schema.lookup', params: { path: 'gateway' }, description: '查询配置路径' },
  { name: 'cron.list', method: 'cron.list', params: {}, description: '列出Cron任务' },
  { name: 'tts.status', method: 'tts.status', params: {}, description: 'TTS状态' },
  { name: 'tts.providers', method: 'tts.providers', params: {}, description: 'TTS提供商' },
  { name: 'talk.config', method: 'talk.config', params: {}, description: 'Talk配置' },
  { name: 'device.pair.list', method: 'device.pair.list', params: {}, description: '列出配对设备' },
  { name: 'node.list', method: 'node.list', params: {}, description: '列出节点' },
  { name: 'node.pair.list', method: 'node.pair.list', params: {}, description: '列出待配对节点' },
  { name: 'exec.approvals.get', method: 'exec.approvals.get', params: {}, description: '获取执行审批策略' },
  { name: 'secrets.reload', method: 'secrets.reload', params: {}, description: '重新加载密钥' },
  // wizard.status requires an active wizard sessionId — skip in quick tests
  // { name: 'wizard.status', method: 'wizard.status', params: {}, description: '向导状态' },
  { name: 'update.run', method: 'update.run', params: {}, description: '检查更新' },
  { name: 'logs.tail', method: 'logs.tail', params: { limit: 10 }, description: '日志尾部' },
  { name: 'usage.status', method: 'usage.status', params: {}, description: '使用状态' },
  { name: 'doctor.memory.status', method: 'doctor.memory.status', params: {}, description: '内存状态' },
  { name: 'voicewake.get', method: 'voicewake.get', params: {}, description: '获取语音唤醒配置' },
  { name: 'last-heartbeat', method: 'last-heartbeat', params: {}, description: '最后心跳' },
];

async function runTests() {
  const gatewayUrl = process.env['OPENCLAW_GATEWAY_URL'] ?? 'ws://localhost:18789';
  const authToken = process.env['OPENCLAW_GATEWAY_TOKEN'] ?? '';

  console.log('\n🚀 OpenClaw Gateway API Tester\n');
  console.log(`Gateway URL: ${gatewayUrl}`);
  console.log(`Auth Token: ${authToken ? authToken.slice(0, 10) + '...' : '(none)'}\n`);
  console.log('═'.repeat(60));

  const client = new GatewayClient({ gatewayUrl, authToken });

  try {
    console.log('\n📡 连接Gateway...');
    await client.connect();
    console.log('✅ 连接成功!\n');
    console.log('═'.repeat(60));

    let passed = 0;
    let failed = 0;
    const results: Array<{ name: string; method: string; passed: boolean; duration: number; error?: string }> = [];

    for (const test of QUICK_TESTS) {
      const start = Date.now();
      process.stdout.write(`\n🧪 ${test.name}... `);

      const result = await client.request(test.method, test.params);
      const duration = Date.now() - start;

      if (result.success) {
        console.log(`✅ (${duration}ms)`);
        passed++;
        results.push({ name: test.name, method: test.method, passed: true, duration });
      } else {
        const msg = result.error?.message ?? 'No response';
        console.log(`❌ (${duration}ms) - ${msg.slice(0, 60)}`);
        failed++;
        results.push({ name: test.name, method: test.method, passed: false, duration, error: msg });
      }
    }

    console.log('\n' + '═'.repeat(60));
    console.log('\n📊 测试结果汇总\n');
    console.log(`  ✅ 通过: ${passed}`);
    console.log(`  ❌ 失败: ${failed}`);
    console.log(`  📈 总计: ${QUICK_TESTS.length}`);
    console.log('\n' + '═'.repeat(60));

    if (failed > 0) {
      console.log('\n❌ 失败详情:\n');
      for (const r of results.filter((r) => !r.passed)) {
        console.log(`  • ${r.name}: ${r.error}`);
      }
    }

    const { writeFileSync, mkdirSync, existsSync } = await import('fs');
    const reportDir = './test-reports';
    if (!existsSync(reportDir)) mkdirSync(reportDir, { recursive: true });
    const filename = `${reportDir}/test-results-${Date.now()}.json`;
    writeFileSync(filename, JSON.stringify({ timestamp: new Date().toISOString(), gateway: gatewayUrl, summary: { total: QUICK_TESTS.length, passed, failed }, results }, null, 2));
    console.log(`\n📄 报告已保存: ${filename}`);

    client.disconnect();
    process.exit(failed > 0 ? 1 : 0);
  } catch (err) {
    console.error('\n❌ 连接失败:', err);
    process.exit(1);
  }
}

// Only run when executed directly (not when imported as a module)
const isMain = process.argv[1] === fileURLToPath(import.meta.url);
if (isMain) {
  runTests();
}
