# 群务台 · Material 设计系统重构

React + TypeScript 本地交互原型，七个工作区共用同一套组件、主题、图标与形状。源码分支为 `codex/md3-design-system`；恢复卡片玻璃扩展前的材质边界，保留 MD3 重构与导航 Liquid Glass。恢复版已发布至 GitHub Pages，并完成线上资源与手机 / 桌面材质核对。

## 运行与预览

建议 Node.js 24，依赖以 `package-lock.json` 为准：

```sh
npm ci
npm run dev
```

- 新版：`http://127.0.0.1:4180/`。
- 旧版原样入口：`http://127.0.0.1:4180/legacy.html?design=paper`；旧版全部视觉探索仍在该入口。
- 新版页面可用 `?page=schedule|courses|tasks|sources|reminders|display|data` 直达；支持 `?mode=dark`、`?glass=off`。
- `npm run build` 生成 `dist/index.html` 与 `dist/legacy.html`；`npm run preview` 使用 4180，不能与 dev 同时启动。浏览器测试使用独立 4181，不复用开发服务。
- 发布时必须使用完整 `dist/`，不能仅传一个 HTML。旧的单文件打包脚本已归档到 `legacy/build-standalone.mjs`，不适用于当前多入口构建，也不再提供 `build:standalone` 命令。

### GitHub Pages 发布状态

Pages 保持 legacy build type、`main` 根目录；不新增部署 workflow、不迁移 Pages 配置、不 force push。源码与静态产物分支分离：

1. 在 `codex/md3-design-system` 保存并正常推送完整源码、配置、锁文件与文档；该分支不直接供 Pages 发布，不将源码合入静态 `main`。
2. 从源码分支执行生产构建，将完整 `dist/` **内容**发布至 `main` 根目录：包含 `index.html`、`legacy.html` 与全部资源，不额外嵌套 `dist/`，不带入源码或 `node_modules`，不只传单个 HTML。沿用 `main` 静态发布历史正常提交、推送。
3. 发布后确认 Pages 构建完成，核对线上首页、`legacy.html`、全部资源及手机端卡片 / 导航材质。

- 线上页面：<https://hao2530.github.io/qunwutai-demo/?v=9503a0d>。
- 恢复版源码提交 `3ff36b5` 已推送至 `codex/md3-design-system`；完整静态产物提交 `9503a0d` 已推送至 `main`。
- Pages 部署运行 `46458744471` 成功；线上两个 HTML 入口与全部 8 个资源逐字节匹配本地构建。桌面与 390px 手机视口确认卡片实底、导航玻璃，日期仍为连续 `11/27`。
- 本地静态检查、199 项测试、构建与产物门禁通过，定向 E2E 31 / 31 通过。源码 CI `46458276698` 的静态门禁与构建通过，但完整浏览器矩阵为 **184 通过、2 失败**：平板 / 桌面的手动事项流转用例等待「更多」导航按钮超时，不能表述为 CI 全绿。Pages 部署成功与源码质量 CI 结果分别记录。

## 设计与工程入口

- `src/design-system`：MUI 交互基础、Material Color Utilities 语义色、统一字体/形状/动效、Material Rounded 图标、控件封装。
- 新界面为 **MD3-inspired 适配**，不宣称原生完整 MD3 Expressive。Liquid Glass 恢复为仅导航使用；Material 交互、字体和图标保持不变。
- `Surface` 与设置折叠卡 `Section` 恢复不透明 Material 表面，不带 `.ds-glass-card` 或光学装饰层；日期、天气、优先事项、内联日历、任务、统计、课表外层及时间线 `li` 均实底，语义容器色与对应文字色保留。课程按钮、输入框和 dialogs 同样实底，不嵌套玻璃。
- `src/domain`：原始事项、课表/日期、偏好、壁纸与会话状态；`src/pages`：七页业务组合。
- 业务仅从 `src/design-system/index.ts` 消费控件；不要直接导入第三方 UI / 图标库、复制主题或增加页面级玻璃效果。
- 原始 `src` 完整保留在 `legacy/src`，独立文档隔离旧 CSS；Ant Design / Mantine / Radix / Lucide 等旧依赖仅服务旧版。

