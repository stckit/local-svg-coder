#!/usr/bin/env bash
set -euo pipefail

project_root="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
cd "$project_root"

if [[ ! -d node_modules ]]; then
  echo "未检测到依赖，正在运行 npm ci。"
  npm ci
fi

if [[ ! -f frontend/dist/index.html ]]; then
  echo "未检测到生产构建，正在运行 npm run build。"
  npm run build
fi

exec npm start
