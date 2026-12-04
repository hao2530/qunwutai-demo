# Material 系统重构计划 · 2026-11-30

第 0–6 节为当前契约；第 7–8 节保留各阶段历史记录，其「本轮」「未发布」及通过数量只指当时版本。当前恢复契约与发布状态见第 9 节，不以历史结果替代恢复版或线上验收。

## 0. 保护与仓库边界
- 原工作区继承了整个 Desktop 的未初始化历史。已在 component-studio 内建立独立 Git 根，不纳入任何桌面文件。
- 从静态站点基线 `baf8152` 建立源码分支 `codex/md3-design-system`；恢复版源码 `3ff36b5` 已推送，`main` 保留为纯静态构建产物发布分支，恢复版产物为 `9503a0d`。
- 完整原始源代码归档：上级目录 component-studio-before-md3-20261130.tar.gz；原始 src 移入 legacy/src。
- 旧版通过独立 legacy.html 入口保留，Vite 多入口构建，避免旧全局 CSS 污染新版。
- `main` 延续静态发布历史，不混入源码；源码与完整构建产物分开提交、正常推送，不 force push。恢复版已发布，线上资源与手机 / 桌面材质已核对，结果见第 9 节。

## 1. 调研和决策
- 并行审计页面行为、数据/存储键、可访问性、CSS 覆盖层与组件库现状。
- 比较 Material Web、MUI、Appy UI、Liqui Design、React Aria。评估 React 支持、维护、许可证、主题能力、键盘/焦点、包体与替换成本。
- 单一基础组件实现收口到 design-system；页面只消费该层，不拼用多个基础控件库。
- 采用 MUI 的交互与焦点基础 + Google material-color-utilities 的 Material 语义色方案，通过主题适配形成 MD3 风格；不将 MUI 默认皮肤称为完整 MD3 Expressive 实现。
- Liquid Glass 恢复为仅导航使用，`Surface` / `Section` 与所有应用卡片保持不透明 Material 表面；MD3 重构、Material 交互、字体和图标保留。关闭、0、系统减少透明度或强制颜色时导航退化为实底；不支持背景滤镜时使用 CSS 实底回退，不把滤镜检测等同于折射检测。

## 2. 设计系统架构
| 层 | 责任 | 验收 |
| --- | --- | --- |
| tokens | 语义色、类型、形状、间距、动效、层级 | 页面无硬编码视觉常量 |
| DesignProvider | 色板种子、明暗/系统、字体、圆角密度、运动和导航透明偏好；glassEnabled 与 alpha 仅作用于导航 | 切换持久化、系统偏好实时响应、损坏存储回退；卡片始终实底 |
| IconProvider | 单一 Material 图标映射、尺寸、隐藏装饰图标 | 不混用 Lucide、Emoji 和自绘控件图标 |
| components | 按钮/输入/选择/开关/滑条/分段/卡片/弹窗/折叠 | 标签、焦点、禁用、触摸目标一致 |
| glass adapter | 仅装饰 GlassNavigation；Surface / Section 不使用玻璃 | glass.css 限定导航本体 blur 与有限装饰布局；卡片与控件实底，不任意嵌套 |
| domain | 任务及日期模型、业务状态 | 不依赖视觉组件 |
| pages | 日程、课表、事项、消息、提醒、外观、数据 | 页面不能直接导入基础库 |

### Token 约束
- 颜色：primary/onPrimary、secondary/tertiary、surfaceContainer 分级、onSurface、outline、error；亮暗由同一色源生成。
- 类型：display/headline/title/body/label 语义级别；中文系统字体优先，日期和时间使用 tabular nums。
- 形状：small/medium/large/extraLarge/full 同源；按钮与图标按钮统一触摸高度。
- 状态：hover/focus/pressed/selected/disabled 由基础库和 provider 负责，业务页不复制状态 CSS。
- 动效：短距离淡入/选中位移，响应 prefers-reduced-motion，禁止装饰性循环动画。
- 透明度：Liquid Glass 开关 / 0–100 滑条仅影响导航，不改变卡片；0 可以拖回，系统降透明时禁用滑条但不覆盖用户保存值。

