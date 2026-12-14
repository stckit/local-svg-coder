# Local SVG Coder

在浏览器中编辑、预览和导出 SVG。源码编辑器支持补全和格式化，预览支持选择和调整图形。AI 助手使用你自己添加的模型 API。

## 系统要求

需要 macOS 或 Windows，以及 Node.js 22.13 以上的 22.x 版本或 Node.js 24 及以上版本。首次安装依赖需要联网。请先从 [Node.js 官网](https://nodejs.org/) 安装 Node.js 和 npm。

## macOS 部署与启动

1. 下载并解压项目，或克隆 GitHub 仓库。
2. 打开项目文件夹，双击 **部署-Mac.command**，等待依赖安装与构建完成。
3. 双击 **启动-Mac.command**，在终端窗口查看实际地址，例如 `http://127.0.0.1:43782`，并用浏览器打开。
4. 使用时保持终端窗口打开。按 Control-C 可停止服务并释放端口。

如果 macOS 阻止打开下载的脚本，可以右键点击脚本并选择 **打开**。也可以在终端进入项目目录后执行：

```sh
./部署-Mac.command
./启动-Mac.command
```

## Windows 部署与启动

1. 下载并解压项目，或克隆 GitHub 仓库。
2. 打开项目文件夹，双击 **部署-Windows.bat**，等待依赖安装与构建完成。
3. 双击 **启动-Windows.bat**，在命令窗口查看实际地址，例如 `http://127.0.0.1:43782`，并用浏览器打开。
4. 使用时保持命令窗口打开。按 Ctrl+C 可停止服务并释放端口。

也可以在项目目录下的 PowerShell 中使用现有脚本：

```powershell
.\deploy.ps1
.\start.ps1
```

## 端口与开发

启动脚本默认从 41000–49000 中选择当前空闲的随机端口，服务启动后会打印实际地址。服务只监听本机回环地址。首次启动时，如果缺少依赖或构建产物，平台启动脚本会自动执行部署。

需要固定端口时，在 macOS 终端中运行 `EDITSVG_PORT=4180 npm start`。在 Windows 命令提示符中先运行 `set EDITSVG_PORT=4180`，再运行 `npm start`。

项目根目录的 `npm run deploy` 用于安装依赖并构建，`npm run dev` 启动带热更新的开发服务器，`npm run check` 检查类型，`npm test` 运行测试。修改源码后，可重新部署以更新生产构建。

## 添加模型

点击 **模型设置 → 添加模型**，填写配置名称、API 协议、API 基础地址、模型 ID 和所需的密钥。保存后可点 **测试连接**。模型 ID 填服务端实际提供的 ID。

| 服务 | API 协议 | API 基础地址示例 |
| --- | --- | --- |
| 本机 Ollama | OpenAI 兼容 Chat Completions | `http://127.0.0.1:11434/v1` |
| 本机 LM Studio | OpenAI 兼容 Chat Completions | `http://127.0.0.1:1234/v1` |
| OpenAI | OpenAI 兼容 Chat Completions | `https://api.openai.com/v1` |
| Anthropic | Anthropic Messages | `https://api.anthropic.com/v1` |

按服务要求填写基础路径（例如 `/v1`）。后端会按协议追加 `/chat/completions` 或 `/messages`。本机服务允许匿名访问时，密钥可以留空。修改现有配置的地址或协议时需要重新输入密钥。

发出编辑指令前，勾选 **同时发送当前 SVG 源码** 可以让模型看到当前文档。模型返回有效 SVG 后可查看差异，点击 **应用修改** 才会写入编辑器，也可撤销。

## SVG 导入与 AI 看图临摹

点击顶部 **导入** 可打开 SVG 文件。图片从 AI 助手底部、发送按钮旁的 **添加参考图** 选择，支持 PNG、JPEG、WebP、BMP、AVIF。选择后可查看缩略图、更换或移除，配置模型前也可先选图。

AI 看图临摹需要在模型设置中勾选 **支持图像输入**，然后在 AI 助手中 **添加参考图**、填写临摹要求并发送。支持 OpenAI 兼容 Chat Completions 和 Anthropic Messages 的图像消息。浏览器将参考图转换为最长边不超过 1536 像素、大小不超过 2 MiB 的 PNG。实际模型须支持视觉输入。返回有效 SVG 后，可查看差异并 **应用修改**。

应用带参考图的 AI 临摹结果后，实时预览会显示 **原图** 和 **SVG** 的显隐开关与独立透明度滑杆。两层共用缩放和滚动区域。原图按完整画幅居中适配 SVG，模型输出保持原图比例时可直接对齐比较。

参考图保留在当前页面内存中，刷新、新建或导入另一个文档时清除。SVG 草稿继续保存到浏览器。

## 数据保存在何处

- 当前草稿保存在此浏览器的 `localStorage`。长期保存请使用 **导出 → SVG 文件**。切换浏览器、浏览器配置、地址或端口会使用另一份浏览器存储。
- 模型配置及 API 密钥以明文保存在本机 `.local/providers.json`，该目录已被 Git 忽略。可用绝对路径设置 `EDITSVG_DATA_DIR`，把配置保存到项目目录之外。模型列表接口只返回是否设置了密钥。
- 点击 **发送** 后，指令由本地后端送往当前模型地址。SVG 源码默认关闭，仅在勾选时附上。测试连接发送固定短句。选择非本机 API 时，相应请求会离开本机。
- 工作台限制页面加载外部资源。依赖远程图片、字体或样式的 SVG 需要先把资源嵌入文件，才能在本机预览和栅格化导出中显示。直接导出 SVG 文件会保存编辑器中的原始源码。

## 目录

| 路径 | 内容 |
| --- | --- |
| `frontend/src/components/` | 编辑器、预览、选区及导出 |
| `frontend/src/features/workspace/` | 工作区、草稿及差异确认 |
| `frontend/src/features/models/` | 模型设置和 AI 助手 |
| `frontend/src/lib/` | SVG 和编辑器工具及单元测试 |
| `backend/src/` | 本地 HTTP 服务、模型配置及协议适配 |
| `scripts/` | 随机端口、启动和部署脚本 |
| `部署-Mac.command`、`启动-Mac.command` | macOS 部署与启动入口 |
| `部署-Windows.bat`、`启动-Windows.bat` | Windows 部署与启动入口 |
| `backend/test/` | 本地 API 集成测试 |
| `tools/convert-schema/` | 上游保留的 SVG 补全数据转换器，需要独立准备 XSD 和 .NET |

`npm run check` 检查前端类型，`npm test` 运行前后端测试。

## 项目来源与许可

Local SVG Coder（`local-svg-coder`）基于 Nikolay Belykh 的 [nbelyh/editsvgcode](https://github.com/nbelyh/editsvgcode) 开发。上游代码和 stckit 对本项目的修改均采用 MIT 许可证。分发本软件的副本或实质性部分时，请保留 [LICENSE](LICENSE) 中的版权声明和许可声明。
