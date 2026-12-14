#!/bin/bash
set -u

PROJECT_DIR="$(cd "$(dirname "$0")" && pwd)"
cd "$PROJECT_DIR" || exit 1

if ! command -v node >/dev/null 2>&1 || ! command -v npm >/dev/null 2>&1; then
  echo "未找到 Node.js 或 npm。请先安装 Node.js 22.13+ 或 24+，再重新运行此脚本。"
  read -r -p "按回车键关闭窗口。"
  exit 1
fi

npm run deploy
RESULT=$?
if [ "$RESULT" -eq 0 ]; then
  echo
echo "部署完成。之后双击“启动-Mac.command”即可运行。"
else
  echo
echo "部署失败，错误代码：$RESULT"
fi
read -r -p "按回车键关闭窗口。"
exit "$RESULT"
