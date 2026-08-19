<div align="center">

<a href="https://github.com/putyy/res-downloader"><img src="build/appicon.png" width="120"/></a>
<h1>res-downloader（爱享素材下载器）</h1>

</div>

> 一款基于 **Go + [Wails v2](https://wails.io)** 的跨平台资源嗅探下载工具：通过本地 MITM 代理（端口 `8899`）捕获网络资源，筛选后提供预览、下载、解密等能力。支持视频号、小程序、抖音、快手、小红书、酷狗音乐、QQ音乐等平台。

本 README 面向开发者，重点说明：**网页端（前端）构建、测试、应用打包**的完整流程。使用说明与常见问题请参考 [在线文档](https://res.putyy.com/)。

---

## 🧰 技术栈

| 层 | 技术 |
|---|---|
| 桌面框架 | Wails v2（Go 后端 + WebView 前端） |
| 后端 | Go ≥ 1.22、elazarl/goproxy（MITM 代理）、zerolog |
| 前端 | Vue 3 + TypeScript + Vite + Pinia + Naive UI + Tailwind CSS |

## 📋 环境要求

| 依赖 | 版本要求 | 说明 |
|---|---|---|
| Go | ≥ 1.22 | 见 [go.mod](./go.mod) |
| Node.js | ≥ 18（推荐 22.x） | 前端构建 |
| Wails CLI | v2，与 [go.mod](./go.mod) 中 wails 版本一致 | `go install github.com/wailsapp/wails/v2/cmd/wails@v2.12.0` |
| WebView2 | Windows 10/11 默认内置 | Linux 需 `libwebkit2gtk-4.0-dev`；macOS 使用系统 WebView |

> 国内网络建议先设置 Go 模块代理：
> ```bash
> go env -w GOPROXY=https://goproxy.cn,direct
> ```

---

## 🌐 网页端（前端）构建

前端代码位于 [frontend/](./frontend/)，所有 npm 命令都必须在 `frontend` 目录下执行。

```bash
cd frontend

# 1. 安装依赖
npm install

# 2. 启动前端开发服务器（仅页面，不含 Go 后端绑定）
npm run dev          # vite，默认 http://localhost:5173

# 3. 生产构建 = TypeScript 类型检查 + vite 打包
npm run build        # vue-tsc --noEmit && vite build，产物输出到 frontend/dist

# 4. 本地预览构建产物
npm run preview
```

要点：

- `npm run build` 会先执行 `vue-tsc --noEmit` 类型检查，**类型错误会直接阻断构建**，可作为前端门禁。
- 组件自动导入由 `unplugin-vue-components`（NaiveUiResolver）完成，声明写入 `frontend/components.d.ts`；若 vue-tsc 报某 naive-ui 组件未定义，在组件内显式 `import` 即可。
- 使用 `wails dev` / `wails build` 时，Wails 会按 [wails.json](./wails.json) 中的 `frontend:install` / `frontend:build` 自动执行上述命令，无需手动构建。

---

## 🧪 开发调试与测试

### 全链路开发调试（推荐）

```bash
# 必须在项目根目录（wails.json 所在目录）执行
wails dev
```

`wails dev` 会依次完成：前端依赖安装 → 启动 vite 热更新 → 编译 Go 后端 → 启动桌面窗口。同时提供：

| 入口 | 地址 | 用途 |
|---|---|---|
| 桌面窗口 | — | 正常使用入口 |
| Wails 浏览器开发入口 | `http://localhost:34115` | 浏览器中调用全部 Go 绑定方法、接收事件，便于自动化验证 |
| vite 前端 | `http://localhost:5173` | 纯页面热更新（无后端绑定） |
| 本地代理 | `127.0.0.1:8899` | 应用启动后常驻，嗅探流量入口 |

### 编译与静态检查

```bash
# Go 端编译检查
go build ./...
go vet ./...

# 前端类型检查 + 构建
cd frontend && npm run build
```

### 功能回归清单

启动 `wails dev` 后按以下步骤手工回归（嗅探 HTTPS 资源需先安装并信任代理证书，界面上点击"开启抓取"会引导安装）：

1. **嗅探入库**：点击"开启抓取"，将浏览器/客户端代理指向 `127.0.0.1:8899`，访问含媒体资源的页面，资源应实时出现在表格（后端经 `newResources` 事件推送）。
2. **下载进度**：点击行内下载按钮，状态应从进度百分比推进到"完成"并写入保存路径。
3. **排队与出队**：勾选多行"批量下载"，超出并发数（设置项 DownNumber）的任务进入排队，完成一个自动出队一个。
4. **取消**：下载中/排队中的任务经"取消下载"后应回到"就绪"。
5. **清空 / 导入 / 导出**：清空列表、批量导入（每行一个 JSON）、批量导出（落盘 txt）均应正常。
6. **收尾**：测试结束点击"关闭抓取"以还原系统代理设置。

---

## 📦 打包应用

在项目根目录执行：

```bash
# 当前平台打包，产物位于 build/bin/
wails build

# 指定输出文件名
wails build -o res-downloader-x.x.x.exe

# 交叉编译到目标平台
wails build -platform windows/amd64
wails build -platform darwin/universal
wails build -platform linux/amd64

# Windows 生成 NSIS 安装包
wails build -platform windows/amd64 -nsis
```

要点：

- 版本号维护在 [wails.json](./wails.json) 的 `info.productVersion` 与 [main.go](./main.go) 中，发版前同步修改。
- 打包时 Wails 自动执行前端生产构建并内嵌 `frontend/dist` 产物，最终为单文件可执行程序。
- **macOS**：产物为 `.app`，分发前需自行完成代码签名与公证；`darwin/universal` 同时包含 Intel 与 Apple Silicon。
- **Linux**：构建机需安装 `libwebkit2gtk-4.0-dev` 等系统依赖。
- **交叉编译**：Go 层可交叉编译，但涉及 cgo 的目标平台建议在对应系统或 CI（如 GitHub Actions）上构建，避免本地工具链缺失。
- 附加选项：`-clean`（清理缓存构建）、`-upx`（压缩体积，可选）、`-race`（仅调试）。

---

## 🗂️ 目录结构速览

```
├── core/                # Go 后端：代理、下载、存储、插件、HTTP 服务
│   ├── plugins/         # 平台插件（默认规则 + qq.com 特化）
│   └── shared/          # 插件共享类型与工具
├── frontend/            # Vue 3 前端（npm 工程）
│   ├── src/views/index.vue            # 资源列表主页（状态与流程接线）
│   ├── src/views/index/               # useDownloadQueue / useResourceColumns 组合式函数
│   ├── src/components/index/          # IndexToolbar 等页面级组件
│   └── src/stores/                    # Pinia store（含事件监听）
├── build/               # wails 打包产物与图标资源
├── docs/                # 在线文档源
├── wails.json           # Wails 配置（版本号、前端构建命令）
└── main.go              # 应用入口
```

## ❓ 常见问题

- **`wails dev` 报找不到 wails.json**：必须在项目根目录执行，不能在 `frontend/` 下。
- **Go 依赖拉取超时**：设置 `GOPROXY`（见上文环境要求）。
- **嗅探不到 HTTPS 资源**：确认已安装并信任代理 CA 证书，且系统代理指向 `127.0.0.1:8899`。
- **关闭应用后无法上网**：应用异常退出可能残留系统代理，手动关闭系统代理设置即可。

---

## ⚠️ 免责声明

> 本软件仅供学习与研究用途，禁止用于任何商业或违法用途。如因此产生的任何法律责任，概与作者无关。

## 📄 License

详见 [LICENSE](./LICENSE)。提交代码前请阅读 [Contributing Guide](./CONTRIBUTING.md)。
