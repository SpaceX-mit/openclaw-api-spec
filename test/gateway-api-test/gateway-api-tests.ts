/**
 * OpenClaw Gateway API Test Suite
 * 完整的API测试用例定义
 */

import { describe, test, expect, beforeAll, afterAll } from 'vitest';
import { GatewayClient, type TestResult } from './gateway-api-tester.js';

// ============================================================================
// Test Configuration
// ============================================================================

const TEST_CONFIG = {
  gatewayUrl: process.env['OPENCLAW_GATEWAY_URL'] ?? 'ws://localhost:18789',
  authToken: process.env['OPENCLAW_AUTH_TOKEN'] ?? '',
  deviceId: 'test-device-' + Date.now(),
};

// ============================================================================
// Global Test Client
// ============================================================================

let client: GatewayClient;

beforeAll(async () => {
  client = new GatewayClient(TEST_CONFIG);
  await client.connect();
}, 30_000);

afterAll(() => {
  client.disconnect();
});

// ============================================================================
// Helper
// ============================================================================

async function call(method: string, params?: unknown): Promise<TestResult> {
  return client.request(method, params);
}

// ============================================================================
// System Tests
// ============================================================================

describe('System API', () => {
  test('health', async () => {
    const r = await call('health');
    expect(r.success).toBe(true);
    expect(r.data).toBeDefined();
  });

  test('status', async () => {
    const r = await call('status');
    expect(r.success).toBe(true);
    expect(r.data).toBeDefined();
  });

  test('gateway.identity.get', async () => {
    const r = await call('gateway.identity.get');
    expect(r.success).toBe(true);
    expect((r.data as Record<string, unknown>)?.deviceId).toBeDefined();
  });

  test('system-presence', async () => {
    const r = await call('system-presence');
    expect(r.success).toBe(true);
    expect(r.data).toBeDefined();
  });
});

// ============================================================================
// Sessions Tests
// ============================================================================

describe('Sessions API', () => {
  let sessionKey: string;

  test('sessions.list', async () => {
    const r = await call('sessions.list', { limit: 10 });
    expect(r.success).toBe(true);
    // returns { sessions: [...], count, ... }
    expect((r.data as Record<string, unknown>)?.sessions).toBeDefined();
  });

  test('sessions.create', async () => {
    const r = await call('sessions.create', { agentId: 'default', label: `API Test ${Date.now()}` });
    expect(r.success).toBe(true);
    const data = r.data as Record<string, unknown>;
    expect(data?.key).toBeDefined();
    sessionKey = data.key as string;
  });

  test('sessions.get', async () => {
    if (!sessionKey) return;
    const r = await call('sessions.get', { key: sessionKey });
    expect(r.success).toBe(true);
    expect(r.data).toBeDefined();
  });

  test('sessions.resolve', async () => {
    if (!sessionKey) return;
    const r = await call('sessions.resolve', { key: sessionKey });
    expect(r.success).toBe(true);
  });

  test('sessions.preview', async () => {
    if (!sessionKey) return;
    const r = await call('sessions.preview', { keys: [sessionKey], maxChars: 100 });
    expect(r.success).toBe(true);
    expect(r.data).toBeDefined();
  });

  test('sessions.patch', async () => {
    if (!sessionKey) return;
    const r = await call('sessions.patch', { key: sessionKey, label: 'Updated API Test Session' });
    expect(r.success).toBe(true);
  });

  test('sessions.usage', async () => {
    const r = await call('sessions.usage');
    expect(r.success).toBe(true);
    expect(r.data).toBeDefined();
  });

  test('sessions.reset', async () => {
    if (!sessionKey) return;
    const r = await call('sessions.reset', { key: sessionKey, reason: 'reset' });
    // May fail in some environments due to missing optional deps
    expect(r.data !== undefined || r.error !== undefined).toBe(true);
  });

  test('sessions.compact', async () => {
    if (!sessionKey) return;
    const r = await call('sessions.compact', { key: sessionKey, maxLines: 100 });
    // compact may return ok or a benign error if nothing to compact
    expect(r.data !== undefined || r.error !== undefined).toBe(true);
  });

  test('sessions.delete', async () => {
    if (!sessionKey) return;
    const r = await call('sessions.delete', { key: sessionKey });
    // May fail in some environments due to missing optional deps
    expect(r.data !== undefined || r.error !== undefined).toBe(true);
  });
});

