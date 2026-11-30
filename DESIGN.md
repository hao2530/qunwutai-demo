# 群务台设计系统

契约恢复日期：**2026-11-30**。本文记录 `src/design-system` 的统一约定：保留 MD3 重构与导航 Liquid Glass，恢复卡片玻璃扩展前的不透明 Material 内容表面。恢复范围、备份与待验收状态见 [恢复记录](docs/REFACTOR-PLAN.md#9-恢复仅导航玻璃--2026-11-30)；第 8 节保留卡片玻璃历史，不作为当前契约或本轮验收依据。组件库取舍见 [选型记录](docs/LIBRARY-SELECTION.md)；替换前的设计文档已逐字节保存在 [legacy/DESIGN.md](legacy/DESIGN.md)，仅适用于历史版本。

## 1. 定位与边界

主界面采用 **MUI 单一交互基础 + Google Material Color Utilities + 项目统一适配层**；Liquid Glass 仅用于导航，应用卡片、折叠面板与控件使用不透明 Material 表面，交互、字体与图标保持不变。整体为 **MD3-inspired**，不是原生完整 MD3、Google 认证实现或完整 MD3 Expressive。

实际配色使用 `SchemeTonalSpot(Hct.fromInt(argbFromHex(seed)), dark, 0)`；并未采用 `SchemeExpressive`。名为 `expressive` 的形状预设只调整圆角，不能证明组件结构、状态层、排版、形变与动效完整遵循 Expressive。色源由用户设定，不是操作系统壁纸自动取色。

## 2. 公共 API 与主题入口

业务层统一从 `src/design-system/index.ts` 导入；该出口公开 provider、组件、图标、玻璃导航与壁纸控件 / 背景，**不直接导出 tokens 模块**。不在页面直接导入 MUI、图标包或设计系统内部文件。新增统一能力先进入适配层。

| API | 当前约定 |
| --- | --- |
| `DesignProvider({ children })` | 在应用入口包裹业务 provider / App；内含 MUI ThemeProvider、CssBaseline、全局 tokens 和 IconProvider，无额外主题配置 props |
| `useDesign()` | 返回 `settings, update, tokens, dark, reducedMotion, reducedTransparency, glassEnabled, resolvedTimeZone, storageError`；在 provider 外调用会报错 |
| `update(Partial<DesignSettings>)` | 合并并规范化设置，联动主题及 CSS 变量；shape / font 不是独立 provider |
| `IconProvider({ children })` | 固定默认尺寸为 `medium`，不提供图标家族、风格或主题参数 |
| `Icon({ name, ...SvgIconProps })` | 类型安全的 `IconName` 注册表；允许 `fontSize` 等单图标属性 |
| `GlassNavigation({ children })` | 唯一玻璃导航封装，输出 `nav[aria-label="主导航"]`；光学实现留在导航适配层，业务不接触光学参数 |
| `WallpaperControls()` / `WallpaperBackdrop()` | 前者集成于显示页，提供预设、导入和恢复默认；后者集成于 App，输出不可交互的装饰背景 |

形状切换使用 `useDesign().update({ shape: 'standard' })` 或 `'expressive'`，不存在 `ShapeProvider`。图标统一映射到 `@mui/icons-material/*Rounded` 单图标模块；新增图标必须先注册。默认图标 `aria-hidden=true`、`focusable=false`；图标按钮使用 `IconButton label="…" icon="…"`，不能靠图标本身表达操作名称。

### 设置与持久化

| 字段 | 范围 | 默认值 |
| --- | --- | --- |
| `mode` | `system / light / dark` | `system` |
| `seed` | `#RRGGBB` | `#486747` |
| `shape` | `standard / expressive` | `expressive` |
| `font` | `system / rounded / serif` | `system` |
| `timeZone` | `system` 或经 Intl 校验的时区 | `system` |
| `transparency` | 仅导航透明度，整数 0–100；规范化时取整并限幅 | `75` |
| `glass` | 仅导航玻璃开关，布尔值 | `true` |

存储键为 `qw-md3-design`，用户修改后写入；仅在新键不存在时读取旧 `pw-custom-primary / pw-time-zone / pw-transparency / pw-font`，不回写旧键。读取异常使用默认值，写入异常经 `storageError` 提示但保留当前会话设置。初始化支持 `?mode=light|dark|system` 与 `?glass=off` 覆盖；不承诺该 provider 的跨标签页实时同步。

## 3. 语义 tokens

`tokens.ts` 是颜色、形状、字号和间距的来源；颜色角色映射到 MUI palette 及 `--ds-*` 变量，camelCase 转为 kebab-case，例如 `onPrimaryContainer → --ds-on-primary-container`。页面按用途使用角色，不固定品牌色或复制整套 theme。

| 角色 | 用途与实际映射 |
| --- | --- |
| `primary / onPrimary`、`primaryContainer / onPrimaryContainer` | 主操作及强调容器；文字与所在表面成对使用 |
| `secondary / onSecondary`、`secondaryContainer / onSecondaryContainer` | 辅助操作、选中切换；当前选中 toggle 使用容器色对 |
| `tertiary / tertiaryContainer / onTertiaryContainer` | 补充强调；当前未导出 `onTertiary`，不假设完整角色集 |
| `background / surface` | 分别取算法的 `surface / surfaceContainerLowest`；页面底与基础表面 |
| `surfaceLow / surfaceContainer / surfaceHigh / surfaceHighest` | 对应算法各级 surface container；分区与浮层层级，不通过到处加玻璃表达层级 |
| `onSurface / onSurfaceVariant` | 正文 / 次要文字 |
| `outline / outlineVariant` | 控件边界 / 较弱分隔 |
| `error / onError / errorContainer / onErrorContainer` | 错误操作与错误容器；不仅以颜色区分错误 |

### 形状与排版

| 形状预设（px） | small | medium | large | extraLarge | full |
| --- | ---: | ---: | ---: | ---: | ---: |
| `standard` | 8 | 12 | 16 | 28 | 999 |
| `expressive` | 12 | 16 | 24 | 32 | 999 |

变量为 `--ds-shape-small/medium/large/extra-large/full`。按钮与图标按钮采用 full；输入与容器在主题适配层统一处理，页面不自行拼新圆角族。

| 字体角色 | 大小 | 行高 | 字重 |
| --- | --- | ---: | ---: |
| display | 3.5rem | 1.12 | 500 |
| headline | 1.75rem | 1.3 | 600 |
| title | 1.125rem | 1.5 | 600 |
| body | 0.9375rem | 1.65 | 400 |
| label | 0.8125rem | 1.4 | 500 |

`--ds-type-*` 仅输出字号；行高、字重由 JS tokens / MUI theme 持有。当前 MUI `h1` 映射到 headline，不是 display；日期等强调信息可显式使用 display。三种字体选项都是本机字体回退栈，不下载远程字体；中文显示受平台字体可用性影响。日期与时钟等数字使用等宽数字特性，不用空格对齐。

间距 `--ds-space-1/2/3/4/5/6/8/10/12/16` 对应 `4/8/12/16/20/24/32/40/48/64px`。操作目标 `--ds-target=48px`，边框 `1px`；页面最大宽度 token 为 `1200px`。另有 `--ds-nav-max=680px` 声明，但当前底栏 CSS 未消费，不能作为已执行宽度约束。

动效 tokens 为短 `160ms` / 中 `280ms`，曲线 `cubic-bezier(0.2, 0, 0, 1)`；减少动态时 tokens 与 MUI transition durations 归零。不是所有 MUI 默认过渡都使用这两个常规时长。阴影随亮暗模式变化；卡片使用不透明 Material 语义表面，页面不自行添加滤镜。

## 4. 组件适配与交互

- 基础出口：`Button / Alert / Box / Checkbox / Chip / Divider / FormControlLabel / Stack / Typography / Badge / Snackbar / Tooltip`，沿用 MUI 能力，由统一 theme 约束。
- 表单：`Field(TextFieldProps)` 默认全宽；`SelectField({ label, value, onChange, options, disabled?, id? })`；`Toggle({ label, checked, onChange, disabled? })`；`Range({ label, value, onChange, min?, max?, disabled? })` 默认 0–100，输出百分比并关联可访问标签。
- 容器：`Surface({ children, className?, component? })` 支持 `div / li / article`，使用不透明 Material 表面；`Section({ title, icon?, children, defaultExpanded? })` 是具有标题 / 内容关联的 Accordion，同样保持实底。两者均不使用 `.ds-glass-card`、磨砂或光学装饰层。`EmptyState` 保持内容语义。
- 浮层与文件：`Dialog({ open, title, onClose, children, actions? })` 统一标题 ID 与关闭按钮；`FilePicker({ label, accept, onChange, disabled? })` 使用原生文件 input，不扩展为上传服务。
- `Tabs` 当前是排他 `ToggleButtonGroup`，忽略取消选中产生的 null；**不是 ARIA tablist / tabpanel 实现**，不得据名称承诺选项卡键盘模型。
- 主题设置按钮 / 图标按钮最小 48px、outlined 输入最小 56px；对话框用 surfaceHigh 与 extraLarge 圆角。标签、错误提示及禁用原因仍由调用方提供，基础库不自动完成业务可访问性。

## 5. Liquid Glass：仅导航、可关闭

### 材质覆盖与隔离

- 只有 `GlassNavigation` 使用 Liquid Glass。`Surface`、设置折叠卡 `Section`、日期、天气、优先事项、内联日历、任务、统计、课表外层及时间线 `li` 均为不透明 Material 表面；时间线保持列表语义。
- 日期 / 优先事项 / 统计卡保留 Material 语义容器色与对应文字色，不将不同含义全部改成同一种白色卡片，也不通过透明背景形成 tint。
- 课程按钮、输入框、dialogs 保持 Material 实底，不在这些控件内嵌套玻璃；弹窗内日历也不额外包一层玻璃。页面背景继续由主题 / 壁纸负责，不增加任意玻璃层。
- `liquid-glass-react` 仅供导航适配层使用，不作为页面公共 API，也不供 `Surface` / `Section` 使用。装饰层隐藏于可访问树且不可交互；文字与点击目标不置于折射内容内。导航光学参数不因恢复卡片而扩展为业务 API。
- `glass.css` 是项目玻璃 CSS 的唯一定义位置：blur / backdrop-filter 仅允许 `.ds-glass-nav` 本体及其状态；装饰层、optics 等有限后代仅用于布局与隔离，不能给任意后代加 blur。禁止 `.ds-glass-card` 玻璃规则、裸 `.glass`、兄弟选择器逃逸或页面随意玻璃。

### 共享开关、透明度与回退

显示页的 `Liquid Glass` 开关与 0–100「透明度」仅作用于导航；设置文案须明确该范围，不增加卡片开关或存储键。`DesignProvider` 统一产生 `glassEnabled = glass && transparency > 0 && !reducedTransparency`，其中系统减少透明度或 forced-colors 均视为 `reducedTransparency`。导航消费该结果，卡片不消费玻璃状态或透明度。

provider 向导航输出 `--ds-glass-alpha`；透明度越高越通透。令 `t` 为启用时的透明度值，未启用时为 0：

| 变量 | 亮色 alpha | 暗色 alpha | 透明度 100 时亮 / 暗 |
| --- | --- | --- | --- |
| `--ds-glass-alpha`（导航） | `1 - t × 0.007` | `1 - t × 0.004` | 0.30 / 0.60 |

100 不等于导航完全透明。关闭或透明度 0 时导航 alpha 为 1；透明度 0 不能把滑条锁死，必须能拖回。不再输出或消费卡片玻璃 alpha；所有卡片在各档透明度下均保持不透明语义色底。

| 条件 | 导航回退约定（卡片始终实底） |
| --- | --- |
| `glass=false` 或透明度 0 | 实色表面，不挂载光学层 |
| `prefers-reduced-transparency: reduce` | 按减少透明度处理，实色，不覆盖用户保存的透明度值 |
| `forced-colors: active` | 实色，CSS 使用 Canvas，取消阴影 / 背景滤镜 |
| `prefers-reduced-motion: reduce` | 移除折射，动效归零；玻璃仍启用时保留 CSS 磨砂，不保证实色 |
| 浏览器不支持背景滤镜 | `@supports not (backdrop-filter: blur(1px))` 恢复不透明色底，并以 CSS 隐藏光学层；隐藏不等于卸载组件，也不检测折射能力 |

当前采用的 `rdev/liquid-glass-react` 上游明确 Safari / Firefox 无完整折射效果；此限制不指备选 Liqui Design，其已知背景折射路径见选型记录。恢复后的导航浏览器差异、滚动性能、卡片实底与壁纸下的可读性仍需验收，不宣称已经全面自动降级或通过可访问性检查。

## 6. 布局、可访问性与迁移边界

- 七个页面为今天、课表、事项、消息接入、提醒、显示、数据。主导航用按钮配 `aria-current="page"`，更新 `?page=` 和浏览器历史；不是路由链接或 ARIA Tabs。宽度不超过 700px 时，消息接入 / 显示 / 数据收进“更多”对话框。
- 页面底部预留 `192px + safe-area-inset-bottom`，底栏自身处理安全区。页面最小宽度 320px；课表横向滚动留在表格容器内，不把全页变成横向画布。
- 保留“跳至主要内容”链接与 `main#main-content` 焦点目标；全局 `:focus-visible` 使用主色 3px 轮廓、3px 偏移。依赖 MUI 的弹窗焦点 / 键盘行为不等于已完成屏幕阅读器验证；标签、焦点顺序、Escape、焦点恢复、缩放及实景对比度需单独验收。
- `index.html → src/main.tsx` 为新版；`legacy.html → legacy/src/main.tsx` 为旧版，两者是 Vite 独立文档入口。旧组件、旧全局 CSS、旧主题不导入新版；历史依赖保留不等于允许新版混用多套主库。
- 显示页提供明暗模式、预设 / 自定义色源、字体、圆角、玻璃、透明度、时区及 `WallpaperControls`。壁纸支持跟随主题、海盐蓝 / 落日杏预设、本机图片导入和恢复默认；不自动从壁纸提取主题色。
- 本机图片限 PNG / JPEG / WebP、最大 20 MiB，校验类型与文件签名；在浏览器本地解码、按比例缩至最长边不超过 1920px（不放大小图）并重新编码。`WallpaperBackdrop` 使用可回收的 Blob URL 与主题遮罩展示装饰背景，不上传图片，不将背景扩展为玻璃控件。
- 新偏好与数据使用 `qw-md3-*` 本地存储边界；壁纸沿用原 IndexedDB 数据库 `pw-personalization`（版本 1）、对象仓库 `wallpaper`、键 `current`。这里只描述浏览器本地原型，不承诺后端、云同步或完整历史数据自动迁移。
- 设计规则脚本位于 `scripts/check-design.mjs`，约束新版依赖、公共出口、图标、tokens 与玻璃位置。文档研究、源码核对与规则存在本身不代替验收；测试、构建及 E2E 的实际结果和当前状态见 [重构计划与验收记录](docs/REFACTOR-PLAN.md)。

## 7. 官方依据与后续核验

依据：[MUI 介绍](https://mui.com/material-ui/getting-started/)、[MUI theming](https://mui.com/material-ui/customization/theming/)、[Google 色彩工具](https://github.com/material-foundation/material-color-utilities)、[liquid-glass-react 浏览器限制](https://github.com/rdev/liquid-glass-react)。维护、许可证、候选消歧与不选原因统一记录在 [组件库选型](docs/LIBRARY-SELECTION.md)。

当前是浏览器 CSR：provider 初始化读取 location / localStorage，上游玻璃读取 navigator；**尚未建立 SSR 安全保证**。验收覆盖亮暗、两种圆角、透明度 0/50/100、减少动态 / 透明度、强制颜色及 Chrome / Safari / Firefox；规范逐项合规、已实现回退的实际浏览器效果、生产包体与可访问性均以实际验证结果为准，进度和结果统一见 [重构计划与验收记录](docs/REFACTOR-PLAN.md)，不由本研究文档代替。