## 3. 组件迁移顺序
1. Provider、图标注册表、统一包装器、亮暗主题与玻璃边界。
2. Shell、底部导航/手机更多菜单、弹窗、全局反馈和跳至内容。
3. 日程：11/27、时钟、日期切换、日历、天气示例、时间线、详情。
4. 课表：日/周、周次、课程详情、窄屏内部滚动。
5. 事项：搜索、状态计数、分类、完成/撤销、原文、归档、人工录入。
6. 消息接入：平台/群筛选、开关、NapCat 错误和连接生命周期。
7. 提醒/显示/数据：可用设置、本地保存、时区、壁纸、字体、配色、导出和归档恢复。
8. 清理残留样式、无意义嵌套、旧 provider 和引入链；旧库仅旧版入口消费。

## 4. 工程门禁
- Stylelint 检查新版 CSS。旧版冻结而非批量禁用错误。
- Design check 扫描真实源码结构：禁止业务页绕过组件层、硬编码颜色/字体/形状、任意 glass 与原生交互控件。
- 规则带反例测试，避免“永远通过”的检查。
- pre-commit 使用 Husky + lint-staged，根据暂存文件触发检查，再运行完整 `npm run check`；设计规则检查整个新版源码，不自动格式化业务文件。
- CI（PR/push）：npm ci → 类型/样式/设计规则 → 规则测试 → 多入口 build → Playwright 的手机/桌面、亮暗和 axe 检查。
- 不添加部署 job、不迁移 Pages 配置。源码推送至 `codex/md3-design-system`；完整 `dist/` 内容发布至 `main` 根目录，保留 `legacy.html`，Pages 沿用 legacy build type。恢复版推送、Pages 部署及线上材质核对已完成；源码 CI 未全绿，结果见第 9 节。

## 5. 验收矩阵
- 320、390、768、1280px；亮色/暗色/系统、标准/大圆角、运动减少、透明度减少/0/50/100。
- 导航开关与透明度变化时，日期 / 天气 / 优先事项 / 内联日历 / 任务 / 统计 / 课表外层 / 时间线 li 与 Section 始终不透明；语义容器色保留，课程按钮、输入框与 dialogs 仍实底。reduced-motion 无导航折射组件但保留启用时的导航静态磨砂；高对比壁纸下验证卡片实底与阅读保护。
- 新旧入口可独立打开；新 DOM 不加载旧 CSS 和 Mantine/Ant/Radix 主题。
- 表单 label、错误提示、Tab 顺序、Escape 关闭和焦点恢复；底部控件至少 48px 高。
- 事项录入→搜索→完成→撤销→归档→恢复，计数与可见列表一致。
- 日期/月日排版不变，时区改变时只影响时钟，损坏 IANA 值不导致崩溃。
- 导出为本地文件，不上传；NapCat 不自动连接；令牌不写磁盘或本地存储。
- 课表仅表格内横向滚动，页面无横向溢出。
- 保留现有示例数据和业务说明，不补回页面介绍段落。

## 6. 交付与风险
- 提供选型记录、设计系统文档、迁移矩阵、运行/验证/恢复命令。
- MUI 并非完整原生 Expressive 控件集；不宣称完整遵循尚未逐项核验的规范。
- legacy 会保留旧依赖并产生独立 chunk，不能为了包体把旧入口删掉；评估应看新版入口的实际加载图而非 dist 总大小。
- 系统 font 和浏览器 filter/forced-colors 会产生平台差异，以可读与可操作回退为优先。
- 页面原型没有服务端同步；本地数据和偏好不等于云端数据，不把此重构扩展为后端建设。

## 7. 历史落地记录 · 卡片材质变更前 · 2026-11-30（Asia/Shanghai）

