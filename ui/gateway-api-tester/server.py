#!/usr/bin/env python3
"""
OpenClaw Gateway API Tester - Local Server
Serves static files + provides /api/token endpoint to auto-fill auth token.
"""
import http.server
import json
import os
import sys

PORT = int(sys.argv[1]) if len(sys.argv) > 1 else 3456
STATE_DIR = os.path.expanduser(os.environ.get('OPENCLAW_STATE_DIR', '~/.openclaw'))

class Handler(http.server.SimpleHTTPRequestHandler):
    def do_GET(self):
        if self.path == '/api/token':
            self.send_token()
        elif self.path == '/api/identity':
            self.send_identity()
        else:
            super().do_GET()

    def send_token(self):
        result = {'token': '', 'deviceToken': '', 'deviceId': ''}
        # 1. Gateway auth token from config
        try:
            cfg_file = os.path.join(STATE_DIR, 'openclaw.json')
            with open(cfg_file) as f:
                cfg = json.load(f)
            result['token'] = cfg.get('gateway', {}).get('auth', {}).get('token', '')
        except Exception:
            pass
        # 2. Device token + deviceId from device-auth.json
        try:
            auth_file = os.path.join(STATE_DIR, 'identity', 'device-auth.json')
            with open(auth_file) as f:
                data = json.load(f)
            result['deviceToken'] = data.get('tokens', {}).get('operator', {}).get('token', '')
            result['deviceId'] = data.get('deviceId', '')
        except Exception:
            pass
        self.send_json(result)

    def send_identity(self):
        id_file = os.path.join(STATE_DIR, 'identity', 'device.json')
        try:
            with open(id_file) as f:
                data = json.load(f)
            self.send_json({
                'deviceId': data.get('deviceId', ''),
                'hasKeys': bool(data.get('publicKeyPem'))
            })
        except Exception as e:
            self.send_json({'deviceId': '', 'error': str(e)})

    def send_json(self, obj):
        body = json.dumps(obj).encode()
        self.send_response(200)
        self.send_header('Content-Type', 'application/json')
        self.send_header('Content-Length', len(body))
        self.send_header('Access-Control-Allow-Origin', '*')
        self.end_headers()
        self.wfile.write(body)

    def log_message(self, fmt, *args):
        # quieter logs
        if '/api/' in (args[0] if args else ''):
            return
        super().log_message(fmt, *args)

if __name__ == '__main__':
    os.chdir(os.path.dirname(os.path.abspath(__file__)))
    print(f'🚀 Gateway API Tester server on http://localhost:{PORT}')
    print(f'   State dir: {STATE_DIR}')
    http.server.HTTPServer(('', PORT), Handler).serve_forever()
