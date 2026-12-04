# 群务台设计系统

契约恢复日期：**2026-11-30**；区域化玻璃增补：**2026-12-02**。本文记录 `src/design-system` 的统一约定：保留 MD3 重构与导航 Liquid Glass，内容表面默认不透明；用户可在显示页按区域单独启用玻璃，默认仍只有导航。恢复范围、备份与待验收状态见 [恢复记录](docs/REFACTOR-PLAN.md#9-恢复仅导航玻璃--2026-11-30)，区域化增补见 [第 10 节](docs/REFACTOR-PLAN.md#10-按区域可选玻璃--2026-12-02)；第 8 节保留卡片玻璃历史，不作为当前契约或本轮验收依据。组件库取舍见 [选型记录](docs/LIBRARY-SELECTION.md)；替换前的设计文档已逐字节保存在 [legacy/DESIGN.md](legacy/DESIGN.md)，仅适用于历史版本。

## 1. 定位与边界

2026-12-02 新增可切换的「课间 · Campus」主题：采用黑白中性色与 Lucide 线性图标，但与 Material 共用页面结构、事项卡片、字体与形状偏好。主题不能切换导航位置、增加专属工具栏或更换卡片布局。默认仍是 Material，来源和验收记录见 [课间主题](docs/CAMPUS-THEME.md)。本文的 Material 色彩算法仅适用于 Material；课间使用 `tokens.ts` 中的中性色映射，玻璃范围不变。

主界面采用 **MUI 单一交互基础 + Google Material Color Utilities + 项目统一适配层**；Liquid Glass 默认仅用于导航，卡片、日历、课表可由用户按区域单独启用，其余折叠面板与控件仍使用不透明 Material 表面，交互、字体与图标保持不变。整体为 **MD3-inspired**，不是原生完整 MD3、Google 认证实现或完整 MD3 Expressive。

实际配色使用 `SchemeTonalSpot(Hct.fromInt(argbFromHex(seed)), dark, 0)`；并未采用 `SchemeExpressive`。名为 `expressive` 的形状预设只调整圆角，不能证明组件结构、状态层、排版、形变与动效完整遵循 Expressive。色源由用户设定，不是操作系统壁纸自动取色。

## 2. 公共 API 与主题入口

业务层统一从 `src/design-system/index.ts` 导入；该出口公开 provider、组件、图标、玻璃导航与壁纸控件 / 背景，**不直接导出 tokens 模块**。不在页面直接导入 MUI、图标包或设计系统内部文件。新增统一能力先进入适配层。

| API | 当前约定 |
| --- | --- |
| `DesignProvider({ children })` | 在应用入口包裹业务 provider / App；内含 MUI ThemeProvider、CssBaseline、全局 tokens 和 IconProvider，无额外主题配置 props |
| `useDesign()` | 返回 `settings, update, tokens, dark, reducedMotion, reducedTransparency, glassEnabled, resolvedTimeZone, storageError`；在 provider 外调用会报错 |
| `update(Partial<DesignSettings>)` | 合并并规范化设置，联动主题及 CSS 变量；shape / font 不是独立 provider |
| `IconProvider({ children, family })` | `rounded` 默认 MUI Rounded；`outline` 为课间 Lucide；默认尺寸 `medium` |
| `Icon({ name, ...SvgIconProps })` | 类型安全的 `IconName` 注册表；允许 `fontSize` 等单图标属性 |
| `GlassNavigation({ children })` | 唯一玻璃导航封装，输出 `nav[aria-label="主导航"]`；光学实现留在导航适配层，业务不接触光学参数 |
| `WallpaperControls()` / `WallpaperBackdrop()` | 前者集成于显示页，提供预设、导入和恢复默认；后者集成于 App，输出不可交互的装饰背景 |
| `PrimaryColorPicker` / `TimeZoneSelect` | 主色复用字体的 `SelectField`（色样 + 名称）；时区支持搜索。通过 `value / onChange` 接入既有 settings，取消搜索不改变选中值 |
| `SortableCards` | 统一封装 dnd-kit 手柄排序、状态放置区、键盘播报与非拖拽调整菜单；业务层只传卡片 ID、状态和回调 |
| `PageHeader({ title, children })` | 七个页面的统一一级标题；48px 最小高度、标题左对齐、操作在右侧，窄屏允许自然换行 |

形状切换使用 `useDesign().update({ shape: 'standard' })` 或 `'expressive'`，不存在 `ShapeProvider`。Material 图标映射到 `@mui/icons-material/*Rounded`，课间映射到 `lucide-react`，都集中于同一注册表；新增图标必须同时注册两种风格。默认图标 `aria-hidden=true`、`focusable=false`；图标按钮使用 `IconButton label="…" icon="…"`，不能靠图标本身表达操作名称。

### 设置与持久化

| 字段 | 范围 | 默认值 |
| --- | --- | --- |
| `theme` | `material / campus` | `material` |
| `navigationPosition` | `bottom / left`；独立于主题，旧设置缺省或非法值均回到底部 | `bottom` |
| `motion` | 是否允许界面动效；系统减少动态效果优先 | `true` |
| `mode` | `system / light / dark` | `system` |
| `seed` | `#RRGGBB` | `#486747` |
| `shape` | `standard / expressive` | `expressive` |
| `font` | `system / rounded / serif` | `system` |
| `timeZone` | `system` 或经 Intl 校验的时区 | `system` |
| `transparency` | 所有已选区域的透明度，整数 0–100；规范化时取整并限幅 | `75` |
| `glass` | 所有区域的玻璃总开关，关闭时保留区域选择 | `true` |
| `glassRegions` | 内部保留九项状态；界面归并为导航栏、天气与日期、日程与事项、课表、资料与统计五组 | 仅 `navigation` 为 `true` |

存储键为 `qw-md3-design`，用户修改后写入；仅在新键不存在时读取旧 `pw-custom-primary / pw-time-zone / pw-transparency / pw-font`，不回写旧键。读取异常使用默认值，写入异常经 `storageError` 提示但保留当前会话设置。初始化支持 `?theme=material|campus`、`?mode=light|dark|system` 与 `?glass=off` 覆盖；主动修改对应设置会清除该覆盖。不承诺该 provider 的跨标签页实时同步。

导航位置位于「显示 → 导航栏 → 导航栏位置」。两种位置使用同一 `GlassNavigation`；左侧桌面为展开导航，1000px 及以下为保留标签的窄栏，短屏可在栏内滚动，不强制回到底部。内容根据实际容器宽度响应，悬浮添加按钮避让导航。`layout.css` 只定义布局与导航几何变量，玻璃材质仍全部在 `glass.css` 中，设计门禁不放宽。

导航在「今天」后新增「新建」主操作项，与底部悬浮添加按钮共用同一新增事项弹窗；手机底栏沿用 Material 的 4 个目的地加「更多」，因此「新建」作为桌面/左侧导航项显示，移动底栏仍以悬浮按钮承担快捷新增。

显示页在两种主题下保留同样的设置区块；课间固定中性色，主色下拉保持占位并禁用，切回 Material 恢复原选择；字体与形状设置对两种主题都有效。

## 3. 语义 tokens

2026-12-02 的入口精简、对齐修正及后续视觉优先级见 [页面美化方案](docs/UI-POLISH-PLAN.md)。旧版入口保留文件，不再放在当前页面顶部。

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
| supporting | 0.8125rem | 1.4 | 400 |
| label | 0.8125rem | 1.4 | 500 |

每个角色同时输出 `--ds-type-* / --ds-leading-* / --ds-weight-*`，与 MUI theme 共用字号、行高、字重来源。MUI `h1` 映射到 headline，不是 display；日期显式使用 display，手机切换到 headline 字号与行高。提示条和反馈正文跟随 body；`caption / body2`、辅助说明、字段帮助文字跟随 supporting；`subtitle2`、字段标签、按钮和状态标签跟随 label。浮动字段标签只改变位置，不缩放字号。三种字体选项都是本机字体回退栈，不下载远程字体；中文显示受平台字体可用性影响。日期、时钟、天气小时、课表时间、统计与百分比使用等宽数字特性，不用空格对齐。

七个页面使用统一 `PageHeader`；日期卡与常规卡片在同一断点使用相同内容边距。设置开关统一为「标签在左、开关在右」，保持 48px 控件高度，长标签换行而不挤压开关；滑条标题不再额外增加左右缩进。Section 的折叠壳不额外生成嵌套标题，内部保留二级标题。

间距 `--ds-space-1/2/3/4/5/6/8/10/12/16` 对应 `4/8/12/16/20/24/32/40/48/64px`。操作目标 `--ds-target=48px`，边框 `1px`；页面最大宽度 token 为 `1200px`。另有 `--ds-nav-max=680px` 声明，但当前底栏 CSS 未消费，不能作为已执行宽度约束。

动效 tokens 为短 `160ms` / 中 `280ms`，曲线 `cubic-bezier(0.2, 0, 0, 1)`；减少动态时 tokens 与 MUI transition durations 归零。不是所有 MUI 默认过渡都使用这两个常规时长。阴影随亮暗模式变化；卡片使用不透明 Material 语义表面，页面不自行添加滤镜。

## 4. 组件适配与交互

- 基础出口：`Button / Alert / Box / Checkbox / Chip / Divider / FormControlLabel / Stack / Typography / Badge / Snackbar / Tooltip`，沿用 MUI 能力，由统一 theme 约束。
- 表单：`Field(TextFieldProps)` 默认全宽；`SelectField({ label, value, onChange, options, disabled?, id?, stacked?, renderOption? })`；`Toggle({ label, checked, onChange, disabled? })`；`Range({ label, value, onChange, min?, max?, disabled? })` 默认 0–100，输出百分比并关联可访问标签。
- 容器：`Surface({ children, className?, component?, glass? })` 支持 `div / li / article`，默认使用不透明语义表面；只有显式 `glass` 为真时添加 `.ds-glassable.is-glass` 材质。`Section({ title, icon?, children, defaultExpanded? })` 是具有标题 / 内容关联的 Accordion，始终实底。`EmptyState` 保持内容语义。
- 浮层与文件：`Dialog({ open, title, onClose, children, actions? })` 统一标题 ID 与关闭按钮；`FilePicker({ label, accept, onChange, disabled? })` 使用原生文件 input，不扩展为上传服务。
- `Tabs` 当前是排他 `ToggleButtonGroup`，忽略取消选中产生的 null；**不是 ARIA tablist / tabpanel 实现**，不得据名称承诺选项卡键盘模型。
- 主题设置按钮 / 图标按钮最小 48px、outlined 输入最小 56px；对话框用 surfaceHigh 与 extraLarge 圆角。标签、错误提示及禁用原因仍由调用方提供，基础库不自动完成业务可访问性。

## 5. Liquid Glass：默认仅导航、可按区域启用

### 材质覆盖与隔离

- 浅色玻璃仅使用贴近边缘的轻投影：卡片 `0 1px 2px / 2%` 与 `0 4px 12px -6px / 6%`，导航 `0 1px 3px / 3%` 与 `0 6px 16px -8px / 7%`。不以大范围灰影表达厚度；深色投影、折射与镜面沿不变。

- 默认只有 `GlassNavigation` 使用 Liquid Glass。用户可在显示页独立选择导航、天气、日期与时钟、优先处理、日程时间线、事项卡片、日历、课表、资料与统计；开启后对应 `Surface` 通过 `glass` 属性复用同一套光学层。设置折叠卡 `Section` 始终实底；时间线保持列表语义。
- 开启玻璃的卡片仍从各自 Material 语义容器色取色（日期 / 优先事项 / 统计为原容器色，时间线为 surfaceContainer），文字色不变。浅色的 tint 以 64% 基础 surface 淡化，保留 36% 原语义色，避免壁纸明度高时底色显脏；暗色混合比例为 0%，保留原材质。不改变未启用玻璃区域的实色表面。
- 内容 Surface 使用独立的背景采样层（`refraction=125` / `bezel=12`；导航 `145 / 14`），搭配 `blur=0.75`、无色散、`specular=0.9` 和左上方 45° 光源。亮 / 暗分别使用 `saturation=1.02 / 1.08`、`edgeShade=0.04 / 0.14`、`hairline=0.1 / 0.18`，折射层以 `opacity=0.28 / 0.42` 混合。只通过贴合实际圆角、柔化 2.5px 的 SVG 描边遮罩作用于边缘，中心不再受内核固定色调压缩影响。遮罩描边宽为 bezel 的 1.5 倍，沿外边界居中，再由原容器裁切，向内自然消隐而非切出矩形内框。2px 镂空渐变镜面沿、内侧倒角与两级外投影共同表达厚度；浅色采用白色受光、低浓度冷灰接触阴影，移除黑色内沿及黑色内阴影，暗色保持原有配方。导航浮层高于内容表面。描边为不参与布局且不接收指针的装饰，不改变原卡片布局和圆角，纯色背景不会凭空产生折射纹理。
- 课程按钮、输入框、dialogs 保持 Material 实底，不在这些控件内嵌套玻璃；弹窗内日历也不额外包一层玻璃。页面背景继续由主题 / 壁纸负责，不增加任意玻璃层。
- `@liqui-design/glass@0.8.0` 只允许由 `GlassMaterial.tsx` 封装，`GlassNavigation` 与 opt-in 的 `Surface` 共用；不引入其组件套件和 tokens。装饰层隐藏于可访问树且不可交互；文字与点击目标不置于折射内容内。旧库仅保留给 legacy 存档。
- `glass.css` 是项目玻璃 CSS 的唯一定义位置。正常模式容器本体必须透明、不加 backdrop-filter；由光学内核直接采样背景，独立伪元素叠加语义色和高光。减少动态时只在已启用容器下的 `.ds-glass-layer[data-static]::before` 保留 12px 静态磨砂，门禁只额外允许这个精确作用域，不放开任意后代。禁止 `.ds-glass-card`、裸 `.glass`、兄弟选择器逃逸或页面随意玻璃。
- 精修层采用局部椭圆接光，替换整面斜向光膜；2px 镜面沿内侧增加 4px 镂空渐隐焦散，中心仍透明。鼠标或笔移动只改变边缘聚光位置，不移动、缩放或模糊前景；每帧合并更新，离开、取消或卸载时清理变量。触摸与减少动态不启用追光，仍保留静态层次。没有新增依赖或修改用户壁纸。
- 光学圆角读取实际容器的 computed radius，并限于容器短边的一半，不再假定所有卡片都用 large 圆角。`ResizeObserver` 在尺寸变化时同步遮罩与内核，shape 变化也重新测量；焦散圆角为实际外圆角减去 2px 内缩。语义色、排版、容器几何与用户设置不变。
- 页面淡入仅使用 `animation-fill-mode: backwards`，保留入场动画但不把结束后的 opacity 动画保持为永久 Backdrop Root，否则内容玻璃无法采样页面背景。暗色标记由适配层映射给光学内核，避免暗色使用亮色镜面图。
- 至少有一个区域实际启用玻璃时，浅色默认背景采用 `55% background + 45% surfaceHighest`，建立轻微明度落差；海盐蓝 / 落日杏的主题遮罩由 70% 降至 50%，避免预设被白雾洗平。自定义图片仍用原 70% 遮罩，暗色不变；关闭玻璃、透明度 0、取消全部区域或减少透明度 / 强制颜色时不做背景补偿。浅色边缘焦散为 48% / 40% 白光，在更清淡底色下仍可辨认，宽度与阴影不增加。仅修改渲染，不覆盖壁纸或用户偏好，不用整体 brightness 滤镜。

### 共享开关、区域与回退

显示页的 `Liquid Glass` 总开关与 0–100「透明度」控制全部已启用区域。界面仅展示五组：导航栏、天气与日期、日程与事项（优先处理 / 时间线 / 日历 / 事项卡片）、课表、资料与统计；预览也用相同五组。「常用区域」开启导航、天气与日期、课表。内部九项状态仍保存在 `qw-md3-design` 的 `glassRegions` 中，默认只有 `navigation: true`。已有的细分选择不自动修改：一组中部分成员开启时，开关显示开启且说明「部分开启，保留原有选择」；用户关闭时整组关闭，再开启时整组开启，只修改本组成员。`cards` 现指来源与统计；旧四项配置中 `cards: true` 且不含新细分键时迁移为同时启用天气、日期、优先处理、时间线和事项，之后各项独立保存。`DesignProvider` 统一产生 `glassEnabled = glass && transparency > 0 && !reducedTransparency`，再与区域选择合并；系统减少透明度或 forced-colors 均视为 `reducedTransparency`，总开关关闭时所有区域一并回退。

材质入口位于「显示 → 主题与配色 → 材质主题」：选择「经典」或「Liquid Glass」，独立于界面主题和浅色 / 深色。这里的材质选择沿用上述玻璃总开关的存储状态；经典材质保留但不应用已保存的透明度和区域，切回 Liquid Glass 即可恢复。

provider 向导航输出 `--ds-glass-alpha`；透明度越高越通透。令 `t` 为启用时的透明度值，未启用时为 0：

| 变量 | 亮色 alpha | 暗色 alpha | 透明度 100 时亮 / 暗 |
| --- | --- | --- | --- |
| `--ds-glass-alpha`（导航） | `1 - t × 0.0092` | `1 - t × 0.0068` | 0.08 / 0.32 |
| `--ds-glass-surface-alpha`（内容） | `1 - t × 0.0092` | `1 - t × 0.0068` | 0.08 / 0.32 |

100 不等于导航完全透明。关闭或透明度 0 时 alpha 为 1；透明度 0 不能把滑条锁死，必须能拖回。未启用玻璃的区域在各档透明度下均保持不透明语义色底。

| 条件 | 回退约定（未启用的区域始终实底） |
| --- | --- |
| `glass=false` 或透明度 0 | 实色表面，不挂载光学层 |
| `prefers-reduced-transparency: reduce` | 按减少透明度处理，实色，不覆盖用户保存的透明度值 |
| `forced-colors: active` | 实色，CSS 使用 Canvas，取消阴影 / 背景滤镜 |
| `prefers-reduced-motion: reduce` | 移除折射，动效归零；玻璃仍启用时保留 CSS 磨砂，不保证实色 |
| 浏览器不支持背景滤镜 | `@supports not (backdrop-filter: blur(1px))` 恢复不透明色底，并以 CSS 隐藏光学层；隐藏不等于卸载组件，也不检测折射能力 |

当前采用 Liqui Design 的独立内核；设置 `frost=0`、`tintFloor=0`，不叠加上游白雾色层。参考 Apple 官方材料与 SwiftUI / UIKit API 的背景透光、边缘反光和内容清晰原则，但不是 Apple 原生 API 的网页移植或官方 npm 库。参考最初版的 24% 表面填色，不恢复旧版背景、布局或字体。Safari / Firefox 任意实时背景仍使用磨砂和边缘回退；本项目未接入已知背景复制，不承诺跨浏览器相同折射，也不宣称全面可访问性验收。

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
