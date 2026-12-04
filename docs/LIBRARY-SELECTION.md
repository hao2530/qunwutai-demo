# 组件库选型记录

2026-12-03：继续沿用 `@liqui-design/glass@0.8.0`，不新增依赖。通过真实圆角的柔化边缘遮罩隔离内核色调压缩，降低模糊、语义底色密度与大面积光膜，优先精修透光而非堆叠效果。Figma MCP 已添加并登录，但当前会话未加载工具且未指定设计节点，本轮不声称使用了 Figma 设计稿。详见 [当前材质记录](LIQUID-GLASS.md#2026-12-03-通透度与边缘精修当前)。

第五轮：沿用现有内核，新增局部焦散与指针边缘接光，不引入新的 UI 库。小红书搜索实际遇到登录限制，未审阅具体笔记，不声称据此归纳趋势；详见 [第五轮记录](LIQUID-GLASS.md#第五轮局部焦散与交互接光)。

2026-12-02 第四轮：继续使用已验证的独立内核，重点加强镜面厚边、方向光、内侧倒角与导航/卡片的分级投影；不为增加玻璃感反复更换依赖，不改变原有布局和用户壁纸。详见 [第四轮材质记录](LIQUID-GLASS.md#第四轮加强厚度与前后层次)。

2026-12-02 第三轮补充：已直接核对 Apple 的 SwiftUI `glassEffect`、`GlassEffectContainer` 与 UIKit `UIGlassEffect`。它们是原生平台 API，不是 React 的 Apple 官方玻璃库；网页继续以独立内核近似材质。本轮主要修复父容器滤镜与页面淡入永久合成根造成的背景采样阻断，不再把更换 npm 库当作视觉验收。来源与实现边界见 [第三轮记录](LIQUID-GLASS.md#第三轮参照-apple-原生材质修复实际背景采样)。

历史调研日期：**2026-11-30**。2026-12-02 的 [用户自选玻璃调研与实施](LIQUID-GLASS.md) 已按用户「更透亮、参考最初版」的反馈，切换为 `@liqui-design/glass@0.8.0` 内核；旧 `liquid-glass-react` 仅供 legacy 存档。默认仍仅导航，内容表面由用户按九个区域自主开启。以下比较、恢复与发布记录作为历史保留，冲突时以新报告和当前 `DESIGN.md` 为准。

## 1. 决策与表述边界

采用 **MUI 作为唯一基础交互库 + `@material/material-color-utilities` 生成语义色 + `src/design-system` 统一适配 + `liquid-glass-react` 仅导航装饰材质增强**。

- MUI 提供交互、表单、弹窗及主题基础；页面只能消费设计系统公共出口，不再引入第二套主库。
- 选中依赖的许可证：MUI 与 `liquid-glass-react` 为 MIT，Google Material Color Utilities 为 Apache-2.0；保留各依赖许可证义务，主题定制不会改变其授权条件。
- 本项目把 MUI 用作基础交互层，通过自定义 tokens 与组件适配形成 MD3 风格；这不是对 MUI 当前完整 MD3 支持状态的判定。Google 色彩工具只实现色彩算法，不能作为整套组件符合 MD3 的证据。
- 本项目应称为 **MD3-inspired / 基于 MD3 语义 tokens 定制**，不宣称 Google 官方实现、MD3 认证或完整 MD3 Expressive。
- 当前算法是 `SchemeTonalSpot`，对比度参数为 `0`；`shape="expressive"` 只是项目圆角预设，不代表使用 `SchemeExpressive` 或实现全套 Expressive 形变、排版及动效。

MUI 基础能力见[官方介绍](https://mui.com/material-ui/getting-started/)；本次复核的[路线图](https://mui.com/material-ui/discover-more/roadmap/)显示 v9.6.0，正文没有明确的“MD3 属于未来计划”段落，因此不以该页证明这一判断。色彩能力见 [Google Material Color Utilities](https://github.com/material-foundation/material-color-utilities)；本项目实际 API 与限制见 [DESIGN.md](../DESIGN.md)。

## 2. 候选核查与不选原因

| 候选 | 官方定位、维护与许可证 | React 19 / 主题与交互 | 本项目结论 |
| --- | --- | --- | --- |
| **MUI Material UI** | 持续维护；MIT；Material React 组件基础 | peer 支持 React 19；成熟主题、状态与可访问性交互基础，可用 `components` 适配 | **选为唯一主库**；以项目定制实现 MD3 风格，不以换色或路线图推断完整规范合规 |
| **Material Web** `@material/web` | Google 官方 MD3 Web Components；Apache-2.0；README 明示维护模式，不等于已归档或无发布 | 原生 MD3 tokens / 自定义元素；React 19 支持自定义元素，但仍需 React 封装、事件和 SSR 边界验证 | 不选主库：维护路线与组件覆盖风险；不与 MUI 并行建设两套交互层 |
| **React Aria Components** | Adobe 维护；Apache-2.0；无样式的可访问组件，不是 M2/MD3 视觉库 | 支持 React 19；状态与可访问性基础强，视觉、tokens、动画需自行实现 | 不选：当前交付下视觉实现成本更高；也不作为第二套通用控件补入 |
| **Appy UI 候选** `@placesapp/appy-ui` | 发布者宣称 MD3 / iOS Glass；MIT 为包内声明；源码仓库仍为 `your-org/appy-ui` 占位信息 | 元数据要求 React ≥19、Tailwind ≥4；README 安装名与 scoped 包身份存在不一致 | **暂不选**：名称已找到最吻合候选，但源码可追溯性、维护及完整 MD3 / 可访问性证据不足，不能替其背书 |
| **Liqui Design** `leefanv/liqui-design` | MIT；当前 README 描述基于 Base UI 的 38 个组件与统一折射内核；不是仅有玻璃示例 | React 18/19、Tailwind 4；当前安装仍通过 shadcn registry 写入组件源码与 tokens，npm 发布的是 `@liqui-design/glass` 内核 | 不选全套：避免第二套交互组件、tokens 和维护边界，并非因其没有完整组件集；内核保留为玻璃替换备选 |
| **liquid-glass-react** `rdev` | MIT；核查到的最近稳定发布为 1.1.1（2025-06-11），不能仅凭发布间隔断言弃用 | peer 为 React ≥19；是光学效果包装，不是导航或无障碍交互库 | **仅导航材质采用**：由导航适配层隔离，不供内容卡片复用；浏览器限制、SSR 与导航性能必须独立验证 |

身份消歧：Appy UI 不是已核实的 Google 官方 MD3 库；Liqui 的真实内核包是 **`@liqui-design/glass`**，不是核查时返回 404 的 `@liquid-design/liquid-glass`。不根据相似名称拼接能力或推荐安装命令。

Liqui 当前 README 明确支持 Safari / Firefox 的真实折射，但有条件：在 `LiquiBackdrop` 提供已知背景时使用 copy refraction；任意页面内容的 backdrop refraction 仍列为 Chromium 能力，没有已知背景时可降为磨砂。其四级路径为 backdrop refraction / copy refraction / frost / clear。这是维护者的能力说明，未在本项目实测；不能将 `liquid-glass-react` 的浏览器限制套用到 Liqui，也不能把 Liqui 的降级机制算作本项目已实现能力。见 [Liqui 当前 README 的 Browser support](https://github.com/leefanv/liqui-design#browser-support)。

上述维护、许可证及 peer 依据：[MUI 元数据](https://registry.npmjs.org/@mui%2fmaterial)、[Material Web README](https://github.com/material-components/material-web)、[React 19 自定义元素说明](https://react.dev/blog/2024/12/05/react-19#support-for-custom-elements)、[React Aria](https://react-aria.adobe.com/react-aria-components)、[React Aria 元数据](https://registry.npmjs.org/react-aria-components)、[Appy 元数据](https://registry.npmjs.org/@placesapp%2fappy-ui)、[Liqui 仓库](https://github.com/leefanv/liqui-design)、[Liqui 内核元数据](https://registry.npmjs.org/@liqui-design%2fglass)、[liquid-glass-react 仓库](https://github.com/rdev/liquid-glass-react)、[其元数据](https://registry.npmjs.org/liquid-glass-react)。

## 3. Tokens、包体与 SSR

- **统一主题**：Google 色彩角色 → 项目 tokens → MUI theme 与 `--ds-*` CSS 变量。可定制主题不是本项目完整 MD3 合规的证据；Material Web 的原生 MD3 tokens、React Aria 的无样式状态接口不能视为同一种能力。参考 [MUI theming](https://mui.com/material-ui/customization/theming/)、[Material Web theming](https://material-web.dev/theming/material-theming/)、[React Aria styling](https://react-aria.adobe.com/styling)。
- **包体**：未做实际入口 gzip / 分块测量，不给虚构 KB 排名。MUI 图标按单图标模块导入；统一出口是否被 tree-shaking、Emotion 与 Google 色彩算法的实际成本，以生产构建加载图核验。registry 解包体积不是浏览器传输体积。参考 [MUI bundle 指南](https://mui.com/material-ui/guides/minimizing-bundle-size/)。
- **旧入口单独评估**：当前包清单保留旧版所需 Mantine / Ant / Radix 等依赖，不代表新主界面采用多套主库；不能用整个 `dist` 总量冒充新入口包体，也不能为减包删除旧入口。
- **SSR**：MUI、React Aria 有官方 SSR 指导，但当前项目为 Vite 浏览器 CSR。`DesignProvider` 初始化读取 `location` / `localStorage`，上游玻璃 render 路径读取 `navigator`；尚未验证服务端导入、渲染及 hydration，不承诺开箱 SSR。参考 [MUI SSR](https://mui.com/material-ui/guides/server-rendering/)、[React Aria SSR](https://react-aria.adobe.com/ssr)、[玻璃源码](https://github.com/rdev/liquid-glass-react/blob/master/src/index.tsx)。

## 4. 玻璃与可访问性落地约束

1. **仅导航玻璃**：Material 交互、字体与图标不变；`Surface` / `Section`、日期、天气、优先事项、内联日历、任务、统计、课表外层及时间线 `li` 均恢复不透明 Material 表面，不使用 `.ds-glass-card`。语义容器色与对应文字色保留；课程按钮、输入框、dialogs 同样实底，不嵌套玻璃，也不将页面背景玻璃化。
2. **光学与 CSS 收口**：`liquid-glass-react` 仅由导航适配层消费，不供内容卡片复用；装饰层隐藏于可访问树、不可交互，不包装文字和点击目标。`Surface` / `Section` 不使用 CSS 磨砂或光学层。`glass.css` 仅允许 `.ds-glass-nav` 本体 blur，有限后代仅作装饰布局，不放宽页面规则。
3. **导航设置与实色回退**：Liquid Glass 开关与 0–100 透明度仅控制导航。provider 生成的 `glassEnabled`、`--ds-glass-alpha` 不影响卡片，不再输出卡片玻璃 alpha。关闭、`0`、系统减少透明度或强制颜色时导航移除折射并改实色，不覆盖保存值；强制颜色使用 `Canvas` / `CanvasText`，移除阴影与背景滤镜。
4. **减少动态不等于减少透明度**：减少动态时不挂载导航折射组件，动效时长归零；玻璃仍开启时，导航静态 CSS 磨砂仍保留。内容卡片始终不透明。
5. **滤镜回退与折射边界**：`src/design-system/glass.css` 通过 `@supports not (backdrop-filter: blur(1px))` 为导航恢复不透明色底，并以 CSS 隐藏光学层；隐藏不等于卸载组件。该检测不保证折射能力或效果一致，既有选型记录中的 `rdev/liquid-glass-react` Safari / Firefox 折射限制仍需独立验收；此限制不指 Liqui，不承诺跨浏览器一致或所有降级情形均已覆盖。
6. **独立验收**：可访问名称、Tab 顺序、Escape / 焦点恢复、48px 操作目标、卡片实底与真实壁纸下的对比度、导航滚动性能，以及 Chrome / Safari / Firefox、系统减少透明度、强制颜色、200% 缩放。库的可访问性能力不等于项目已经通过 WCAG 审计。

此选型记录本身不构成 SSR、完整 MD3 规范或无障碍审计结论，不以存在测试脚本替代通过记录。详细当前行为以 [DESIGN.md](../DESIGN.md) 为准。

2026-11-30 的采用边界为仅导航玻璃；当时的恢复与发布状态见 [重构计划第 9 节](REFACTOR-PLAN.md#9-恢复仅导航玻璃--2026-11-30)。第 8 节的卡片玻璃检查、构建和浏览器结果，以及此前未完成的 156 项矩阵，均只作为历史记录保留。2026-12-02 九区域可选版仅本地待验收，未发布。
