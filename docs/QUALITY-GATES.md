# 设计质量门禁与验收

## 范围和职责

`component-studio` 是独立 Git / npm 项目；下列命令均从项目根执行，不使用 monorepo 的 `working-directory`、workspace 或旧的 `build:standalone`。本文列出恢复后的门禁契约；第 8 节仅保留卡片玻璃历史，恢复与发布状态见重构计划第 9 节。质量门禁本身不执行发布，不代表线上已更新。

- 新门禁扫描整个 `src`，不是只检查 `src/pages`。`legacy/src` 完整隔离，不参与新 UI 的样式和组件约束，也不复用其数据。
- 根 TypeScript 检查包含新版源码、浏览器测试以及 Vite / Vitest / Playwright 配置，避免测试只在执行时才暴露类型错误。
- 应用配置包括 `package.json`、锁文件、应用源码、Vitest 配置和构建入口；质量门禁包括 workflow、hook、Stylelint / lint-staged、设计检查脚本及测试、Playwright 配置和验收用例。
- 门禁检查器使用已安装 Vite 导出的 TS / TSX AST 解析器与 Stylelint，不依赖代码字符串搜索来判断 import 或 JSX。脚本 CLI 不使用顶层 await，避免 Stylelint 配置反向导入插件时发生循环模块等待。

## npm scripts 契约

| script | 预期命令 |
| --- | --- |
| `typecheck` | `tsc --noEmit` |
| `lint:styles` | `stylelint 'src/**/*.css'` |
| `design:check` | `node scripts/check-design.mjs` |
| `test:design` | `vitest run scripts/check-design.test.mjs` |
| `test` | `vitest run` |
| `test:e2e` | `playwright test` |
| `build` | `npm run typecheck && vite build` |
| `check` | `npm run typecheck && npm run lint:styles && npm run design:check && npm test` |
| `preview` | `vite preview --host 127.0.0.1 --port 4180 --strictPort` |
| `prepare` | `husky` |

`test:design` 使用 Vitest，**不是** `node --test`。`npm test` 保持完整单元测试：现有 `vitest.config.ts` 的 include 为 `src/**/*.test.{ts,tsx}` 和 `scripts/**/*.test.mjs`，包含领域与设计系统单元测试以及门禁 fixtures，不收集 `tests/design.spec.ts` 或旧版测试。`check` 仅通过 `npm test` 执行一次完整单元测试，不再单独调用 `test:design`，避免重复运行门禁 fixtures；`test:design` 保留为单独调试门禁的入口。

## 静态约束

1. **公共 UI 出口**：业务层仅从 `../design-system`（App 使用 `./design-system`）公共 barrel 引用 UI，不得深导入设计系统内部文件。`@mui/*` 只允许在设计系统中导入；其他旧交互库不允许进入新源码。原有 `@/components` 指向 legacy，也被禁止。
2. **统一图标**：图标库及内联 SVG 仅由 `src/design-system/icons.tsx` 映射，页面使用公共 `Icon`。导入、重导出、动态导入、CommonJS 均受检查，动态路径必须是可审计字面量。
3. **原生控件**：业务层禁止直接写 `button`、`input`、`select`、`textarea`，包括 `React.createElement`。必要的 date / time / file 通过设计系统 `Field` / `FilePicker` 封装，不将原生控件重新放回页面。
4. **视觉 token**：布局允许普通 CSS / `style`；颜色、字体、圆角、阴影等受保护视觉值使用 `var(--ds-*)` 或设计系统 token 引用。禁止页面 `sx`、`css` 属性及对象 / spread 中的同名属性，禁止外部变量和原始色值 fallback。原始语义 token 定义集中在 `tokens.ts`；`DesignProvider` 内的 ThemeProvider、统一 Shape / typography 同样应引用这些 token。非 CSS 的字体设置数据不当成 CSS font shorthand。
5. **玻璃范围**：恢复 nav-only 限制。项目玻璃样式、backdrop-filter、厂商前缀 backdrop-filter 和 blur 仅允许 `src/design-system/glass.css`；实际 backdrop / blur 仅作用于 `.ds-glass-nav` 本体（含 `.is-glass` / `.is-solid` 状态），不施加到后代。optics / `.glass` 等有限装饰后代仅允许在导航根内布局，不允许 `.ds-glass-card`、裸 `.glass`、任意后代玻璃化、相邻或后续兄弟逃逸。业务通过 `Surface` / `Section` 消费不透明 Material 表面，不自行添加滤镜；光学库仅由导航适配层消费，不供卡片复用，也不代替 MUI 交互组件。
6. **精确例外**：设计系统 CSS 可使用仅由 DS token、透明色和百分比构成的 `color-mix()`；不放宽页面规则，也不能借此将内容卡片透明化。`Canvas` / `CanvasText` 直接视觉值只允许 glass.css 的 `@media (forced-colors: active)` 回退，不允许常态、页面或其他 DS 文件使用该例外。无 backdrop-filter 支持时的 `@supports` 回退沿用相同文件、选择器及 token 边界，可恢复导航的不透明 token 背景并隐藏光学装饰；不能借此放宽页面规则或使用系统颜色。
7. **Stylelint standard**：除设计边界外继续拦截未知属性、重复选择器、格式问题等。不能用 `stylelint-disable` 绕过门禁。新设计系统约定源文件缺失时失败，而不是跳过检查后通过。

