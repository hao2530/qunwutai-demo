# 后端接入交付说明

本文档说明当前前端与仓库后端（相邻 `demo` 仓库）的接入范围、已接 / 未接事项，以及后续开发必须遵守的接口契约。

## 结论

已按「静态托管 + 读写接入」完成对接：后端同一进程托管本仓库的构建产物，页面读取 `GET /api/state?mode=live`，并把手动新增事项、标记完成 / 恢复写回后端。

- 已接入：事项与今天日期、当天课程（`classes`）与排程、QQ / QCE 状态与操作、手动新增事项（`POST /api/task/create`）、完成与恢复（`POST /api/task`）、5 秒静默轮询刷新。
- 未接入：课表周视图（需要整周课表接口）、归档与拖拽排序持久化、待确认状态的写回、天气、用户 profile。

## 已接入接口

| 接口 | 方法 | 前端用途 | 状态 |
| --- | --- | --- | --- |
| `GET /api/state?mode=live` | GET | 读取 `today`、`tasks`、`classes`、`plan`、`qq`、`qce_groups`、`qce_configured` | 已接入 |
| `POST /api/task/create` | POST | 「手动添加事项」写入后端 | 已接入 |
| `POST /api/task` | POST | 标记完成 / 恢复待办 | 已接入 |
| `POST /api/qq` | POST | 「QQ Windows 通知监听」开始监听群名 | 已接入 |
| `GET /api/qq/groups` | GET | QCE 可用 QQ 群列表 | 已接入 |
| `POST /api/qq/groups` | POST | QCE 添加一个同步群 | 已接入 |
| `POST /api/qq-history/sync` | POST | QCE 立即同步单群或全部 | 已接入 |

前端实现位置：

- 读取与状态：[BackendProvider.tsx](../src/domain/BackendProvider.tsx)
- 类型与请求：[backend.ts](../src/domain/backend.ts)
- QQ / QCE 页面：[SourcesPage.tsx](../src/pages/SourcesPage.tsx)

## 未接入 / 待接入

| 能力 | 现状 | 应使用的后端接口 |
| --- | --- | --- |
| 课表周视图 | 周视图仍用示例周次；「今天」时间线已显示后端 `classes` | 需要按整周查询课表的接口，现有 `classes` 只按天返回 |
| 归档 | 前端只改内存 `archived`，刷新后恢复 | 后端任务模型无归档字段，需约定字段或表 |
| 拖拽排序 | 前端只改内存顺序 | 需后端扩展排序字段或接口 |
| 待确认 | 可查看 `needs_review`，改回待确认不写回 | `POST /api/task` 目前不接受 `needs_review` |
| 天气 | 前端本地示例，后端无天气接口 | 无现成接口 |
| 用户 profile | 前端存 `qw-md3-profile`，未读后端 `profile` | 后端 `profile.json` / `state.profile` |

## 前端数据契约

`GET /api/state` 的响应被类型化为 `BackendState`（见 `src/domain/backend.ts`）。主要字段：

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| `today` | `YYYY-MM-DD` | 后端北京时间「今天」，前端用作今天锚点 |
| `day` | `YYYY-MM-DD` | 当前查询日期 |
| `messages` | `BackendMessage[]` | 标准消息 |
| `tasks` | `BackendTask[]` | 待办，字段含 `id / title / due_at / due_date / evidence / source_message_ids / needs_review / completed / estimated_minutes` |
| `classes` | `BackendClass[]` | 当天课程，字段含 `title / location / start / end` |
| `timetable` | `{ source, week? }` | 课表来源与教学周 |
| `plan` | `{ scheduled, unscheduled }` | 当天排程 |
| `profile` | object | 后端用户信息（当前前端未使用） |
| `qq` | `QqSnapshot` | QQ 通知监听状态 |
| `qce_groups` | `QceGroup[]` | QCE 已订阅群 |
| `qce_configured` | boolean | 是否启用 QCE |

前端把 `BackendTask` 映射为内部 `Task`（`src/domain/data.ts`）：

- `source_message_ids[0]` 找到来源消息，取 `group_name` 作为来源、`sender_name` 作为发送人。
- `due_at` 的日期写入 `date`，时刻写入 `time`；`due_date` 仅在无 `due_at` 时使用。
- `needs_review` 映射为 `review`；`evidence` 同时作为 `description` 与 `original`。
- `due` 为展示文案：今天 / 明天 / `M 月 D 日`。
- 分类按来源与标题关键词推断。

## 后续开发规定接口

以下为后端已提供、后续前端必须遵守的接口。时间统一为含 `+08:00` 的 ISO 8601，北京时间为基准；写操作 JSON body 通常带 `mode`（`live`）。

| 接口 | 方法 | 请求 | 响应 / 说明 |
| --- | --- | --- | --- |
| `/api/health` | GET | 无 | `{ "status": "ok" }` |
| `/api/state` | GET | query：`mode=live\|sample`、`day=YYYY-MM-DD`（可选）、`group`（可选）、`groupId`（可选）、`recent=1`（可选） | `BackendState` |
| `/api/qq` | POST | `{ "group": "完整群名" }` | `QqSnapshot` |
| `/api/qq/groups` | GET | 无 | `{ "groups": [{ "id", "name" }] }` |
| `/api/qq/groups` | POST | `{ "group_id": "数字群号" }` | 添加后返回订阅快照 |
| `/api/qq-history/sync` | POST | `{}` 或 `{ "group_id": "..." }` | 请求立即同步 |
| `/api/task/create` | POST | `{ "mode": "live", "title", "due_at"?, "due_date"?, "estimated_minutes"? }` | 新任务对象；无 `due_at` 时进入待确认 |
| `/api/task` | POST | `{ "id", "mode": "live", ...patch }`；`patch` 可为 `title`、`estimated_minutes`、`due_at`、`completed` | 更新后的任务对象 |

### 写任务示例

```json
POST /api/task/create
{
  "mode": "live",
  "title": "提交实验报告",
  "due_at": "2026-12-03T22:00:00+08:00",
  "estimated_minutes": 60
}
```

```json
POST /api/task
{
  "id": "manual:uuid",
  "mode": "live",
  "completed": true
}
```

## 运行与验证

后端（相邻 `demo`）：

```bash
cd ../demo
python3 -m backend.app --port 8766 --data-dir data
```

前端开发服务器通过 Vite 把 `/api` 代理到 `http://127.0.0.1:8766`。当前检测结果：

- `npm run check`：类型、Stylelint、设计门禁、210 项单元测试通过。
- `npm run build` 与构建后设计门禁通过。
- 全量浏览器回归：335 通过、1 跳过。