## 质量门禁

```sh
npm run check                    # 类型、Stylelint、设计规则、全部单元与反例测试
npm run build
node scripts/check-design.mjs --built
npx --no-install playwright install chromium
npm run test:e2e                 # 手机/桌面、亮暗、键盘、axe、事项与透明度生命周期
```

`npm ci` 的 prepare 安装 Husky；pre-commit 运行 lint-staged 和完整 check。源码分支的现有质量 CI 在 push / PR 上运行相同静态门禁、双入口构建与浏览器验收，不新增部署 workflow；Pages 继续从静态 `main` 根目录发布。质量通过不等于 Pages 已部署。完整约束和执行范围见 `docs/QUALITY-GATES.md`。

`npm run check` 已通过 TypeScript、Stylelint、设计门禁及 **199 项测试**；`npm run build` 与 `node scripts/check-design.mjs --built` 通过。定向 E2E **31 / 31 通过**（390px / 1280px 暗色场景 21 项，320px / 768px 首页与卡片实底场景 10 项），未重跑完整 186 项矩阵；浏览器使用仓库外配置与缓存 Chromium revision 1234。恢复版验证记录见 `docs/REFACTOR-PLAN.md` 第 9 节；第 8 节卡片玻璃阶段的结果仅作历史记录。

## 功能与数据边界

- 固定演示日为 **2026-11-27**；`11/27` 是同字号、同颜色的连续文本。时钟实时更新，时区默认跟随系统，可在显示页选择 IANA 时区。
- 事项、完成与归档状态仅保留当前会话，刷新重置；手动添加不等于 AI 提取。搜索、分类、原文、附件名称、完成/撤销和归档/恢复保留。
- 课表为虚构数据，支持日/周、1–20 周及课程详情；天气明确标为示例，不申请定位。
- 主题、字体、形状、时区、导航玻璃/透明度、提醒及来源设置保存在本机。Liquid Glass 开关与 0–100 透明度仅控制导航；共享 provider 的 `glassEnabled` 与 `--ds-glass-alpha` 不影响内容卡片，不再输出卡片玻璃 alpha。
- 关闭、透明度 0、系统减少透明度或 forced-colors 时导航使用实底，不覆盖保存的透明度；没有手动“减少透明度”开关。reduced-motion 不挂载导航折射组件，保留启用状态下的导航静态磨砂；`Surface` / `Section` 在所有状态下均为不透明 Material 表面。
- 壁纸支持主题预设和 PNG/JPEG/WebP 本机导入，最大 20 MiB / 80MP，长边缩至 1920px；保存在 IndexedDB，不上传、不随静态发布或事项导出传播。
- NapCat 只在点击连接时请求；Token 仅保留内存，不存储或导出。来源订阅、提醒规则与预览不等于后台同步或系统推送服务。
- JSON / TXT / CSV 为本地事项副本；不是包含偏好与壁纸的完整备份，暂不支持导入恢复。

## 文档与回退

设计系统：`DESIGN.md`；库选型：`docs/LIBRARY-SELECTION.md`；分阶段计划：`docs/REFACTOR-PLAN.md`；迁移与验收：`docs/MIGRATION.md`。

旧版文档、shadcn 配置和单文件预览工具均归档在 `legacy/`。MD3 重构前快照 `../component-studio-before-md3-20261130.tar.gz` 继续保留；卡片玻璃版本另存于 `../component-studio-card-glass-20261130.tar.gz`，SHA256 为 `e49aaea62b9eba4585b6865e2a6d708cd0892f50ee0e4dd5ea6ec8d472fefd50`。恢复仅涉及卡片材质，不用重构前快照覆盖 MD3 源码，也不删除历史备份。切换分支不能代替快照回退，勿对工作源码执行 clean/reset。