Fixtures 覆盖允许和拒绝两侧：旧 UI / MUI / icon / legacy 导入、深导入、动态路径、原生控件、JSX 与对象 sx / css、原始视觉值、玻璃文件与选择器范围、token-only color-mix、强制颜色范围、禁用注释、真正 standard 配置加载，以及 CLI 循环模块等待回归。测试在临时目录中验证缺失源码和构建产物，不修改应用源文件。

恢复后的规则 / fixtures 验证仅允许导航根表面及有限装饰布局，并拒绝卡片玻璃、页面滤镜、后代 blur、越界选择器，以及导航适配层之外的光学库导入。具体执行结果见重构计划第 9 节。

## 本地提交与 CI

- `prepare` 初始化 Husky；`.husky/pre-commit` 首先运行 `npx --no-install lint-staged`，随后运行完整 `npm run check`。lint-staged 对任意新 `src` JS / TS / CSS 改动运行全源码设计检查，不以只检查暂存的单个文件替代边界检查。
- CI 从项目 Git 根运行 `npm ci` → `npm run check` → `npm run build` → `node scripts/check-design.mjs --built` → 安装 CI Chromium → `npm run test:e2e`。workflow 只有 `contents: read` 权限，没有部署任务、凭据或上传站点步骤。
- 发布不新增 workflow，也不迁移 Pages 配置：`codex/md3-design-system` 保存完整源码与现有质量 CI；`main` 仅保存完整 `dist/` 的静态构建产物（含 `legacy.html`），Pages 继续使用 legacy build type、`main` 根目录。不得将源码合入静态发布分支或 force push；最终推送与线上验证待完成。
- 构建必须真实生成 `dist/index.html` **和** `dist/legacy.html`；`--built` 检查两个 HTML 的本地 JavaScript / CSS 资源存在且未越出 dist，不能只创建空 legacy 占位入口。
- Playwright 只访问构建后的 Vite preview。其 `baseURL`、启动命令和健康 URL 全部固定为 **127.0.0.1:4181**，通过额外 CLI 参数覆盖普通 preview 的 4180。`reuseExistingServer: false` 且 `--strictPort`：4181 冲突则失败；不复用、不终止、不占用用户 4180 的开发服务器。
- CI 安装与锁定 Playwright 匹配的 Chromium；本地运行前检查浏览器缓存兼容性，必要时另行安装。失败时保留 trace、截图及 HTML report，CI 上传报告 7 天。重试仅在 CI 有一次，不通过批量跳过用例掩盖失败。

完整验收顺序：

```sh
npm run check
npm run build
node scripts/check-design.mjs --built
npm run test:e2e
```

不启动浏览器的验证：

```sh
npm run test:design
npm test
npx --no-install playwright test --list
npx --no-install tsc --ignoreConfig --noEmit --target es2022 --lib es2022,dom,dom.iterable --module esnext --moduleResolution bundler --strict --skipLibCheck --esModuleInterop --types node playwright.config.ts tests/design.spec.ts
```

## 浏览器验收契约

矩阵为 Chromium：320×780、390×844、768×1024 触控平板、1280×900、390px 系统暗色、390px reduced-motion。每个用例独立浏览器上下文，不共享本地设置；不固定时区，默认使用浏览器系统时区。

