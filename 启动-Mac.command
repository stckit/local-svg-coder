#!/bin/bash
set -u

PROJECT_DIR="$(cd "$(dirname "$0")" && pwd)"
cd "$PROJECT_DIR" || exit 1

if ! command -v node >/dev/null 2>&1 || ! command -v npm >/dev/null 2>&1; then
  echo "未找到 Node.js 或 npm。请先安装 Node.js 22.13+ 或 24+。"
  read -r -p "按回车键关闭窗口。"
  exit 1
fi

if [ ! -d node_modules ] || [ ! -f frontend/dist/index.html ]; then
  echo "首次启动需要安装依赖并构建项目。"
  npm run deploy || {
    echo "准备失败，请查看上方错误信息。"
    read -r -p "按回车键关闭窗口。"
    exit 1
  }
fi

npm start
RESULT=$?
echo
if [ "$RESULT" -ne 0 ]; then
  echo "服务已退出，错误代码：$RESULT"
fi
read -r -p "按回车键关闭窗口。"
exit "$RESULT"
