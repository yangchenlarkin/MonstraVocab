#!/bin/bash

# 词汇学习系统 - 跨平台一键启动脚本
# Vocabulary Learning System - Cross-platform One-click Start Script
# 
# 使用方法 / Usage:
#   ./start.sh [选项]
#   
# 选项 / Options:
#   1 - 生产模式 (默认)
#   2 - 开发模式 (自动打开浏览器)
#   3 - 后台模式
#   4 - 调试模式
#   5 - 停止服务器
#   -h, --help - 显示帮助信息
#
# 示例 / Examples:
#   ./start.sh        # 交互式启动
#   ./start.sh 1      # 直接以生产模式启动
#   ./start.sh 3      # 后台模式启动
#   ./start.sh 5      # 停止所有服务器

# 显示帮助信息
show_help() {
    echo "🚀 词汇学习系统启动脚本"
    echo "================================"
    echo ""
    echo "使用方法:"
    echo "  ./start.sh [选项]"
    echo ""
    echo "选项:"
    echo "  1    生产模式 (默认) - 启动后端服务器与MCP服务器"
    echo "  2    开发模式 - 启动服务器与MCP服务器并自动打开浏览器"
    echo "  3    后台模式 - 服务器与MCP服务器在后台运行"
    echo "  4    调试模式 - 启动服务器与MCP服务器并显示详细日志"
    echo "  5    停止服务器 - 停止所有相关进程"
    echo "  -h   显示此帮助信息"
    echo ""
    echo "示例:"
    echo "  ./start.sh        # 交互式启动"
    echo "  ./start.sh 1      # 直接以生产模式启动"
    echo "  ./start.sh 3      # 后台模式启动"
    echo "  ./start.sh 5      # 停止所有服务器"
    echo ""
    echo "项目信息:"
    echo "  - 后端: Node.js + Express"
    echo "  - 前端: 原生HTML/CSS/JavaScript"
    echo "  - 数据: CSV文件存储"
    echo "  - 默认端口: 8964"
    echo ""
}

# 检查帮助参数
if [[ "$1" == "-h" || "$1" == "--help" ]]; then
    show_help
    exit 0
fi

echo "🚀 词汇学习系统启动脚本"
echo "================================"

# 检测操作系统
detect_os() {
    case "$(uname -s)" in
        Darwin*)    OS="macOS";;
        Linux*)     OS="Linux";;
        CYGWIN*|MINGW*|MSYS*) OS="Windows";;
        *)          OS="Unknown";;
    esac
    echo "🖥️  检测到操作系统: $OS"
}

# 检查项目文件完整性
check_project_files() {
    echo "🔍 检查项目文件完整性..."
    
    local required_files=("server.js" "package.json" "public/index.html" "data/wordlist.csv")
    local missing_files=()
    
    for file in "${required_files[@]}"; do
        if [ ! -f "$file" ]; then
            missing_files+=("$file")
        fi
    done
    
    if [ ${#missing_files[@]} -ne 0 ]; then
        echo "❌ 错误: 缺少必要文件:"
        for file in "${missing_files[@]}"; do
            echo "   - $file"
        done
        echo "请确保在项目根目录下运行此脚本，并且所有文件完整"
        exit 1
    fi
    
    echo "✅ 项目文件检查完成"
}

# 默认端口
PORT=8964
SERVER_PID_FILE="server.pid"
MCP_PID_FILE="mcp.pid"
MCP_LOG_FILE="mcp.log"
MCP_ENV_READY=0

# 检查端口是否被占用
check_port() {
    if lsof -Pi :$PORT -sTCP:LISTEN -t >/dev/null 2>&1; then
        echo "⚠️  端口 $PORT 已被占用，尝试使用端口 $((PORT+1))"
        PORT=$((PORT+1))
        check_port
    fi
}

# 检查Node.js是否安装
check_node() {
    if ! command -v node &> /dev/null; then
        echo "❌ Node.js 未安装"
        echo "💡 安装方法:"
        case $OS in
            "macOS")
                echo "   brew install node"
                echo "   或访问: https://nodejs.org/"
                ;;
            "Linux")
                echo "   sudo apt-get install nodejs npm  # Ubuntu/Debian"
                echo "   sudo yum install nodejs npm      # CentOS/RHEL"
                echo "   或访问: https://nodejs.org/"
                ;;
            "Windows")
                echo "   访问: https://nodejs.org/ 下载安装包"
                echo "   或使用 Chocolatey: choco install nodejs"
                ;;
        esac
        exit 1
    fi
    
    local node_version=$(node --version)
    local npm_version=$(npm --version)
    echo "✅ 找到 Node.js $node_version"
    echo "✅ 找到 npm $npm_version"
    
    # 检查Node.js版本是否满足要求
    local required_version="14.0.0"
    local current_version=$(node --version | sed 's/v//')
    
    if ! version_compare "$current_version" "$required_version"; then
        echo "⚠️  警告: Node.js版本过低 (当前: $current_version, 要求: >=$required_version)"
        echo "建议升级到最新版本以获得最佳性能"
    fi
}

