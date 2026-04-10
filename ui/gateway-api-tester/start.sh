#!/bin/bash
# OpenClaw Gateway API Tester Launcher

echo "🚀 OpenClaw Gateway API Tester"
echo "═══════════════════════════════"

# 检查Gateway是否运行
if ! lsof -i :18789 > /dev/null 2>&1; then
    echo "⚠️  Gateway未运行在端口18789"
    echo "请先启动Gateway: openclaw gateway run"
    exit 1
fi

# 从openclaw.json获取Gateway Token
GATEWAY_TOKEN=$(cat ~/.openclaw/openclaw.json 2>/dev/null | grep -o '"token": "[^"]*"' | head -1 | cut -d'"' -f4)

if [ -z "$GATEWAY_TOKEN" ]; then
    echo "❌ 无法获取Gateway Token"
    echo "请确保OpenClaw已运行并完成初始配置"
    exit 1
fi

echo "✅ Gateway Token获取成功: ${GATEWAY_TOKEN:0:20}..."
echo "🔗 启动本地服务器..."

cd "$(dirname "$0")"

# 停止旧服务器
pkill -f "python3 -m http.server 8899" 2>/dev/null || true
sleep 1

# 启动HTTP服务器
python3 -m http.server 8899 > /dev/null 2>&1 &
SERVER_PID=$!

sleep 2

# 在浏览器中打开
open "http://localhost:8899?token=${GATEWAY_TOKEN}"

echo ""
echo "═══════════════════════════════"
echo "📍 已在浏览器打开: http://localhost:8899"
echo "💡 Token已自动填入"
echo ""
echo "🔧 使用说明:"
echo "   1. 点击 Connect 连接Gateway"
echo "   2. 选择API方法并点击 Execute"
echo "   3. 查看响应结果"
echo ""
echo "按 Ctrl+C 停止服务器"
echo "═══════════════════════════════"

# 等待
wait $SERVER_PID