| 阶段 | 当前状态 | 交付位置 |
| --- | --- | --- |
| 保护基线 | 已完成 | 独立分支、完整源码归档、真实 legacy 多入口 |
| 库调研与决策 | 已完成 | `docs/LIBRARY-SELECTION.md`，含官方来源、身份消歧与限制 |
| 统一设计系统 | 已实现 | `src/design-system`：主题 / 字体 / 图标 / 形状 / 控件 / 导航材质 |
| 七页迁移 | 已实现 | `src/pages`；行为与存储兼容矩阵见 `docs/MIGRATION.md` |
| 静态与提交门禁 | 本地通过，已接入 | Stylelint、AST design check、反例测试、Husky、lint-staged、只读 CI |
| 边角修整 | 代码已修正 | 日期一致排版、320px 开关命中区、导航计数名称、表单上传语义、主题对比度、减少动态、焦点回退、Dialog / Accordion ID 关联 |
| 最终浏览器矩阵 | **待完成** | 最新构建完整 156 项验收启动时权限审核连续超时；不得将脚本存在或较早构建的结果视为通过 |

### 已实际执行（本轮卡片材质变更前的历史记录）
- 当时源码 `npm run check` 通过：TypeScript（包含 tests / 配置）、Stylelint、设计门禁、**4 个文件共 172 项单元 / 反例测试**。该记录不覆盖本轮卡片玻璃变更。
- 当时源码 `npm run build` 与 `node scripts/check-design.mjs --built` 通过：新版和 legacy 都生成真实入口及完整本地资源，不代表本轮构建已通过。
- 旧源代码与原始归档解压后的 `src` 执行 `diff -qr`，无差异。归档 SHA-256：`1d6e9bd1016ce25cecae0261a869dfc63162df0848cc3267acde9292d8803c2b`。
- CUA 曾目视检查变更前的 390px 首页、日期弹窗和设置页：统一月日排版、当时的不透明 Material 内容表面、导航独立玻璃材质。此为历史观察，不再是新材质范围约束，也不是本轮卡片玻璃、320px 真机或跨浏览器验收。
- 浏览器迭代复验发现并修复组件层问题；另增加 ID 唯一性断言，避免依赖 axe 默认规则遗漏重复关联。最终完整矩阵必须在这些修复后的构建上重跑。

### 浏览器复验环境与下一步
- 项目锁定的 Playwright 需要 Chromium revision **1255**。本机仅有 **1234**；对应浏览器下载过慢，本次未完成匹配安装。
- 迭代复验采用仓库外临时配置 `/private/tmp/qunwutai-playwright-cached.config.ts` 指向缓存 1234。仓库默认 Playwright 配置与 CI 未被改成旧版本，CI 仍安装匹配浏览器；本地结果必须标注该差异。
- 最新完整验收启动请求两次遇到权限审核超时，尚未执行。解除权限阻塞后从项目根运行：

```sh
npm run test:e2e -- --config /private/tmp/qunwutai-playwright-cached.config.ts --max-failures 2
```

- 若临时配置或缓存不可用，先运行 `npx --no-install playwright install chromium`，再执行默认 `npm run test:e2e`。测试仅启动 4181 隔离预览，不复用或停止用户的 4180 服务。
- 成功后在此补记最终通过 / 失败 / 跳过数量与实际浏览器版本；在此之前不写“156 项通过”或“完成全部验收”。

### 已知限制与发布边界
- 此前构建有旧版 `ClassicApp` 超过 500 kB 的 chunk 警告，未调高阈值掩盖。变更前构建 main JS 466.22 kB / gzip 137.16 kB，共享 JS 272.39 kB / gzip 101.43 kB，新版 CSS 13.60 kB / gzip 2.84 kB；这些是历史分块值，不是本轮测量、整个页面加载量或各库包体排名。
- Safari / Firefox 折射、真机、系统文件选择器、真实用户照片、系统日期面板和真实 NapCat 尚未独立验收。自动化用合成 PNG 测试本地导入，不访问用户相册。
- 新源码仍未提交；仅切换到 main 不会自动移除或恢复未跟踪源码。需要回退时使用独立 legacy 入口或归档，不执行 clean / reset。
- **未提交、未推送、未发布**；远端 CI 尚未触发，线上站点保持原样。