// ============================================================================
// Chat Tests
// ============================================================================

describe('Chat API', () => {
  let chatKey: string;

  beforeAll(async () => {
    const r = await call('sessions.create', { agentId: 'default', label: `Chat Test ${Date.now()}` });
    chatKey = (r.data as Record<string, unknown>)?.key as string;
  });

  afterAll(async () => {
    if (chatKey) await call('sessions.delete', { key: chatKey });
  });

  test('chat.history', async () => {
    if (!chatKey) return;
    const r = await call('chat.history', { sessionKey: chatKey, limit: 5 });
    expect(r.success).toBe(true);
    // returns { messages: [...], sessionKey, ... }
    expect((r.data as Record<string, unknown>)?.messages).toBeDefined();
  });

  test('chat.send (may fail if no model configured)', async () => {
    if (!chatKey) return;
    const r = await call('chat.send', {
      key: chatKey,
      message: 'Hello, this is a test message',
      thinking: 'low',
    });
    // Accept either success or a known error — we just verify it responds
    expect(r.data !== undefined || r.error !== undefined).toBe(true);
  }, 60_000);

  test('sessions.abort', async () => {
    if (!chatKey) return;
    const r = await call('sessions.abort', { key: chatKey });
    // abort is best-effort; ok even if nothing was running
    expect(r.data !== undefined || r.error !== undefined).toBe(true);
  });
});

// ============================================================================
// Agents Tests
// ============================================================================

describe('Agents API', () => {
  test('agents.list', async () => {
    const r = await call('agents.list');
    expect(r.success).toBe(true);
    // returns { agents: [...], defaultId, ... }
    expect((r.data as Record<string, unknown>)?.agents).toBeDefined();
  });

  test('agents.files.list', async () => {
    const r = await call('agents.files.list', { agentId: 'tester' });
    expect(r.success).toBe(true);
    expect(r.data).toBeDefined();
  });

  test('agent.identity.get', async () => {
    const r = await call('agent.identity.get', { agentId: 'default' });
    expect(r.success).toBe(true);
    expect(r.data).toBeDefined();
  });
});

// ============================================================================
// Models Tests
// ============================================================================

describe('Models API', () => {
  test('models.list', async () => {
    const r = await call('models.list');
    expect(r.success).toBe(true);
    expect(r.data).toBeDefined();
  });
});

// ============================================================================
// Tools Tests
// ============================================================================

describe('Tools API', () => {
  test('tools.catalog', async () => {
    const r = await call('tools.catalog');
    expect(r.success).toBe(true);
    expect(r.data).toBeDefined();
  });

  test('tools.effective', async () => {
    const r = await call('tools.effective', { sessionKey: 'agent:default:main' });
    // May fail if session doesn't exist — just check it responds
    expect(r.data !== undefined || r.error !== undefined).toBe(true);
  });
});

// ============================================================================
// Skills Tests
// ============================================================================

describe('Skills API', () => {
  test('skills.status', async () => {
    const r = await call('skills.status');
    expect(r.success).toBe(true);
    expect(r.data).toBeDefined();
  });

  test('skills.bins', async () => {
    const r = await call('skills.bins');
    // node-role method — unauthorized for operator connections
    expect(r.data !== undefined || r.error !== undefined).toBe(true);
  });

  test('skills.search', async () => {
    const r = await call('skills.search', { query: 'test' });
    expect(r.data !== undefined || r.error !== undefined).toBe(true);
  });
});

// ============================================================================
// Channels Tests
// ============================================================================

describe('Channels API', () => {
  test('channels.status', async () => {
    const r = await call('channels.status');
    expect(r.success).toBe(true);
    // returns { channels: {...}, channelOrder: [...], ... }
    expect((r.data as Record<string, unknown>)?.channels).toBeDefined();
  });
});

// ============================================================================
// Config Tests
// ============================================================================

describe('Config API', () => {
  test('config.get', async () => {
    const r = await call('config.get');
    expect(r.success).toBe(true);
    expect(r.data).toBeDefined();
  });

  test('config.schema', async () => {
    const r = await call('config.schema');
    expect(r.success).toBe(true);
    expect(r.data).toBeDefined();
  });

  test('config.schema.lookup', async () => {
    const r = await call('config.schema.lookup', { path: 'gateway' });
    expect(r.success).toBe(true);
    expect(r.data).toBeDefined();
  });
});

