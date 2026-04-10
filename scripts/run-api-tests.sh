#!/bin/bash
# OpenClaw Gateway API 测试运行脚本

set -e

# 颜色定义
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m' # No Color

# 默认配置
GATEWAY_URL="${OPENCLAW_GATEWAY_URL:-ws://localhost:18789}"
AUTH_TOKEN="${OPENCLAW_AUTH_TOKEN:-}"
REPORT_DIR="${REPORT_DIR:-./test-reports}"
FORMAT="${FORMAT:-html}"

echo -e "${BLUE}═══════════════════════════════════════════════════════════${NC}"
echo -e "${BLUE}     OpenClaw Gateway API Tester${NC}"
echo -e "${BLUE}═══════════════════════════════════════════════════════════${NC}"
echo ""

# 显示配置
echo -e "${YELLOW}配置:${NC}"
echo "  Gateway URL: $GATEWAY_URL"
echo "  Auth Token: ${AUTH_TOKEN:+***(已设置)} ${AUTH_TOKEN:+否}"
echo "  报告格式: $FORMAT"
echo ""

# 检查依赖
echo -e "${YELLOW}检查依赖...${NC}"
if ! command -v tsx &> /dev/null; then
    echo -e "${RED}错误: 需要tsx运行器${NC}"
    echo "安装: npm install -g tsx"
    exit 1
fi

# 检查Gateway连接
echo -e "${YELLOW}检查Gateway连接...${NC}"
if ! command -v nc &> /dev/null; then
    echo -e "${YELLOW}警告: nc不可用,跳过端口检查${NC}"
else
    PORT=$(echo $GATEWAY_URL | sed -E 's/.*://' | sed -E 's/\///')
    if ! nc -z localhost $PORT 2>/dev/null; then
        echo -e "${RED}错误: Gateway未运行在 $GATEWAY_URL${NC}"
        echo "请先启动Gateway: pnpm gateway:watch"
        exit 1
    fi
fi
echo -e "${GREEN}✓ Gateway连接正常${NC}"

# 创建报告目录
mkdir -p "$REPORT_DIR"

# 运行测试
echo ""
echo -e "${YELLOW}运行API测试...${NC}"
echo ""

cd "$(dirname "$0")/../test/gateway-api-test"

# 根据格式选择输出
TIMESTAMP=$(date +%Y%m%d_%H%M%S)
OUTPUT_FILE="$REPORT_DIR/test_results_$TIMESTAMP.json"

if [ -n "$AUTH_TOKEN" ]; then
    tsx gateway-api-tester.ts "$GATEWAY_URL" "$AUTH_TOKEN" 2>&1 | tee "$REPORT_DIR/test_output_$TIMESTAMP.txt"
else
    tsx gateway-api-tester.ts "$GATEWAY_URL" 2>&1 | tee "$REPORT_DIR/test_output_$TIMESTAMP.txt"
fi

TEST_EXIT_CODE=${PIPESTATUS[0]}

# 生成报告
echo ""
echo -e "${YELLOW}生成报告...${NC}"

if [ "$FORMAT" = "html" ] || [ "$FORMAT" = "all" ]; then
    REPORT_HTML="$REPORT_DIR/report_$TIMESTAMP.html"
    cat > "$REPORT_HTML" << 'HTMLEOF'
<!DOCTYPE html>
<html>
<head>
    <meta charset="UTF-8">
    <title>OpenClaw API Test Results</title>
    <style>
        body { font-family: system-ui; padding: 20px; background: #f5f5f5; }
        .container { max-width: 1200px; margin: 0 auto; }
        .summary { background: white; padding: 20px; border-radius: 8px; margin-bottom: 20px; }
        .summary h1 { margin: 0 0 20px 0; }
        .stats { display: flex; gap: 20px; }
        .stat { flex: 1; padding: 20px; background: #f0f0f0; border-radius: 8px; text-align: center; }
        .stat h2 { margin: 0; font-size: 2em; }
        .stat p { margin: 5px 0 0 0; color: #666; }
        .passed { background: #d4edda; }
        .failed { background: #f8d7da; }
        .output { background: #1e1e1e; color: #d4d4d4; padding: 20px; border-radius: 8px; overflow-x: auto; }
        pre { margin: 0; white-space: pre-wrap; }
        .timestamp { color: #888; font-size: 0.9em; }
    </style>
</head>
<body>
    <div class="container">
        <div class="summary">
            <h1>🧪 OpenClaw Gateway API Test Results</h1>
            <p class="timestamp">Generated: TIMESTAMP_PLACEHOLDER</p>
            <div class="stats">
                <div class="stat">
                    <h2>RUN</h2>
                    <p>Total Tests</p>
                </div>
                <div class="stat passed">
                    <h2>PASS</h2>
                    <p>Passed</p>
                </div>
                <div class="stat failed">
                    <h2>FAIL</h2>
                    <p>Failed</p>
                </div>
            </div>
        </div>
        <div class="output">
            <pre>OUTPUT_PLACEHOLDER</pre>
        </div>
    </div>
</body>
</html>
HTMLEOF
    
    # 替换占位符
    sed -i "s/TIMESTAMP_PLACEHOLDER/$(date '+%Y-%m-%d %H:%M:%S')/g" "$REPORT_HTML"
    sed -i "s/OUTPUT_PLACEHOLDER/$(cat "$REPORT_DIR/test_output_$TIMESTAMP.txt" | sed 's/</<\\/g' | sed 's/>/&>/g' | tr '\n' ' ')/g" "$REPORT_HTML"
    
    echo -e "${GREEN}✓ HTML报告: $REPORT_HTML${NC}"
fi

# 总结
echo ""
echo -e "${BLUE}═══════════════════════════════════════════════════════════${NC}"
if [ $TEST_EXIT_CODE -eq 0 ]; then
    echo -e "${GREEN}✓ 所有测试通过!${NC}"
else
    echo -e "${RED}✗ 部分测试失败 (退出码: $TEST_EXIT_CODE)${NC}"
fi
echo -e "${BLUE}═══════════════════════════════════════════════════════════${NC}"

echo ""
echo "报告输出目录: $REPORT_DIR"
ls -la "$REPORT_DIR"/*"$TIMESTAMP"*

exit $TEST_EXIT_CODE