## 8. Liquid Glass 应用卡片变更 · 2026-11-30

### 本轮实现
- 最新用户要求已明确替换「仅导航玻璃」边界：保留 Material 交互 / 字体 / 图标，玻璃扩展至统一 `Surface` 和设置折叠卡 `Section`，两者均有 `.ds-glass-card`。
- 覆盖日期、天气、优先事项、内联日历、任务、统计、课表外层及时间线 `li`；日期 / 优先事项 / 统计仍为语义色 tint。课程按钮、输入框、dialogs 保持 Material 实底，不嵌套玻璃。
- 唯一光学库 import 迁入 `GlassMaterial.tsx`，`GlassNavigation` / `Surface` 复用装饰层；`Section` 仅轻量 CSS，不额外叠 SVG。`glass.css` 将 blur 限于 `.ds-glass-nav` / `.ds-glass-card` 本体，有限后代只作装饰布局，仍禁止页面任意玻璃化。
- provider 共享 `glassEnabled` 与 `--ds-glass-alpha`（导航）/ `--ds-glass-card-alpha`（阅读保护）；显示区域改为「玻璃材质」，Liquid Glass 开关 / 0–100 透明度统一控制导航 / 卡片。
- 关闭 / 0 / 系统减少透明度 / forced-colors 均实底回退；reduced-motion 不挂载折射组件但保留静态磨砂，偏好存储键不变。
- 上游光学组件每个实例都输出固定的 `feImage id="feimage"`，多卡片时会产生重复 ID。共享适配层移除这个未被引用的 ID，保留滤镜使用的 `result="DISPLACEMENT_MAP"`；浏览器验收继续严格检查文档 ID 唯一。
- 卡片去掉上游叠加的额外阴影和描边，仅保留共享边缘高光与光学核心；不裁剪整张卡片，以免截断焦点轮廓。390px 深浅主题已目视检查，预览恢复原主题偏好。

### 本轮验证记录
- `npm run check` 通过：TypeScript、Stylelint、设计门禁，4 个文件共 **194 项单元 / 反例测试**。
- `npm run build` 与 `node scripts/check-design.mjs --built` 通过。新版 main JS **467.04 kB / gzip 137.43 kB**，共享 JS **272.39 kB / gzip 101.43 kB**，新版 CSS **14.96 kB / gzip 3.05 kB**；仍保留 legacy 大块警告，不调高告警阈值。
- 浏览器定向复验中，7 项通过，壁纸复合用例在并行下触及 30 秒总时限；单 worker 重跑同一用例通过（28.6 秒），没有发现卡片状态错误。将深浅主题参数化成各自独立用例，保留导入、刷新、卡片状态、溢出与 axe 检查，矩阵由 156 项变为 **162 项**。
- 完整六场景矩阵实际跑完：**161 项通过、1 项失败、0 跳过**（12.4 分钟）。唯一失败来自通用溢出检查把平板周课表的合法容器内横滚误判为页面溢出，不是卡片玻璃回归。
- 修正验收器：仅豁免具有名称、键盘焦点、`overflow-x: auto / scroll` 且边界在视口内的指定周课表滚动区域之内容；仍检查区域自身、页面 scrollWidth 与其他元素，不使用 `overflow-x:hidden` 掩盖错误。并在专门的周课表用例复用该检查。
- 修正后六场景课表验收 **12 / 12 通过**（1.5 分钟），包含此前失败用例；未再次整体重跑 162 项，不将完整运行改写为一次性 162 项全绿。本轮静态门禁顺序复跑，**194 / 194 通过**；此前与浏览器并发时一次 Stylelint 集成 fixture 超过 5 秒，顺序复跑未重现，不放宽超时。
- 浏览器验收使用仓库外临时配置和缓存 Chromium revision **1234**，不冒充 Playwright 期待的 **1255**；仓库默认配置与 CI 不变。测试使用隔离的 4181，未停止用户的 4180 服务。旧版源码与基线 `diff -qr` 无差异，`git diff --check` 通过。
- **此前未完成的 156 项浏览器验收**及 172 项单元测试保留为上一版本历史，不与本轮结果混记。尚未进行 Safari / Firefox、真机、多卡片滚动性能测量或真实用户壁纸对比度审计；自动化使用合成 PNG。本轮未提交、未推送、未发布。

