# 后端接入说明

前端优先读取仓库后端 `GET /api/state?mode=live` 的实时数据；后端不可用时回退到空数据，因此演示不再预置任何示例事项或课表。

## 运行方式

仓库后端已经托管构建产物，日常预览直接打开后端地址即可：

```bash
cd ../demo
python3 -m backend.app --port 8766 --data-dir data
# 打开 http://127.0.0.1:8766/
```

改界面时用 `npm run dev`，Vite 把 `/api` 代理到 `http://127.0.0.1:8766`。发布前运行 `npm run build`，把 `dist/index.html`、`dist/favicon.svg` 和 `dist/assets/` 里入口引用的文件复制到仓库的 `frontend/`。`vite preview` 不启用代理，只用于跑 E2E。

## 接口

### `GET /api/state?mode=live`

返回当日状态，主要字段如下。时间统一为含 `+08:00` 的 ISO 8601。

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| `today` | `YYYY-MM-DD` | 后端按北京时间的“今天”，前端用于「今天」锚点 |
| `day` | `YYYY-MM-DD` | 当前查询日期 |
| `messages` | `Message[]` | 标准消息，含 `group_name`、`sender_name`、`sent_at`、`received_at`、`parts` |
| `tasks` | `Task[]` | 从消息提取或手动创建的待办 |
| `classes` | `Class[]` | 当天课程时段，含 `title`、`location`、`start`、`end` |
| `timetable` | `{ source, week? }` | 课表来源与教学周 |
| `plan` | `{ scheduled, unscheduled }` | 当天排程结果 |

### 其他接口

- `POST /api/task/create`：新建手动待办
- `POST /api/task`：更新截止时间、预计耗时或完成状态
- `GET/POST /api/qq/groups`、`POST /api/qq`、`POST /api/qq-history/sync`：QQ / QCE 接入（Windows 通知与本地授权导出）

## 前端映射

`src/domain/backend.ts` 定义后端响应类型，并把 `Task` 映射为前端已有的 `src/domain/data.ts` 的 `Task` 结构：

- `source_message_ids[0]` 找到来源消息，取 `group_name` 作为来源，`sender_name` 作为发送人。
- `due_at` 的日期部分写入 `date`，时刻写入 `time`；`due_date` 只在 `due_at` 为空时使用。
- `needs_review` 映射为 `review`；`evidence` 同时作为 `description` 与 `original`。
- `due` 为展示文案：今天显示「今天 HH:MM」，次日显示「明天 HH:MM」，其余显示「M 月 D 日 HH:MM」。
- 分类按来源与标题关键词推断为「课程 / 班级 / 活动 / 生活」。

`src/domain/BackendProvider.tsx` 负责加载并向下分发 `today` 与 `tasks`。`TaskProvider` 以该数据初始化事项列表；加载成功后重置本地完成 / 归档状态，避免任务 ID 变更后残留旧状态。

## 示例清零

前端不再预置示例数据：`src/domain/data.ts` 的 `tasks` 与 `src/domain/calendar.ts` 的 `courses` 均为空数组。后端 `live` 模式在未接入 QQ 或 QCE 时同样返回空任务，课表周视图也保持空态，等待真实数据接入。

## 天气与用户入口

- 后端不提供天气接口，天气为前端示例。可在「显示 → 天气」选择城市，城市与示例值集中在 `src/domain/weather.ts`。
- 用户入口保留参考仓库的用户信息体验：头像、昵称与账号信息通过「今天」页顶部进入，保存在 `qw-md3-profile`，实现位于 `src/pages/ProfileEntry.tsx`。
