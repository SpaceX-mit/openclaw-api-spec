/**
 * OpenClaw Gateway API Tester - React Application
 */

// ============================================================================
// API Categories and Methods
// ============================================================================

const API_CATEGORIES = {
  SYSTEM: {
    name: 'System',
    icon: 'bi-gear',
    methods: ['health', 'status', 'gateway.identity.get', 'system-presence', 'system-event']
  },
  SESSIONS: {
    name: 'Sessions',
    icon: 'bi-chat-left-text',
    methods: [
      'sessions.list', 'sessions.create', 'sessions.get', 'sessions.send',
      'sessions.subscribe', 'sessions.unsubscribe', 'sessions.messages.subscribe',
      'sessions.messages.unsubscribe', 'sessions.preview', 'sessions.resolve',
      'sessions.abort', 'sessions.patch', 'sessions.reset', 'sessions.delete',
      'sessions.compact', 'sessions.usage'
    ]
  },
  CHAT: {
    name: 'Chat',
    icon: 'bi-chat-dots',
    methods: ['chat.send', 'chat.abort', 'chat.history', 'chat.inject']
  },
  AGENTS: {
    name: 'Agents',
    icon: 'bi-robot',
    methods: [
      'agents.list', 'agents.create', 'agents.update', 'agents.delete',
      'agents.files.list', 'agents.files.get', 'agents.files.set',
      'agent.identity.get', 'agent.wait', 'agent'
    ]
  },
  MODELS: {
    name: 'Models',
    icon: 'bi-cpu',
    methods: ['models.list']
  },
  TOOLS: {
    name: 'Tools',
    icon: 'bi-tools',
    methods: ['tools.catalog', 'tools.effective']
  },
  SKILLS: {
    name: 'Skills',
    icon: 'bi-lightning',
    methods: ['skills.status', 'skills.search', 'skills.detail', 'skills.bins', 'skills.install', 'skills.update']
  },
  CHANNELS: {
    name: 'Channels',
    icon: 'bi-broadcast',
    methods: ['channels.status', 'channels.logout']
  },
  CONFIG: {
    name: 'Config',
    icon: 'bi-sliders',
    methods: ['config.get', 'config.set', 'config.patch', 'config.apply', 'config.schema', 'config.schema.lookup']
  },
  CRON: {
    name: 'Cron',
    icon: 'bi-clock',
    methods: ['cron.list', 'cron.status', 'cron.add', 'cron.update', 'cron.remove', 'cron.run', 'cron.runs']
  },
  TTS: {
    name: 'TTS',
    icon: 'bi-megaphone',
    methods: ['tts.status', 'tts.providers', 'tts.enable', 'tts.disable', 'tts.convert', 'tts.setProvider']
  },
  TALK: {
    name: 'Talk',
    icon: 'bi-mic',
    methods: ['talk.config', 'talk.speak', 'talk.mode']
  },
  DEVICES: {
    name: 'Devices',
    icon: 'bi-phone',
    methods: ['device.pair.list', 'device.pair.approve', 'device.pair.reject', 'device.pair.remove', 'device.token.rotate', 'device.token.revoke']
  },
  NODES: {
    name: 'Nodes',
    icon: 'bi-diagram-3',
    methods: ['node.pair.request', 'node.pair.list', 'node.pair.approve', 'node.pair.reject', 'node.pair.verify', 'node.list', 'node.describe', 'node.rename', 'node.invoke', 'node.invoke.result', 'node.event', 'node.pending.drain', 'node.pending.enqueue', 'node.pending.pull', 'node.pending.ack', 'node.canvas.capability.refresh']
  },
  APPROVALS: {
    name: 'Approvals',
    icon: 'bi-shield-check',
    methods: ['exec.approvals.get', 'exec.approvals.set', 'exec.approval.request', 'exec.approval.waitDecision', 'exec.approval.resolve', 'exec.approvals.node.get', 'exec.approvals.node.set', 'plugin.approval.request', 'plugin.approval.waitDecision', 'plugin.approval.resolve']
  },
  SECRETS: {
    name: 'Secrets',
    icon: 'bi-key',
    methods: ['secrets.reload', 'secrets.resolve']
  },
  WIZARD: {
    name: 'Wizard',
    icon: 'bi-magic',
    methods: ['wizard.start', 'wizard.next', 'wizard.cancel', 'wizard.status']
  },
  UPDATE: {
    name: 'Update',
    icon: 'bi-arrow-repeat',
    methods: ['update.run']
  },
  LOGS: {
    name: 'Logs',
    icon: 'bi-file-earmark-text',
    methods: ['logs.tail', 'voicewake.get', 'voicewake.set']
  },
  SEND: {
    name: 'Send',
    icon: 'bi-send',
    methods: ['send']
  },
  DOCTOR: {
    name: 'Doctor',
    icon: 'bi-heart-pulse',
    methods: ['doctor.memory.status']
  },
  USAGE: {
    name: 'Usage',
    icon: 'bi-graph-up',
    methods: ['usage.status', 'usage.cost']
  }
};