## 9. 恢复仅导航玻璃 · 2026-11-30

### 恢复契约与保护边界
- 按用户要求撤回第 8 节的卡片玻璃扩展，恢复扩展前的材质边界；保留 MD3 重构、七页业务、Material 交互 / 字体 / 图标及导航 Liquid Glass，不回退为重构前旧版。
- `Surface` / `Section`、日期、天气、优先事项、内联日历、任务、统计、课表外层与时间线 `li` 均恢复不透明 Material 表面，保留语义容器色与文字色；不使用 `.ds-glass-card`、卡片滤镜或光学装饰层。
- 共享 `glassEnabled`、Liquid Glass 开关与 0–100 透明度仅控制导航；保留导航 `--ds-glass-alpha`，不再输出或消费卡片玻璃 alpha，存储键不变。导航各项系统回退保留，卡片始终实底。
- 卡片玻璃源码已另存于 `../component-studio-card-glass-20261130.tar.gz`；SHA256 为 `e49aaea62b9eba4585b6865e2a6d708cd0892f50ee0e4dd5ea6ec8d472fefd50`。
- 重构前备份 `../component-studio-before-md3-20261130.tar.gz` 与 `legacy/` 继续保留，不覆盖或删除。第 7–8 节历史正文保留，不将卡片玻璃测试记录改写为恢复版结果。

### 恢复版验证 · 2026-12-01（Asia/Shanghai）
- `npm run check` 通过：TypeScript、Stylelint、设计门禁及 **199 项测试**。
- `npm run build` 与 `node scripts/check-design.mjs --built` 通过。
- 本地手机视口目视确认不透明 Material 卡片与导航 Liquid Glass，MD3 重构保留。
- 定向 E2E **31 / 31 通过**：`mobile390` / `desktop1280` 暗色场景共 **21 / 21**，覆盖首页、键盘透明度、0 / 1 / 100 生命周期、forced-colors、减少透明度、减少动态与 legacy 入口；`mobile320` / `tablet768` 共 **10 / 10**，覆盖首页与 0 / 1 / 50 / 100 下卡片不透明验证。
- **未重跑完整 186 项矩阵**，31 项定向结果不等于完整矩阵通过，也不沿用第 7–8 节的历史结果。浏览器继续使用仓库外临时配置与缓存 Chromium revision **1234**；保留该外部配置，不修改仓库默认配置或 CI 来掩盖版本差异。
- 上述结果仅覆盖本地定向验收；远端 CI 与线上发布结果另记如下。Safari / Firefox 与真机仍未验收。