# 版本比较函数
version_compare() {
    local version1=$1
    local version2=$2
    
    # 简单的版本比较，适用于大多数情况
    if [ "$(printf '%s\n' "$version2" "$version1" | sort -V | head -n1)" = "$version2" ]; then
        return 0  # version1 >= version2
    else
        return 1  # version1 < version2
    fi
}

# 检查并安装依赖
check_dependencies() {
    echo "📦 检查项目依赖..."
    
    if [ ! -d "node_modules" ]; then
        echo "📥 安装项目依赖..."
        npm install
        if [ $? -ne 0 ]; then
            echo "❌ 依赖安装失败"
            echo "💡 尝试清理缓存后重新安装:"
            echo "   npm cache clean --force"
            echo "   rm -rf node_modules package-lock.json"
            echo "   npm install"
            exit 1
        fi
        echo "✅ 依赖安装完成"
    else
        # 检查依赖是否需要更新
        if [ "package.json" -nt "node_modules" ]; then
            echo "📥 检测到package.json更新，重新安装依赖..."
            npm install
            if [ $? -ne 0 ]; then
                echo "❌ 依赖更新失败"
                exit 1
            fi
            echo "✅ 依赖更新完成"
        else
            echo "✅ 依赖已是最新"
        fi
    fi
    
    # 验证关键依赖
    echo "🔍 验证关键依赖..."
    local required_deps=("express" "cors")
    for dep in "${required_deps[@]}"; do
        if [ ! -d "node_modules/$dep" ]; then
            echo "❌ 缺少关键依赖: $dep"
            echo "尝试重新安装依赖..."
            npm install
            exit 1
        fi
    done
    echo "✅ 关键依赖验证完成"
}

# 准备MCP运行环境
ensure_mcp_environment() {
    if [ "$MCP_ENV_READY" -eq 1 ]; then
        return 0
    fi

    echo "🤖 准备 MCP 运行环境..."

    if ! command -v python3 &> /dev/null; then
        echo "❌ Python3 未安装"
        echo "💡 安装方法:"
        case $OS in
            "macOS")
                echo "   brew install python3"
                ;;
            "Linux")
                echo "   sudo apt-get install python3  # Ubuntu/Debian"
                echo "   sudo yum install python3       # CentOS/RHEL"
                ;;
            "Windows")
                echo "   访问: https://python.org 下载安装包"
                ;;
        esac
        return 1
    fi

    echo "✅ 找到 Python3 $(python3 --version)"

    if [ ! -f "mcp-server.py" ]; then
        echo "❌ 错误: 找不到 mcp-server.py 文件"
        return 1
    fi

    echo "🔍 检查MCP依赖..."
    if ! python3 -c "import mcp" 2>/dev/null; then
        echo "⚠️  MCP库未安装"
        if [ -f "requirements-mcp.txt" ]; then
            echo "📥 正在安装MCP依赖..."
            if ! pip3 install -r requirements-mcp.txt --user; then
                echo "❌ MCP依赖安装失败"
                return 1
            fi
            echo "✅ MCP依赖安装完成"
        else
            echo "💡 请运行以下命令安装MCP依赖:"
            echo "   pip3 install mcp --user"
            return 1
        fi
    fi

    echo "✅ MCP依赖检查完成"
    MCP_ENV_READY=1
    return 0
}