- 根 `.ds-app` 有 `data-ui-version="md3"`；首页默认「今天」，`data-testid="date-display"` 显示 **11/27**。这是固定演示日期 **2026-11-27**，不是测试当天日期；七个页面必须呈现对应的真实示例数据 / 功能。
- 手机底栏恰好「今天 / 课表 / 事项 / 提醒 / 更多」五项，每项至少 48×48 CSS px；更多 Dialog 中为「消息接入 / 显示 / 数据」。768px 平板和桌面七项直达。事项导航初始 Badge 显示 **8**，并具有「8 件待处理事项」可访问描述。E2E 通过可见导航 / 更多 Dialog 或 `?page=...` 进入页面，不假定手机有常驻显示、数据按钮。
- 事项筛选为 `role="group" aria-label="事项状态"`，按钮有可读的选中状态；切换待办 / 已完成实际改变列表。新增手动事项用例填写名称、原文、日期和时间，再完成、归档、从数据页恢复，验证恢复后仍保持完成状态，最后可恢复待办。事项当前为内存态，**不要求刷新持久化事项**。
- Dialog 验证初始焦点、键盘焦点不逃逸、Escape 关闭和触发按钮焦点恢复；手机更多菜单也验证 Escape / 焦点。完成或归档导致原触发按钮移除时，焦点回到主区。弹窗名称仅引用标题文本，不混入关闭按钮的名称；所有可访问性检查同时断言文档 ID 唯一，覆盖 MUI 自动生成区域与封装层的关联冲突。
- 日期切换后再次点击「今天」重置到演示日；检查日历弹窗 axe 和日期输入的焦点恢复。周课表只允许容器内横滚，通过指定课程打开详情并检查可访问性。
- 壁纸导入使用测试内生成的 1×1 PNG，不读取用户照片；验证保存反馈、IndexedDB 持久化、刷新后 blob 背景恢复与 axe。JSON 导出等待真实下载并读取落盘文件，校验 8 条原始事项与完成 / 归档状态，不将下载成功当成完整备份能力。
- 「主题与配色」及导航玻璃设置 Accordion 可用 Enter 展开 / 收起；后者包含 Liquid Glass 开关与有名称的 0–100「透明度」slider，仅作用于导航，文案须明确该范围。键盘 Home 设为 0，刷新验证 0 持久化，再恢复原值并刷新验证；0 不禁用滑条，关闭或系统减少透明度时可禁用。设置仍使用 `qw-md3-design`。默认时区显示系统 / 跟随系统，不写死 Asia/Shanghai。
- `?mode=dark` 在系统浅色时也生效；`?glass=off`、透明度 0、forced-colors 保留导航和卡片的内容 / 交互，但均为实底且无 optics / backdrop。额外使用 Chromium CDP 仿真 reduced-transparency；仅浏览器实际不支持这一媒体特征时允许该可选用例跳过，强制颜色回退仍是必跑项。解除系统回退后恢复保存的开关 / 透明度，不覆盖用户值。
- 日期 / 天气 / 优先事项 / 内联日历 / 任务 / 统计 / 课表外层及时间线 `li` 均保持不透明 Material 表面，不存在 `.ds-glass-card`、backdrop-filter 或光学装饰层；日期 / 优先事项 / 统计保留语义容器色。验证 provider 的 `glassEnabled` 与 `--ds-glass-alpha` 只控制导航：透明度 100 时导航亮 / 暗为 0.30 / 0.60，关闭时为 1，不再输出卡片玻璃 alpha。切换开关、各档透明度及系统回退均不得使卡片透明化；课程按钮、输入框、dialogs 和 `Section` 同样实底。
- reduced-motion 下不挂载导航折射组件，不保留持续动画或超过 100ms 的运行中动画；玻璃启用时仅导航可保留静态 CSS 磨砂。使用主题背景与高对比壁纸检查实底卡片可读性、焦点、长文本和滚动；各页面用 axe 检查 WCAG 2 A / AA、2.1 A / AA，违规数必须为零，不全局禁用颜色对比度规则。
- 横向溢出只容忍 1 CSS px 的取整误差，同时检查可见元素越界，防止单纯用 `overflow-x:hidden` 掩盖布局问题。48px 目标测量只容忍 0.5px 取整误差；aria-hidden 的光学装饰不作为可见越界内容。
- 旧版 `/legacy.html` 必须 200、挂载真实内容且没有新版 md3 根，避免 SPA fallback 假阳性。旧版不套用新 UI 的 axe / 样式约束，但必须参与构建与预览验收。

## 验收结论边界

单元 fixtures 通过、Playwright `--list` 成功或类型检查通过，**不等于浏览器验收通过**。实际执行记录见 `docs/REFACTOR-PLAN.md`。自动化覆盖合成图片文件导入、下载落盘和日期输入；人工文件选择器、用户真实照片、系统日期面板、真机与 Safari / Firefox 仍须独立验收，不能将浏览器自动化矩阵表述为这些场景已通过。此门禁不自动执行部署。

恢复版 `npm run check` 已通过 TypeScript、Stylelint、设计门禁及 **199 项测试**；`npm run build` 与 `node scripts/check-design.mjs --built` 通过，本地手机目视为 Material 实底卡片与导航玻璃。定向 E2E **31 / 31 通过**：390px / 1280px 暗色场景 21 项，320px / 768px 首页与卡片实底场景 10 项；**本地未重跑完整 186 项矩阵**。本地使用仓库外配置与缓存 Chromium revision 1234。源码 CI `46458276698` 安装匹配版本 Chromium 后执行完整矩阵，结果为 **184 通过、2 失败**：平板 / 桌面手动事项流转用例等待「更多」导航按钮超时；静态门禁与构建均通过。此前未完成的 **156 项浏览器验收**及第 8 节卡片玻璃阶段结果均只作历史记录，不作为恢复版通过依据；具体结果见重构计划第 9 节。

本地若无法下载 Playwright 对应 revision，只能通过仓库外临时配置使用已缓存浏览器，并在执行记录中明确版本差异；不得修改仓库默认配置或 CI 安装步骤来掩盖差异。CI 仍安装与锁定 Playwright 匹配的 Chromium。Pages 部署 `46458744471` 已成功，静态提交 `9503a0d` 的线上 HTML / 资源逐字节匹配构建，手机 / 桌面材质已核对；发布成功不等于源码 CI 全绿，也不等于真机或 Safari / Firefox 已验收。