### 发布结果
- 发布前远端仅有 `main`，与本地同为 `baf8152`；Pages 配置为 legacy build type、`main` 根目录。保持该配置，不迁移为 Actions 部署，不新增 workflow，不 force push。
- **源码分支 `codex/md3-design-system`**：保存并推送完整源码、配置、锁文件与文档；不是 Pages 直接发布来源，也不将其源码合入静态 `main`。
- **静态发布分支 `main`**：仅发布从源码分支生产构建得到的完整 `dist/` 内容，将 `dist/index.html`、`dist/legacy.html` 与全部资源放到分支根目录，不套一层 `dist/`、不只传单个 HTML、不带入源码或 `node_modules`。沿用现有静态分支历史正常提交、推送，保留独立旧版入口。
- **已发布**：恢复版源码提交 `3ff36b5c18573e7bdc736d278106a0ee44d47c10` 已推送至源码分支，静态提交 `9503a0de4c377049a6071b30ad78519408f9ec90` 已推送至 `main`。Pages 构建状态 `built`、无错误，部署运行 `46458744471` 为 `success`。
- 访问 <https://hao2530.github.io/qunwutai-demo/?v=9503a0d>；查询参数用于避免浏览器沿用旧 HTML 缓存。线上 `index.html`、`legacy.html` 和全部 8 个资源与本地 `dist/` 逐字节一致。桌面与 390px 手机视口确认实底 Material 卡片、玻璃导航和连续同色同字号 `11/27`。
- **源码 CI 未全绿**：运行 `46458276698` 的依赖安装、静态门禁、构建、产物检查与匹配浏览器安装均通过；完整 186 项浏览器矩阵为 **184 通过、2 失败**。失败均为手动事项流转用例，在 `tablet-768` / `desktop-1280` 等待「更多」导航按钮超时（`tests/design.spec.ts:376`），不能将定向测试或成功部署替代为完整 CI 通过。该流程问题未在此次材质恢复中额外修改。
- Pages 部署成功与源码 CI 失败分别记录；README、PRODUCT、MIGRATION、QUALITY-GATES 已同步实际结果，不把本地构建通过等同于上线或完整质量验收。

## 10. 按区域可选玻璃 · 2026-12-02

### 变更契约
- 按用户要求加入自定义作用区域：**导航栏 / 卡片 / 日历 / 课表**。不改变现有 Material 交互、字体、图标、主题与圆角，也不改变默认外观；默认仍只有导航启用玻璃。
- 显示页把原「导航栏」折叠卡拆为「导航栏」（仅位置）和「Liquid Glass」（总开关、透明度、四个区域开关）。总开关保留原名 `Liquid Glass`，以兼容既有 E2E 定位。
- `DesignSettings.glassRegions` 保存四个布尔值，旧偏好由 `normalizeGlassRegions` 补齐；`resolveGlassRegions` 把总开关、透明度与系统减少透明度合并为各区域最终状态。总开关关闭时所有区域回到实底。
- `Surface` 新增 `glass?: boolean`；开启时复用 `GlassMaterial`（与导航同一个 `liquid-glass-react` 封装），`glass.css` 负责 `.ds-surface.ds-glassable.is-glass` 的半透明底色、模糊与回退。彩色卡片沿用各自 Material 容器色作为玻璃底色，保留文字语义色。
- 用户反馈浅色背景上看不出玻璃：Surface 改用更强光学参数（64 / 0.14 / 130 / 2），底色 alpha 降至导航的 70%，并加入 `--ds-outline-variant` 描边与 `--ds-shadow` 投影；导航参数与外观不变。增强版只同步到本地 `demo/frontend` 工作区，**未提交、未推送**。
- 设计门禁扩展为只允许 `glass.css` 中导航本体、明确启用的 Surface 本体与其有限 optics 后代；`.ds-glass-card`、裸 `.glass` 与兄弟选择器逃逸仍被拒绝。

### 本地验证
- `npm run check` 通过：TypeScript、Stylelint、设计门禁及 **216 项测试**（新增区域归一化、总开关合并与门禁白名单反例）。
- `npm run build` 通过；产物接入 `demo/frontend` 后 `python3 -m unittest discover -s tests` **17 / 17** 通过。
- Chrome 无头实测：四个区域全开时今天页 6 个、课表页 1 个 `.ds-glassable.is-glass` 容器；总开关关闭后归零，重新打开恢复；计算样式确认 `backdrop-filter: blur(24px) saturate(1.25)` 与光学层存在，重复 SVG 滤镜 id 已由 `GlassMaterial` 移除；控制台零错误。
- 后端分支 `feat/groupwork-console-frontend` 提交 `0074fa4` 已推送；公开静态预览 `hao2530/campus-planner-preview` 提交 `0125d86` 已推送并确认线上引用新资源。
- Safari / Firefox、真机性能与完整跨视口 E2E 矩阵本轮未重跑，不宣称全面验收。