# 等待后端服务器就绪
wait_for_backend_ready() {
    local retries=${1:-20}
    local delay=${2:-1}
    local endpoint="http://localhost:$PORT/api/words"

    for ((i=1; i<=retries; i++)); do
        if curl -s "$endpoint" >/dev/null 2>&1; then
            return 0
        fi
        sleep "$delay"
    done

    echo "❌ 后端服务器未在预期时间内就绪 (检查: $endpoint)"
    return 1
}

# 启动MCP服务器进程
start_mcp_process() {
    local mode=${1:-foreground}
    local log_mode=${2:-file}

    if ! ensure_mcp_environment; then
        return 1
    fi

    export VOCABULARY_API_BASE="http://localhost:$PORT/api"
    export CSV_FILE_PATH="./data/wordlist.csv"

    if [ "$mode" = "background" ]; then
        if [ "$log_mode" = "file" ]; then
            : > "$MCP_LOG_FILE"
            python3 mcp-server.py >> "$MCP_LOG_FILE" 2>&1 &
        else
            python3 mcp-server.py &
        fi
    else
        python3 mcp-server.py &
    fi

    MCP_PID=$!

    if [ "$mode" = "background" ]; then
        echo $MCP_PID > "$MCP_PID_FILE"
        echo "✅ MCP服务器已在后台启动 (PID: $MCP_PID)"
        if [ "$log_mode" = "file" ]; then
            echo "📄 MCP日志: $MCP_LOG_FILE"
        fi
        return 0
    fi

    echo "🚀 MCP服务器已启动 (PID: $MCP_PID)"
    echo "📝 按 Ctrl+C 停止服务器"
    wait "$MCP_PID"
    local exit_code=$?
    MCP_PID=""
    return $exit_code
}

# 清理当前会话中启动的进程
cleanup_tracked_processes() {
    if [ -n "$MCP_PID" ] && kill -0 "$MCP_PID" 2>/dev/null; then
        kill "$MCP_PID" 2>/dev/null
        sleep 1
        kill -9 "$MCP_PID" 2>/dev/null
    fi

    if [ -n "$SERVER_PID" ] && kill -0 "$SERVER_PID" 2>/dev/null; then
        kill "$SERVER_PID" 2>/dev/null
        sleep 1
        kill -9 "$SERVER_PID" 2>/dev/null
    fi

    if [ -f "$SERVER_PID_FILE" ]; then
        local pid=$(cat "$SERVER_PID_FILE")
        if kill -0 "$pid" 2>/dev/null; then
            kill "$pid" 2>/dev/null
            sleep 1
            kill -9 "$pid" 2>/dev/null
        fi
        rm -f "$SERVER_PID_FILE"
    fi

    if [ -f "$MCP_PID_FILE" ]; then
        local pid=$(cat "$MCP_PID_FILE")
        if kill -0 "$pid" 2>/dev/null; then
            kill "$pid" 2>/dev/null
            sleep 1
            kill -9 "$pid" 2>/dev/null
        fi
        rm -f "$MCP_PID_FILE"
    fi
}