// ============================================================================
// Gateway WebSocket Client
// ============================================================================

class GatewayClient {
  constructor() {
    this.ws = null;
    this.connected = false;
    this.requestId = 0;
    this.pending = new Map();
    this.listeners = new Map();
  }

  connect(url, authToken, deviceId) {
    return new Promise((resolve, reject) => {
      try {
        this.ws = new WebSocket(url);

        this.ws.onopen = () => {
          console.log('WebSocket connected');
        };

        this.ws.onmessage = (event) => {
          this.handleMessage(JSON.parse(event.data));
        };

        this.ws.onclose = () => {
          this.connected = false;
          this.emit('disconnected');
        };

        this.ws.onerror = (error) => {
          console.error('WebSocket error:', error);
          reject(error);
        };

        this.once('hello-ok', (data) => {
          this.connected = true;
          resolve(data);
        });

        this.once('connect.challenge', (nonce) => {
          this.sendConnect(nonce, authToken, deviceId);
        });

      } catch (error) {
        reject(error);
      }
    });
  }

  handleMessage(frame) {
    if (frame.type === 'event') {
      this.emit(frame.event, frame.payload);
    } else if (frame.type === 'res') {
      const pending = this.pending.get(frame.id);
      if (pending) {
        clearTimeout(pending.timeout);
        this.pending.delete(frame.id);
        if (frame.ok) {
          pending.resolve(frame.payload);
        } else {
          pending.reject(frame.error);
        }
      }
    }
  }

  sendConnect(nonce, authToken, deviceId) {
    const params = {
      minProtocol: 3,
      maxProtocol: 3,
      client: {
        id: 'gateway-api-tester-ui',
        version: '1.0.0',
        platform: 'web',
        mode: 'operator'
      },
      role: 'operator',
      scopes: ['operator.read', 'operator.write', 'operator.admin', 'operator.approvals', 'operator.pairing'],
      auth: { token: authToken },
      device: {
        id: deviceId || 'ui-tester-' + Date.now(),
        publicKey: 'test-key',
        signature: 'test-sig',
        signedAt: Date.now(),
        nonce: nonce
      }
    };

    this.send('connect', params);
  }

  send(method, params) {
    return new Promise((resolve, reject) => {
      if (!this.ws || this.ws.readyState !== WebSocket.OPEN) {
        reject(new Error('Not connected'));
        return;
      }

      const id = `req-${++this.requestId}`;
      const frame = { type: 'req', id, method, params };

      const timeout = setTimeout(() => {
        this.pending.delete(id);
        reject(new Error('Request timeout'));
      }, 30000);

      this.pending.set(id, { resolve, reject, timeout });
      this.ws.send(JSON.stringify(frame));
    });
  }

  on(event, listener) {
    if (!this.listeners.has(event)) {
      this.listeners.set(event, []);
    }
    this.listeners.get(event).push(listener);
  }

  once(event, listener) {
    const wrapper = (data) => {
      this.off(event, wrapper);
      listener(data);
    };
    this.on(event, wrapper);
  }

  emit(event, data) {
    const handlers = this.listeners.get(event) || [];
    handlers.forEach(h => h(data));
  }

  off(event, listener) {
    const handlers = this.listeners.get(event) || [];
    this.listeners.set(event, handlers.filter(h => h !== listener));
  }

  disconnect() {
    if (this.ws) {
      this.ws.close();
    }
  }
}

// ============================================================================
// JSON Syntax Highlighter
// ============================================================================

