# Obsidian 皮肤切换（Skin Switcher）

[English](./README.md) | **简体中文**

[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](./LICENSE)
[![Obsidian](https://img.shields.io/badge/Obsidian-1.4.0%2B-7c3aed.svg)](https://obsidian.md)
[![Dependencies](https://img.shields.io/badge/Runtime%20Dependencies-0-16a34a.svg)](#本地开发与构建)

**Skin Switcher** 为 Obsidian 提供 **6 套视觉设计师打造的艺术界面皮肤**、**53 套精选配色方案**、实时自选调色盘、View Transition 切换笔记转场、动态天气画布与交互式工作区小装置——完全自包含，停用后自动无损恢复你原本使用的主题。

![六套浅色艺术皮肤一键切换演示](https://raw.githubusercontent.com/riliqueli/obsidian-skin-switcher/main/docs/demos/01-hero-six-light-skins.gif)

> **配套插件推荐：** 与 **[Art Pomodoro（艺术番茄钟）](https://github.com/riliqueli/obsidian-art-pomodoro)** 天然联动——番茄钟的进度图形、置顶悬浮窗与 Web Audio 合成提示音会自动跟随当前激活的皮肤切换外观与音色。

---

## 六套艺术皮肤一览

| 皮肤 | 视觉风格 | 专属装置与动态体验 | 内置配色数 |
| :--- | :--- | :--- | :---: |
| **毛玻璃** | 轻盈磨砂玻璃、随笔记流动的柔光壁纸、深色平涂色点缀 | 全屏**动态天气**（晴 / 细雨 / 暴雨 / 霜雪 / 盛夏）、鼠标跟随柔光、壁纸柔光流动 | 9（含 3 款深色） |
| **现代潮酷** | 高饱和平面波普、粗黑描边、随笔记随机切换的点阵侧栏 | 可拖拽右下角 **ASCII 小游戏**、笔记留白随机贴纸、勾选任务表情喷发特效 | 8 |
| **国际主义复古** | 瑞士平面网格、秩序构成美学、强对比版式 | 全屏**坐标参考线**、顶部可点击切换构成的**笔记信息条**、右下角动态几何构成画 | 9 |
| **侘寂纸境** | 东方留白美学、和纸肌理、克制朱砂点缀 | 4 种随机和纸纹、町屋 / 山水 / 器物线稿、圆窗朱日墨环、圆相与朱印勾选动效 | 9 |
| **噪点街机** | 复古点阵像素风、阅读区 + 图形栏分栏排版 | 可点击改数值的 **RPG 像素道具栏**（HP / 金币 / 等级 / 关卡）、点阵放映机与游戏梗滚动条 | 9 |
| **以太圣所** | 哥特圆拱廊柱、玫瑰花窗、星盘轨道几何 | 镂空透明圆拱廊柱顶栏、右侧栏整面花窗与倾泻柔光、可点击变速旋转的**星盘** | 9 |

---

## 交互动效实机演示

### 切换笔记专属转场 + Todo 勾选互动特效
每套皮肤拥有独立的笔记切换 View Transition、侧栏肌理刷新与任务勾选动画（毛玻璃柔光波纹、潮酷表情喷发、瑞士几何碎片、侘寂朱红圆相笔触、街机连击提示）：

![笔记切换转场与 Todo 勾选动效](https://raw.githubusercontent.com/riliqueli/obsidian-skin-switcher/main/docs/demos/02-note-transitions-and-todo-fx.gif)

### 动态天气、瑞士坐标参考线与侘寂圆窗涟漪
在**毛玻璃**中切换细雨 / 霜雪 / 盛夏天气并伴随光标柔光，在**瑞士网格**中开启实时十字坐标线并点击切换构成艺术，在**侘寂纸境**中轻点圆窗印章与纸面扩散墨纹涟漪：

![毛玻璃天气、瑞士参考线与侘寂印章涟漪](https://raw.githubusercontent.com/riliqueli/obsidian-skin-switcher/main/docs/demos/03-interactive-glass-swiss-kanso.gif)

### 街机可点 RPG 道具、圣所星盘与潮酷可拖拽 ASCII 小窗
在**噪点街机**右侧图形栏点击像素道具实时触发血量 / 金币 / 升级反馈，在**以太圣所**点击星盘扩散金色光环，在**现代潮酷**切换 ASCII 小游戏并自由拖拽挂件位置：

![街机 RPG 道具、圣所星盘与潮酷可拖拽挂件](https://raw.githubusercontent.com/riliqueli/obsidian-skin-switcher/main/docs/demos/04-interactive-arcade-aether-pop.gif)

---

## 核心特性

- **无损切回原主题**：开启皮肤时自动记录你当前的 CSS 主题；关闭皮肤或停用插件时自动还原，不修改库内任何笔记。
- **53 套预设配色 + 实时自选颜色**：每套皮肤均内置 8–9 套配色，并支持通过取色器实时微调并自动保存。
- **View Transition 笔记与皮肤转场**：每套皮肤拥有专属的多组随机转场动效，并严格遵循系统的「减少动态效果」设置。
- **任务勾选反馈特效**：每套皮肤均有专属勾选反馈（玻璃泡泡、瑞士三角碎片、侘寂毛笔/朱印、街机金币连击、圣所星光）。
- **高分屏画布节流优化**：全屏艺术画布限制 1× 渲染分辨率并做帧率上限，窗口失焦自动降频，窗口隐藏或最小化时自动暂停动画循环。
- **中英双语自适应**：默认自动跟随 Obsidian 语言设置，也可在「设置 → Skin Switcher」中手动切换英文或简体中文。

---

## 安装方式

### 方式一：Obsidian 官方社区插件目录（已上线）
1. 打开 **[Obsidian Community · Skin Switcher](https://community.obsidian.md/plugins/skin-switcher)**，点击 **Add to Obsidian**（客户端兼容目录同步后也可在「第三方插件 → 浏览」直接搜索）。
2. 在 **设置 → 第三方插件** 中启用 **Skin Switcher**。

### 方式二：通过 BRAT 安装测试
1. 安装社区插件 [BRAT](https://github.com/TfTHacker/obsidian42-brat)。
2. 在 **BRAT 设置 → Add Beta plugin** 中填入：
   `https://github.com/riliqueli/obsidian-skin-switcher`
3. 启用 **Skin Switcher**。

### 方式三：手动下载 Release 安装
1. 前往 [GitHub Releases](https://github.com/riliqueli/obsidian-skin-switcher/releases) 下载最新版的 `main.js`、`manifest.json` 和 `styles.css`。
2. 放入你的笔记库目录：`<你的库>/.obsidian/plugins/skin-switcher/`。
3. 重载 Obsidian 并在第三方插件中启用。

---

## 兼容性与内部 API 说明

为实现无损恢复原主题与笔记级 View Transition 转场，本插件在严格的存在性守卫下使用了以下 Obsidian 内部接口，且卸载时全部自动还原：
- `app.customCss` / `vault.getConfig('cssTheme')`：开启皮肤时暂存原社区主题，关闭皮肤或停用插件时自动还原。
- `app.changeTheme()`：毛玻璃深色配色自动切换深色模式，切回浅色配色、换皮肤或停用插件时自动还原。
- `WorkspaceLeaf.prototype.openFile`：安全包裹以播放笔记切换转场动画（保留原返回值与异常抛出，卸载时若仍位于最外层则原样恢复）。
- 移动端（`Platform.isMobile`）自动跳过桌面端专属状态栏项，可通过功能区图标或命令面板随时切换皮肤与配色。

## 本地开发与构建

零第三方运行/构建依赖，仅需 Node.js 18+：

```bash
# 构建 main.js 并执行语法检查
npm run build

# 运行双语键完整性、manifest 与 Obsidian 审核合规测试
npm test
```

## 更多开源工具（riliqueli）

- **[Art Pomodoro（艺术番茄钟）](https://github.com/riliqueli/obsidian-art-pomodoro)** — 与 6 套皮肤联动的 Obsidian 番茄钟，内置 Web Audio 合成提示音、桌面置顶悬浮窗与多设备无冲突 Markdown 日志。
- **[RefBoard](https://github.com/riliqueli/refboard)** — 开源视觉参考图画板（PureRef 开源替代），支持桌面原图直接外拖进 PS/Blender 与基于 Cloudflare 免费层的平板 S Pen 云同步。
- **[DailyPress](https://github.com/riliqueli/dailypress)** — 自托管杂志感离线 PWA 阅读器，支持 SM-2 间隔重复与 Obsidian 字节级无损回写。
- **[AI Workspace Switcher](https://github.com/riliqueli/ai-workspace-switcher)** — 零依赖本地 AI 工作区切换器与 Cloudflare 免费层用量看板。

## 开源协议

[MIT](./LICENSE) © 2026 [riliqueli](https://github.com/riliqueli)