# 启动后端服务器
start_backend_server() {
    echo "🚀 启动后端服务器..."
    echo "📡 服务器地址: http://localhost:$PORT"
    echo "📁 静态文件: public/"
    echo "📊 数据文件: data/"
    echo ""
    
    export PORT=$PORT
    node server.js &
    SERVER_PID=$!
    echo $SERVER_PID > "$SERVER_PID_FILE"
    echo "✅ 后端服务器已启动 (PID: $SERVER_PID)"

    if ! wait_for_backend_ready; then
        echo "❌ 后端服务器启动失败"
        cleanup_tracked_processes
        return 1
    fi

    trap cleanup_tracked_processes EXIT INT TERM
    start_mcp_process foreground
    local exit_code=$?
    trap - EXIT INT TERM
    cleanup_tracked_processes
    return $exit_code
}

# 打开浏览器 (跨平台)
open_browser() {
    sleep 3
    echo "🌐 正在打开浏览器..."
    
    local url="http://localhost:$PORT"
    
    case $OS in
        "macOS")
            open "$url"
            ;;
        "Linux")
            if command -v xdg-open &> /dev/null; then
                xdg-open "$url"
            elif command -v gnome-open &> /dev/null; then
                gnome-open "$url"
            else
                echo "请手动打开浏览器访问: $url"
            fi
            ;;
        "Windows")
            if command -v start &> /dev/null; then
                start "$url"
            else
                echo "请手动打开浏览器访问: $url"
            fi
            ;;
        *)
            echo "请手动打开浏览器访问: $url"
            ;;
    esac
}

# 停止现有服务器
stop_existing_server() {
    echo "🔍 检查现有服务器进程..."
    
    # 检查PID文件
    if [ -f "$SERVER_PID_FILE" ]; then
        local pid=$(cat "$SERVER_PID_FILE")
        if kill -0 "$pid" 2>/dev/null; then
            echo "⚠️  发现现有服务器进程 (PID: $pid)，正在停止..."
            kill "$pid"
            sleep 2
            if kill -0 "$pid" 2>/dev/null; then
                echo "强制停止服务器进程..."
                kill -9 "$pid"
            fi
            rm -f "$SERVER_PID_FILE"
            echo "✅ 现有服务器已停止"
        else
            rm -f "$SERVER_PID_FILE"
        fi
    fi
    
    # 检查端口占用
    if command -v lsof &> /dev/null; then
        local pid_on_port=$(lsof -ti:$PORT)
        if [ ! -z "$pid_on_port" ]; then
            echo "⚠️  端口 $PORT 被进程 $pid_on_port 占用，正在停止..."
            kill "$pid_on_port" 2>/dev/null || kill -9 "$pid_on_port" 2>/dev/null
            sleep 1
        fi
    fi
    
    # 通用进程检查
    if command -v pgrep &> /dev/null; then
        local pids=$(pgrep -f "node.*server.js")
        if [ ! -z "$pids" ]; then
            echo "⚠️  发现相关Node.js进程，正在停止..."
            echo "$pids" | xargs kill 2>/dev/null
            sleep 2
        fi
    fi

    if [ -f "$MCP_PID_FILE" ]; then
        local pid=$(cat "$MCP_PID_FILE")
        if kill -0 "$pid" 2>/dev/null; then
            echo "⚠️  发现现有MCP进程 (PID: $pid)，正在停止..."
            kill "$pid" 2>/dev/null
            sleep 2
            kill -9 "$pid" 2>/dev/null
        fi
        rm -f "$MCP_PID_FILE"
    fi

    if command -v pgrep &> /dev/null; then
        local mcp_pids=$(pgrep -f "python3.*mcp-server.py")
        if [ ! -z "$mcp_pids" ]; then
            echo "⚠️  发现相关MCP进程，正在停止..."
            echo "$mcp_pids" | xargs kill 2>/dev/null
            sleep 2
            echo "$mcp_pids" | xargs kill -9 2>/dev/null
        fi
    fi
}