function highlightJson(obj, indent = 0) {
  const pad = '  '.repeat(indent);
  
  if (obj === null) return '<span class="json-null">null</span>';
  if (typeof obj === 'boolean') return `<span class="json-boolean">${obj}</span>`;
  if (typeof obj === 'number') return `<span class="json-number">${obj}</span>`;
  if (typeof obj === 'string') return `<span class="json-string">"${escapeHtml(obj)}"</span>`;
  
  if (Array.isArray(obj)) {
    if (obj.length === 0) return '[]';
    const items = obj.map(item => `${pad}  ${highlightJson(item, indent + 1)}`);
    return `[\n${items.join(',\n')}\n${pad}]`;
  }
  
  if (typeof obj === 'object') {
    const keys = Object.keys(obj);
    if (keys.length === 0) return '{}';
    const items = keys.map(k => 
      `${pad}  <span class="json-key">"${escapeHtml(k)}"</span>: ${highlightJson(obj[k], indent + 1)}`
    );
    return `{\n${items.join(',\n')}\n${pad}}`;
  }
  
  return String(obj);
}

function escapeHtml(str) {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

// ============================================================================
// React Components
// ============================================================================

const { useState, useEffect, useCallback, useRef } = React;

// Connection Form Component
function ConnectionForm({ onConnect }) {
  const [url, setUrl] = useState('ws://localhost:18789');
  const [token, setToken] = useState('');
  const [deviceId, setDeviceId] = useState('');
  const [connecting, setConnecting] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    setConnecting(true);
    setError('');
    
    try {
      await onConnect(url, token, deviceId);
    } catch (err) {
      setError(err.message || 'Failed to connect');
    } finally {
      setConnecting(false);
    }
  };

  return (
    <div className="container py-5">
      <div className="row justify-content-center">
        <div className="col-md-6">
          <div className="card">
            <div className="card-header">
              <i className="bi bi-plug me-2"></i>
              Connect to Gateway
            </div>
            <div className="card-body">
              <form onSubmit={handleSubmit}>
                <div className="mb-3">
                  <label className="form-label">Gateway URL</label>
                  <input
                    type="text"
                    className="form-control"
                    value={url}
                    onChange={(e) => setUrl(e.target.value)}
                    placeholder="ws://localhost:18789"
                    required
                  />
                </div>
                <div className="mb-3">
                  <label className="form-label">Auth Token</label>
                  <input
                    type="password"
                    className="form-control"
                    value={token}
                    onChange={(e) => setToken(e.target.value)}
                    placeholder="Enter auth token"
                  />
                </div>
                <div className="mb-3">
                  <label className="form-label">Device ID (optional)</label>
                  <input
                    type="text"
                    className="form-control"
                    value={deviceId}
                    onChange={(e) => setDeviceId(e.target.value)}
                    placeholder="Auto-generated if empty"
                  />
                </div>
                
                {error && (
                  <div className="alert alert-danger">{error}</div>
                )}
                
                <button type="submit" className="btn btn-primary w-100" disabled={connecting}>
                  {connecting ? (
                    <>
                      <span className="loading-spinner me-2"></span>
                      Connecting...
                    </>
                  ) : (
                    <>
                      <i className="bi bi-link me-2"></i>
                      Connect
                    </>
                  )}
                </button>
              </form>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

// Method Documentation
const METHOD_DOCS = {
  'sessions.list': { params: '{ limit?, activeMinutes?, includeDerivedTitles?, includeLastMessage?, label?, agentId?, search? }', desc: 'List all sessions with optional filtering' },
  'sessions.create': { params: '{ key?, agentId?, label?, model?, parentSessionKey?, task?, message? }', desc: 'Create a new session' },
  'sessions.send': { params: '{ key, message, thinking?, attachments?, timeoutMs?, idempotencyKey? }', desc: 'Send a message to a session' },
  'sessions.patch': { params: '{ key, label?, thinkingLevel?, fastMode?, verboseLevel?, model?, ... }', desc: 'Update session settings' },
  'sessions.reset': { params: '{ key, reason? }', desc: 'Reset/clear a session' },
  'sessions.delete': { params: '{ key, deleteTranscript? }', desc: 'Delete a session' },
  'chat.send': { params: '{ key, message, thinking?, attachments?, timeoutMs? }', desc: 'Send a chat message to an agent' },
  'chat.abort': { params: '{ key, runId? }', desc: 'Abort a running chat' },
  'chat.history': { params: '{ key, limit? }', desc: 'Get chat message history' },
  'config.get': { params: 'None', desc: 'Get current gateway configuration' },
  'config.set': { params: '{ config }', desc: 'Set gateway configuration (admin)' },
  'config.patch': { params: '{ patch }', desc: 'Partially update configuration' },
  'config.schema': { params: 'None', desc: 'Get configuration schema' },
  'agents.list': { params: 'None', desc: 'List all configured agents' },
  'agents.files.list': { params: '{ agentId }', desc: 'List bootstrap files for an agent' },
  'tools.catalog': { params: '{ agentId? }', desc: 'Get available tools catalog' },
  'skills.status': { params: '{ agentId? }', desc: 'Get skills status for an agent' },
  'models.list': { params: 'None', desc: 'List available models' },
  'channels.status': { params: 'None', desc: 'Get channel connection status' },
  'cron.list': { params: 'None', desc: 'List all cron jobs' },
  'tts.status': { params: 'None', desc: 'Get TTS provider status' },
  'device.pair.list': { params: 'None', desc: 'List paired devices' },
  'node.list': { params: 'None', desc: 'List connected nodes' },
  'health': { params: 'None', desc: 'Get gateway health status' },
  'status': { params: 'None', desc: 'Get gateway status summary' },
  'usage.status': { params: 'None', desc: 'Get usage/quotas status' },
  'doctor.memory.status': { params: 'None', desc: 'Get vector memory status' },
  'logs.tail': { params: '{ limit?, filter? }', desc: 'Get recent log entries' },
  'secrets.reload': { params: 'None', desc: 'Reload secrets from storage' },
  'wake': { params: '{ text, immediate? }', desc: 'Schedule wake text injection' },
  'update.run': { params: 'None', desc: 'Run gateway update check' },
  'wizard.start': { params: '{ step? }', desc: 'Start onboarding wizard' },
};

// Main App Component
function App() {
  const [client, setClient] = useState(null);
  const [connected, setConnected] = useState(false);
  const [selectedMethod, setSelectedMethod] = useState(null);
  const [paramsText, setParamsText] = useState('{}');
  const [response, setResponse] = useState(null);
  const [loading, setLoading] = useState(false);
  const [history, setHistory] = useState([]);
  const [activeTab, setActiveTab] = useState('params');
  const [searchTerm, setSearchTerm] = useState('');

  const handleConnect = async (url, token, deviceId) => {
    const c = new GatewayClient();
    await c.connect(url, token, deviceId);
    setClient(c);
    setConnected(true);
  };

  const handleDisconnect = () => {
    if (client) {
      client.disconnect();
      setClient(null);
      setConnected(false);
      setResponse(null);
    }
  };

  const handleCallMethod = async () => {
    if (!client || !selectedMethod) return;

    setLoading(true);
    setActiveTab('response');
    
    let params = {};
    try {
      params = JSON.parse(paramsText || '{}');
    } catch (e) {
      setResponse({ error: 'Invalid JSON parameters', details: e.message });
      setLoading(false);
      return;
    }

    const startTime = Date.now();
    
    try {
      const result = await client.send(selectedMethod, params);
      const duration = Date.now() - startTime;
      
      const responseObj = {
        success: true,
        data: result,
        duration,
        timestamp: new Date().toISOString()
      };
      
      setResponse(responseObj);
      setHistory(prev => [{
        method: selectedMethod,
        params,
        response: responseObj,
        timestamp: new Date().toISOString()
      }, ...prev.slice(0, 49)]);
      
    } catch (error) {
      const duration = Date.now() - startTime;
      const responseObj = {
        success: false,
        error: { code: error.code || 'ERROR', message: error.message, details: error },
        duration,
        timestamp: new Date().toISOString()
      };
      
      setResponse(responseObj);
      setHistory(prev => [{
        method: selectedMethod,
        params,
        response: responseObj,
        timestamp: new Date().toISOString()
      }, ...prev.slice(0, 49)]);
    } finally {
      setLoading(false);
    }
  };

  const selectMethod = (method) => {
    setSelectedMethod(method);
    setParamsText('{}');
    setResponse(null);
    
    // Pre-fill common params based on method
    if (method === 'sessions.list') {
      setParamsText('{\n  "limit": 10\n}');
    } else if (method === 'sessions.create') {
      setParamsText('{\n  "agentId": "default",\n  "label": "Test Session"\n}');
    } else if (method === 'sessions.send') {
      setParamsText('{\n  "key": "telegram:123456:main",\n  "message": "Hello!"\n}');
    } else if (method === 'chat.send') {
      setParamsText('{\n  "key": "webchat:default:main",\n  "message": "Hello, how are you?"\n}');
    } else if (method === 'sessions.patch') {
      setParamsText('{\n  "key": "webchat:default:main",\n  "thinkingLevel": "high"\n}');
    } else if (method === 'sessions.preview') {
      setParamsText('{\n  "keys": ["webchat:default:main"],\n  "maxChars": 200\n}');
    } else if (method === 'logs.tail') {
      setParamsText('{\n  "limit": 20\n}');
    }
  };

  const filteredCategories = Object.entries(API_CATEGORIES).map(([key, category]) => ({
    key,
    ...category,
    methods: category.methods.filter(m => 
      m.toLowerCase().includes(searchTerm.toLowerCase())
    )
  })).filter(c => c.methods.length > 0);

  if (!connected) {
    return <ConnectionForm onConnect={handleConnect} />;
  }

  const methodDoc = METHOD_DOCS[selectedMethod];

  return (
    <div className="min-vh-100">
      {/* Navbar */}
      <nav className="navbar navbar-dark mb-4">
        <div className="container-fluid">
          <span className="navbar-brand mb-0 h1">
            <i className="bi bi-terminal me-2"></i>
            Gateway API Tester
          </span>
          <div className="d-flex align-items-center">
            <span className="badge bg-light text-dark me-3">
              <span className="status-dot status-connected me-2"></span>
              Connected
            </span>
            <button className="btn btn-outline-light btn-sm" onClick={handleDisconnect}>
              Disconnect
            </button>
          </div>
        </div>
      </nav>

      <div className="container-fluid px-4">
        <div className="row">
          {/* Sidebar - Method List */}
          <div className="col-md-4 col-lg-3 mb-4">
            <div className="card sidebar">
              <div className="card-header">
                <div className="d-flex justify-content-between align-items-center">
                  <span><i className="bi bi-list-ul me-2"></i>API Methods</span>
                  <span className="badge bg-secondary">{Object.values(API_CATEGORIES).flatMap(c => c.methods).length}</span>
                </div>
              </div>
              <div className="card-body p-0">
                <div className="p-3 border-bottom">
                  <input
                    type="text"
                    className="form-control form-control-sm"
                    placeholder="Search methods..."
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                  />
                </div>
                <div className="method-list">
                  {filteredCategories.map(({ key, name, icon, methods }) => (
                    <div key={key} className="mb-3">
                      <div className="category-header px-3 pt-2">
                        <i className={`bi ${icon} me-1`}></i>
                        {name}
                      </div>
                      {methods.map(method => (
                        <div
                          key={method}
                          className={`method-item px-3 py-2 ${selectedMethod === method ? 'selected' : ''}`}
                          onClick={() => selectMethod(method)}
                        >
                          <code className="small">{method}</code>
                        </div>
                      ))}
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>

          {/* Main Content */}
          <div className="col-md-8 col-lg-9">
            {/* Method Panel */}
            <div className="card mb-4">
              <div className="card-header d-flex justify-content-between align-items-center">
                <div>
                  {selectedMethod ? (
                    <>
                      <i className="bi bi-lightning me-2"></i>
                      <code className="text-primary">{selectedMethod}</code>
                      {methodDoc && (
                        <small className="text-muted ms-2">— {methodDoc.desc}</small>
                      )}
                    </>
                  ) : (
                    <span className="text-muted">
                      <i className="bi bi-arrow-left me-2"></i>
                      Select a method from the sidebar
                    </span>
                  )}
                </div>
                {selectedMethod && (
                  <button
                    className="btn btn-primary btn-sm"
                    onClick={handleCallMethod}
                    disabled={loading}
                  >
                    {loading ? (
                      <>
                        <span className="loading-spinner me-2"></span>
                        Calling...
                      </>
                    ) : (
                      <>
                        <i className="bi bi-play me-2"></i>
                        Execute
                      </>
                    )}
                  </button>
                )}
              </div>
              
              {selectedMethod && (
                <div className="card-body">
                  {/* Method Info */}
                  {methodDoc && (
                    <div className="alert alert-info mb-3">
                      <div><strong>Parameters:</strong> <code>{methodDoc.params}</code></div>
                    </div>
                  )}
                  
                  {/* Tabs */}
                  <ul className="nav nav-tabs mb-3">
                    <li className="nav-item">
                      <button
                        className={`nav-link ${activeTab === 'params' ? 'active' : ''}`}
                        onClick={() => setActiveTab('params')}
                      >
                        <i className="bi bi-braces me-1"></i>
                        Parameters
                      </button>
                    </li>
                    <li className="nav-item">
                      <button
                        className={`nav-link ${activeTab === 'response' ? 'active' : ''}`}
                        onClick={() => setActiveTab('response')}
                      >
                        <i className="bi bi-box-arrow-up-right me-1"></i>
                        Response
                      </button>
                    </li>
                    <li className="nav-item">
                      <button
                        className={`nav-link ${activeTab === 'history' ? 'active' : ''}`}
                        onClick={() => setActiveTab('history')}
                      >
                        <i className="bi bi-clock-history me-1"></i>
                        History ({history.length})
                      </button>
                    </li>
                  </ul>

                  {/* Tab Content */}
                  <div className="tab-content">
                    {activeTab === 'params' && (
                      <div>
                        <textarea
                          className="form-control font-monospace"
                          rows={10}
                          value={paramsText}
                          onChange={(e) => setParamsText(e.target.value)}
                          placeholder='{"key": "value"}'
                        />
                        <div className="form-text">
                          Enter JSON parameters for the method call
                        </div>
                      </div>
                    )}

                    {activeTab === 'response' && (
                      <div>
                        {response ? (
                          <div className={`response-panel ${response.success ? 'response-success' : 'response-error'}`}>
                            <div className="d-flex justify-content-between mb-2">
                              <span className={response.success ? 'text-success' : 'text-danger'}>
                                {response.success ? '✓ Success' : '✗ Error'}
                              </span>
                              <span className="text-muted">
                                {response.duration}ms
                              </span>
                            </div>
                            <pre dangerouslySetInnerHTML={{ __html: highlightJson(response.success ? response.data : response.error) }} />
                          </div>
                        ) : (
                          <div className="alert alert-secondary">
                            Click "Execute" to call the method and see the response here
                          </div>
                        )}
                      </div>
                    )}

                    {activeTab === 'history' && (
                      <div>
                        {history.length === 0 ? (
                          <div className="alert alert-secondary">
                            No history yet. Execute some methods to see them here.
                          </div>
                        ) : (
                          <div className="list-group">
                            {history.map((item, idx) => (
                              <div
                                key={idx}
                                className="list-group-item list-group-item-action"
                                onClick={() => {
                                  setSelectedMethod(item.method);
                                  setParamsText(JSON.stringify(item.params, null, 2));
                                  setResponse(item.response);
                                  setActiveTab('response');
                                }}
                              >
                                <div className="d-flex justify-content-between align-items-center">
                                  <div>
                                    <code className="text-primary">{item.method}</code>
                                    <span className={`badge ms-2 ${
                                      item.response.success ? 'bg-success' : 'bg-danger'
                                    }`}>
                                      {item.response.success ? 'OK' : 'ERR'}
                                    </span>
                                  </div>
                                  <div className="text-muted small">
                                    <span>{item.response.duration}ms</span>
                                    <span className="ms-2">{item.timestamp}</span>
                                  </div>
                                </div>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                </div>
              )}
            </div>

            {/* Quick Actions */}
            <div className="card">
              <div className="card-header">
                <i className="bi bi-lightning-fill me-2"></i>
                Quick Actions
              </div>
              <div className="card-body">
                <div className="row g-2">
                  <div className="col-auto">
                    <button
                      className="btn btn-outline-primary btn-sm"
                      onClick={() => selectMethod('health')}
                    >
                      <i className="bi bi-heart-pulse me-1"></i>
                      Health Check
                    </button>
                  </div>
                  <div className="col-auto">
                    <button
                      className="btn btn-outline-primary btn-sm"
                      onClick={() => selectMethod('sessions.list')}
                    >
                      <i className="bi bi-chat-left-text me-1"></i>
                      List Sessions
                    </button>
                  </div>
                  <div className="col-auto">
                    <button
                      className="btn btn-outline-primary btn-sm"
                      onClick={() => selectMethod('channels.status')}
                    >
                      <i className="bi bi-broadcast me-1"></i>
                      Channel Status
                    </button>
                  </div>
                  <div className="col-auto">
                    <button
                      className="btn btn-outline-primary btn-sm"
                      onClick={() => selectMethod('models.list')}
                    >
                      <i className="bi bi-cpu me-1"></i>
                      List Models
                    </button>
                  </div>
                  <div className="col-auto">
                    <button
                      className="btn btn-outline-primary btn-sm"
                      onClick={() => selectMethod('config.get')}
                    >
                      <i className="bi bi-sliders me-1"></i>
                      Get Config
                    </button>
                  </div>
                  <div className="col-auto">
                    <button
                      className="btn btn-outline-primary btn-sm"
                      onClick={() => selectMethod('tools.catalog')}
                    >
                      <i className="bi bi-tools me-1"></i>
                      Tool Catalog
                    </button>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

// Render App
ReactDOM.createRoot(document.getElementById('app')).render(<App />);