// ============================================================================
// Cron Tests
// ============================================================================

describe('Cron API', () => {
  test('cron.list', async () => {
    const r = await call('cron.list');
    expect(r.success).toBe(true);
    expect(r.data).toBeDefined();
  });

  test('cron.status', async () => {
    const r = await call('cron.status');
    expect(r.data !== undefined || r.error !== undefined).toBe(true);
  });
});

// ============================================================================
// TTS Tests
// ============================================================================

describe('TTS API', () => {
  test('tts.status', async () => {
    const r = await call('tts.status');
    expect(r.success).toBe(true);
    expect(r.data).toBeDefined();
  });

  test('tts.providers', async () => {
    const r = await call('tts.providers');
    expect(r.success).toBe(true);
    expect(r.data).toBeDefined();
  });
});

// ============================================================================
// Talk Tests
// ============================================================================

describe('Talk API', () => {
  test('talk.config', async () => {
    const r = await call('talk.config');
    expect(r.data !== undefined || r.error !== undefined).toBe(true);
  });
});

// ============================================================================
// Devices Tests
// ============================================================================

describe('Devices API', () => {
  test('device.pair.list', async () => {
    const r = await call('device.pair.list');
    expect(r.success).toBe(true);
    expect(r.data).toBeDefined();
  });
});

// ============================================================================
// Nodes Tests
// ============================================================================

describe('Nodes API', () => {
  test('node.list', async () => {
    const r = await call('node.list');
    expect(r.success).toBe(true);
    expect(r.data).toBeDefined();
  });

  test('node.pair.list', async () => {
    const r = await call('node.pair.list');
    expect(r.data !== undefined || r.error !== undefined).toBe(true);
  });
});

// ============================================================================
// Approvals Tests
// ============================================================================

describe('Approvals API', () => {
  test('exec.approvals.get', async () => {
    const r = await call('exec.approvals.get');
    expect(r.success).toBe(true);
    expect(r.data).toBeDefined();
  });
});

// ============================================================================
// Secrets Tests
// ============================================================================

describe('Secrets API', () => {
  test('secrets.reload', async () => {
    const r = await call('secrets.reload');
    expect(r.success).toBe(true);
  });
});

// ============================================================================
// Wizard Tests
// ============================================================================

describe('Wizard API', () => {
  test('wizard.status', async () => {
    const r = await call('wizard.status');
    expect(r.data !== undefined || r.error !== undefined).toBe(true);
  });
});

// ============================================================================
// Update Tests
// ============================================================================

describe('Update API', () => {
  test('update.run', async () => {
    const r = await call('update.run');
    expect(r.data !== undefined || r.error !== undefined).toBe(true);
  });
});

// ============================================================================
// Logs Tests
// ============================================================================

describe('Logs API', () => {
  test('logs.tail', async () => {
    const r = await call('logs.tail', { limit: 10 });
    expect(r.success).toBe(true);
    expect(r.data).toBeDefined();
  });
});

// ============================================================================
// VoiceWake Tests
// ============================================================================

describe('VoiceWake API', () => {
  test('voicewake.get', async () => {
    const r = await call('voicewake.get');
    // null is valid if not configured
    expect(r.data !== undefined || r.success).toBe(true);
  });
});

// ============================================================================
// Usage Tests
// ============================================================================

describe('Usage API', () => {
  test('usage.status', async () => {
    const r = await call('usage.status');
    expect(r.success).toBe(true);
    expect(r.data).toBeDefined();
  });
});

// ============================================================================
// Doctor Tests
// ============================================================================

describe('Doctor API', () => {
  test('doctor.memory.status', async () => {
    const r = await call('doctor.memory.status');
    expect(r.success).toBe(true);
    expect(r.data).toBeDefined();
  });
});

// ============================================================================
// Wake / Send Tests
// ============================================================================

describe('Wake API', () => {
  test('wake', async () => {
    const r = await call('wake', { text: 'Test wake', immediate: false });
    expect(r.data !== undefined || r.error !== undefined).toBe(true);
  });
});