# 开发模式启动
start_dev_mode() {
    echo "🛠️  开发模式启动..."
    echo "📝 文件变化时需要手动重启服务器"
    echo ""
    
    export PORT=$PORT
    node server.js &
    SERVER_PID=$!
    echo $SERVER_PID > "$SERVER_PID_FILE"
    echo "✅ 后端服务器已启动 (PID: $SERVER_PID)"

    if ! wait_for_backend_ready; then
        echo "❌ 后端服务器启动失败"
        cleanup_tracked_processes
        return 1
    fi

    if ! start_mcp_process background console; then
        cleanup_tracked_processes
        return 1
    fi

    open_browser &

    trap cleanup_tracked_processes EXIT INT TERM
    echo "🎯 开发模式运行中 (Node PID: $SERVER_PID, MCP PID: $(cat "$MCP_PID_FILE" 2>/dev/null))"
    echo "📝 按 Enter 键停止服务器..."
    read
    cleanup_tracked_processes
    trap - EXIT INT TERM
    echo "✅ 开发模式已停止"
}

# 健康检查
health_check() {
    echo "🏥 执行系统健康检查..."
    
    # 检查磁盘空间
    local available_space
    if command -v df &> /dev/null; then
        available_space=$(df . | tail -1 | awk '{print $4}')
        if [ "$available_space" -lt 100000 ]; then  # 少于100MB
            echo "⚠️  警告: 磁盘空间不足 (可用: ${available_space}KB)"
        fi
    fi
    
    # 检查内存使用情况
    if command -v free &> /dev/null; then
        local mem_available=$(free -m | awk 'NR==2{printf "%.0f", $7}')
        if [ "$mem_available" -lt 100 ]; then  # 少于100MB
            echo "⚠️  警告: 可用内存不足 (可用: ${mem_available}MB)"
        fi
    fi
    
    echo "✅ 健康检查完成"
}

# 主启动流程
main() {
    echo "🔧 准备启动词汇学习系统..."
    echo ""
    
    # 检测操作系统
    detect_os
    
    # 检查项目文件
    check_project_files
    
    # 检查Node.js
    check_node
    
    # 检查端口
    check_port
    
    # 停止现有服务器
    stop_existing_server
    
    # 检查依赖
    check_dependencies
    
    # 健康检查
    health_check
    
    # 显示启动选项
    echo ""
    echo "请选择启动方式:"
    echo "1) 生产模式 (推荐) - 启动后端服务器与MCP服务器"
    echo "2) 开发模式 - 启动服务器与MCP服务器并自动打开浏览器"
    echo "3) 后台模式 - 服务器与MCP服务器在后台运行"
    echo "4) 调试模式 - 启动服务器与MCP服务器并显示详细日志"
    echo "5) 停止服务器 - 停止所有相关进程"
    echo ""
    
    # 如果有参数，直接使用参数
    if [ $# -eq 1 ]; then
        choice=$1
    else
        read -p "请输入选择 (1-5，默认1): " choice
        choice=${choice:-1}
    fi
    
    case $choice in
        1)
            echo "🚀 生产模式启动..."
            echo "🌐 访问地址: http://localhost:$PORT"
            echo "📝 按 Ctrl+C 停止服务器"
            echo ""
            start_backend_server
            ;;
        2)
            start_dev_mode
            ;;
        3)
            start_background_mode
            ;;
        4)
            start_debug_mode
            ;;
        5)
            stop_all_servers
            ;;
        *)
            echo "❌ 无效选择"
            exit 1
            ;;
    esac
}

