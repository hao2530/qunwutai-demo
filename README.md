# 群务台 · Material 设计系统重构

React + TypeScript 群务工作台，七个工作区共用同一套组件、主题、图标与形状。在「显示 → 主题与配色」可选择经典或 Liquid Glass 材质。Liquid Glass 默认只用于导航，其他区域可按需开启。调研、设计和历次验收说明见 [可选玻璃方案](docs/LIQUID-GLASS.md)。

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

### GitHub Pages 历史发布状态（不含本轮改动）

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
- 新界面为 **MD3-inspired 适配**，不宣称原生完整 MD3 Expressive。Liquid Glass 默认仅导航；Material / Campus 的布局、配色、字体、图标与交互保持不变。
- 作用区域分为五组：导航栏、天气与日期、日程与事项、课表、资料与统计。未选择的区域仍为原有实色；设置折叠卡 `Section`、课程按钮、输入框和 dialogs 始终实底，不嵌套玻璃。`Surface` 仅在显式 `glass` 开启时挂载材质装饰。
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

2026-12-02 的 218 项单元测试和区域化浏览器验证见 [可选玻璃验收](docs/LIQUID-GLASS.md#验收记录)。2026-11-30 恢复版的 199 项单元测试和 31 项定向 E2E 见 `docs/REFACTOR-PLAN.md` 第 9 节。这两组数据仅为历史记录，当前分支的结果以本次 PR 与 CI 为准。

## 功能与数据边界

- 固定演示日为 **2026-11-27**；`11/27` 是同字号、同颜色的连续文本。时钟实时更新，时区默认跟随系统，可在显示页选择 IANA 时区。
- 事项、完成与归档状态仅保留当前会话，刷新重置；手动添加不等于 AI 提取。搜索、分类、原文、附件名称、完成/撤销和归档/恢复保留。
- 课表默认打开方块式周视图，可切换日课单；课程数据边界不变。今天页的天气由 Open-Meteo 提供，支持当前天气和逐小时预报；从「显示 → 天气」搜索地区，只在本机保存选中的地区，不申请设备定位。搜索词和所选地区的坐标由浏览器直接发送至天气服务；连接失败时显示错误和重试，不显示示例数据。
- 天气地点搜索优先显示匹配的城市，省略同名小地名；查区县时可输入全名。地名以 Open-Meteo/GeoNames 的覆盖为准，本地补充长沙县和岳麓区的代表性预报坐标（[长沙县](https://jour.hhu.edu.cn/szybh/article/pdf/20260422#page=2)、[岳麓区](https://www.wikidata.org/wiki/Q182511)），不包含全国区县库。区县天气也由 Open-Meteo 实时查询。
- 手动事项从「事项 → 添加事项」打开。时间可暂留「待确认」，也可设为「截止」或「开始」。
- 主题、字体、形状、时区、玻璃/透明度/九个作用区域、提醒及来源设置保存在本机。Liquid Glass 总开关与 0–100 透明度控制所有已选择区域；只重置玻璃不会清空其他偏好。
- 关闭、透明度 0、系统减少透明度或 forced-colors 时所有区域使用实底，不覆盖保存的选择；没有额外手动“减少透明度”开关。reduced-motion 不挂载折射组件，但保留启用区域的静态磨砂；`Section` 始终实底。Safari / Firefox 的实际折射和性能仍需独立验收。
- 壁纸支持主题预设和 PNG/JPEG/WebP 本机导入，最大 20 MiB / 80MP，长边缩至 1920px；保存在 IndexedDB，不上传、不随静态发布或事项导出传播。
- NapCat 只在点击连接时请求；Token 仅保留内存，不存储或导出。来源订阅、提醒规则与预览不等于后台同步或系统推送服务。
- JSON / TXT / CSV 为本地事项副本；不是包含偏好与壁纸的完整备份，暂不支持导入恢复。

## 文档与回退

设计系统：`DESIGN.md`；库选型：`docs/LIBRARY-SELECTION.md`；分阶段计划：`docs/REFACTOR-PLAN.md`；迁移与验收：`docs/MIGRATION.md`。

旧版文档、shadcn 配置和单文件预览工具均归档在 `legacy/`。MD3 重构前快照 `../component-studio-before-md3-20261130.tar.gz` 继续保留；卡片玻璃版本另存于 `../component-studio-card-glass-20261130.tar.gz`，SHA256 为 `e49aaea62b9eba4585b6865e2a6d708cd0892f50ee0e4dd5ea6ec8d472fefd50`。恢复仅涉及卡片材质，不用重构前快照覆盖 MD3 源码，也不删除历史备份。切换分支不能代替快照回退，勿对工作源码执行 clean/reset。
