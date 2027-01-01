# 绮影 · 立绘工坊 1.2.0

Windows 离线立绘编辑器。双击 `app/立绘工坊.exe`（需要 Edge），也可直接打开 `app/index.html`。选角色 → 动作 → 表情 → 微调 → 导出透明 PNG。草稿存于浏览器，切换目录后不自动迁移。

- `app/`：可运行程序及 HTML、CSS、JS 源码。`engine.js` 管理部件互斥与合成，`patches.js` 和 `witch.js` 处理分区，`gallery.js` 和 `moods.js` 分别为剧情与自由预设。内置素材已生成，未包含完整游戏或解包环境。
- `tools/Launcher.cs`：启动器源码。`tools/payload.json` 为入库时的 70 个发行文件 SHA-256 基线。
- 打包：Windows 上使用 Python 3.12 和 Pillow，执行 `python -X utf8 tools/build.py`。构建输出位于 `tools/build-*/`。发布新版本时更新版本号与 ProductCode，保留 UpgradeCode。
- 测试：安装 Node.js、Edge 和 `playwright-core` 后，在仓库根目录用 PowerShell 执行 `node tests/installed.cjs (Resolve-Path app).Path`。
- [开发日志](CHANGELOG.md) · 自定义图片、构建产物和依赖不入库。内置游戏美术权利归原权利人，未经授权请勿公开上传或分发。