# 后台模式启动
start_background_mode() {
    echo "🔄 后台模式启动..."
    
    # 设置端口环境变量并启动服务器
    PORT=$PORT nohup node server.js > server.log 2>&1 &
    SERVER_PID=$!
    
    # 保存PID
    echo $SERVER_PID > "$SERVER_PID_FILE"
    
    # 等待服务器启动
    if wait_for_backend_ready 20 1 && kill -0 $SERVER_PID 2>/dev/null; then
        echo "✅ 服务器已在后台启动 (PID: $SERVER_PID)"
        echo "🌐 访问地址: http://localhost:$PORT"
        echo "📋 日志文件: server.log"
        echo "🛑 停止服务器: ./start.sh 5 或 kill $SERVER_PID"
        echo ""
        
        # 打开浏览器
        open_browser &
        
        echo "💡 提示: 使用 'tail -f server.log' 查看实时日志"

        if start_mcp_process background; then
            echo "🤖 MCP服务器后台运行中 (PID: $(cat "$MCP_PID_FILE"))"
            echo "📄 MCP日志: $MCP_LOG_FILE"
        else
            echo "❌ MCP服务器启动失败"
            cleanup_tracked_processes
            exit 1
        fi
    else
        echo "❌ 服务器启动失败，请检查日志文件: server.log"
        cleanup_tracked_processes
        exit 1
    fi
}

# 调试模式启动
start_debug_mode() {
    echo "🐛 调试模式启动..."
    echo "📝 将显示详细的服务器日志"
    echo "🌐 访问地址: http://localhost:$PORT"
    echo ""
    
    # 设置调试环境变量
    export DEBUG=*
    export NODE_ENV=development
    export PORT=$PORT
    
    node server.js &
    SERVER_PID=$!
    echo $SERVER_PID > "$SERVER_PID_FILE"
    echo "✅ 后端服务器已启动 (PID: $SERVER_PID)"

    if ! wait_for_backend_ready; then
        echo "❌ 后端服务器启动失败"
        cleanup_tracked_processes
        return 1
    fi

    trap cleanup_tracked_processes EXIT INT TERM
    start_mcp_process foreground
    local exit_code=$?
    trap - EXIT INT TERM
    cleanup_tracked_processes
    return $exit_code
}

# 停止所有服务器
stop_all_servers() {
    echo "🛑 停止所有词汇学习系统服务器..."
    
    # 停止PID文件中的进程
    if [ -f "$SERVER_PID_FILE" ]; then
        local pid=$(cat "$SERVER_PID_FILE")
        if kill -0 "$pid" 2>/dev/null; then
            echo "停止服务器进程 (PID: $pid)..."
            kill "$pid"
            sleep 2
            if kill -0 "$pid" 2>/dev/null; then
                kill -9 "$pid"
            fi
        fi
        rm -f "$SERVER_PID_FILE"
    fi
    
    if [ -f "$MCP_PID_FILE" ]; then
        local pid=$(cat "$MCP_PID_FILE")
        if kill -0 "$pid" 2>/dev/null; then
            echo "停止MCP进程 (PID: $pid)..."
            kill "$pid"
            sleep 2
            if kill -0 "$pid" 2>/dev/null; then
                kill -9 "$pid"
            fi
        fi
        rm -f "$MCP_PID_FILE"
    fi

    # 停止所有相关Node.js进程
    if command -v pgrep &> /dev/null; then
        local pids=$(pgrep -f "node.*server.js")
        if [ ! -z "$pids" ]; then
            echo "停止相关Node.js进程: $pids"
            echo "$pids" | xargs kill 2>/dev/null
            sleep 2
            # 强制停止仍在运行的进程
            echo "$pids" | xargs kill -9 2>/dev/null
        fi
    fi

    # 停止所有相关MCP进程
    if command -v pgrep &> /dev/null; then
        local mcp_pids=$(pgrep -f "python3.*mcp-server.py")
        if [ ! -z "$mcp_pids" ]; then
            echo "停止相关MCP进程: $mcp_pids"
            echo "$mcp_pids" | xargs kill 2>/dev/null
            sleep 2
            echo "$mcp_pids" | xargs kill -9 2>/dev/null
        fi
    fi
    
    # 清理日志文件
    if [ -f "server.log" ]; then
        echo "清理日志文件..."
        rm -f server.log
    fi
    
    if [ -f "$MCP_LOG_FILE" ]; then
        echo "清理MCP日志..."
        rm -f "$MCP_LOG_FILE"
    fi
    
    echo "✅ 所有服务器进程已停止"
}

# 执行主函数
main "$@"
