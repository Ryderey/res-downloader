# res-downloader（Win7 兼容版）

> 本仓库为 [putyy/res-downloader](https://github.com/putyy/res-downloader)（爱享素材下载器）的 fork，当前分支 `feature/auto-mp3` **专为 Windows 7 打包**，并增加了"视频下载后自动转 MP3"功能。

🎯 基于 [electron-vite-vue](https://github.com/electron-vite/electron-vite-vue.git)
📦 操作简单、可获取不同类型的资源
🖥️ **支持 Windows 7（SP1 及以上）、Win10、Win11（仅 x64）**
🌐 支持视频、音频、图片、m3u8、直播流等常见网络资源拦截
💪 支持微信视频号、小程序、抖音、快手、小红书、酷狗音乐、qq音乐等网络资源下载
🎵 支持勾选"下载视频后自动转MP3(删除原视频)"，下载完成后自动调用随包 ffmpeg 转换

## 与上游的差异

| 项目 | 上游 | 本分支 |
|---|---|---|
| Electron 版本 | ^26（仅 Win10+） | **^22.3.27（官方最后支持 Win7/8.1 的版本）** |
| 系统支持 | Win10、Win11、Mac、Linux | **Windows 7 SP1+**、Win10、Win11（x64） |
| MP3 转换 | 无 | 工具栏勾选后，下载完成自动转 MP3 并删除原 mp4 |
| ffmpeg | 无 | 随包分发 ffmpeg 4.4（本身兼容 Win7） |

主程序检测到 Win7（内核版本 6.1）会自动禁用硬件加速，保证兼容性。

## 使用方法

> 0. 安装时**一定要同意安装证书文件**！
> 1. 打开本软件
> 2. 软件首页选择要获取的资源类型（默认选中的视频）
> 3. 打开要捕获的源，如：视频号、网页、小程序等等
> 4. 返回软件首页即可看到资源列表
> 5. 如需提取音频，勾选工具栏"下载视频后自动转MP3(删除原视频)"，下载完成后自动转换；转换失败会保留原 mp4 不阻塞流程

## 打包指南（重点）

### 环境要求

- Windows（x64）
- Node.js 16+（建议 16/18，与 electron 22 匹配）
- npm

### 打包步骤

```sh
# 1. 克隆并切换到本分支
git clone https://github.com/Ryderey/res-downloader
cd res-downloader
git checkout feature/auto-mp3

# 2. 放置 ffmpeg（必需）
#    由于 ffmpeg.exe 体积超过 GitHub 单文件 100MB 限制，已被 .gitignore 排除，不随代码分发。
#    请自行准备 Win7 兼容的 ffmpeg（推荐 4.x，需包含 libmp3lame 编码器），拷贝到：
#      electron\res\win\ffmpeg\ffmpeg.exe
#    electron-builder 会通过 extraResources 将该目录整体打入安装包，无需其他配置。

# 3. 安装依赖（国内网络建议设置 electron 下载镜像，否则可能超时）
$env:ELECTRON_MIRROR="https://npmmirror.com/mirrors/electron/"
npm install

# 4. 打包（同样建议设置 electron-builder 二进制镜像）
$env:ELECTRON_BUILDER_BINARIES_MIRROR="https://npmmirror.com/mirrors/electron-builder-binaries/"
npm run build
```

> 上面两条 `$env:` 是 PowerShell 语法；cmd 下请改用 `set ELECTRON_MIRROR=...`。

### 产物位置

```
release\2.2.0\res-downloader_2.2.0.exe      # NSIS 安装包（约 107MB）
release\2.2.0\win-unpacked\                 # 免安装绿色目录
```

安装后 ffmpeg 位于 `<安装目录>\resources\electron\res\win\ffmpeg\ffmpeg.exe`，程序通过 `process.resourcesPath` 自动定位，无需手动配置。

### 为什么必须用 Electron 22

Electron 官方自 23 起不再支持 Windows 7/8/8.1，**22.x 是最后支持 Win7 的版本**（Chromium 108）。请勿升级 `package.json` 中的 `electron` 版本，否则产物将无法在 Win7 上运行。本分支代码未使用任何 Electron 23+ 专属 API，降级零代码改动。

### 自动转 MP3 的实现

- 前端：`src/views/Index.vue` 工具栏勾选开关，localStorage 持久化，单下载/批量下载均传递 `auto_mp3` 参数
- 主进程：`electron/main/ipc.ts` 的 `convertToMp3()`，下载完成后执行
  `ffmpeg -y -i <mp4> -vn -acodec libmp3lame -q:a 2 <mp3>`，成功后删除原 mp4 并回传 mp3 路径；失败则保留原视频

## 常见问题

下载慢、大视频下载失败
> 已内置 aria2 下载器；也可使用 [Neat Download Manager](https://www.neatdownloadmanager.com/index.php/en/)、[Motrix](https://motrix.app/download) 等工具加速

打开本软件，无法正常拦截获取
> 检查系统代理是否正确设置，代理地址：127.0.0.1，端口：8899

关闭软件后无法正常上网
> 手动关闭系统代理设置

## 免责声明

本软件用于学习研究使用，若因使用本软件造成的一切法律责任均与本人无关！
