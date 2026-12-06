# Civic Voices 使用说明（管理员与各角色）

> 更新于 2026-12-06（M3 上线后，生产版本 `2b25b56`）。功能有变化时请同步更新本文件。
> ⚠️ 本仓库是**公开**的，所以这里**不写任何密码**，只写密码保存在哪里、怎么查看。
> 网站界面是英文的；下文中 **粗体英文** 就是界面上按钮、标题的原文，方便对照查找。

目录：
1. 网址与环境
2. 管理员账号与登录
3. 角色与权限
4. 管理员上手：从零开始拉学生进来
5. 管理后台逐页说明（`/admin`）
6. 成员区功能与操作（学生端）
7. 常用操作流程
8. 安全与隐私规则
9. 目前还没有的功能
10. 运维速查

---

## 1. 网址与环境

| 用途 | 地址 |
| --- | --- |
| 网站（主地址） | https://ca-civic-voices.happypond-efb65f80.centralus.azurecontainerapps.io |
| 短链接（跳转到主地址） | https://civicvoices.azurewebsites.net（闲置一段时间后第一次打开要等约 10 秒） |
| 登录 | `<网站>/login` |
| 成员首页 | `<网站>/hub` |
| 管理后台 | `<网站>/admin` |
| 健康检查 | `<网站>/api/health`（看到 `"status":"ok"` 和 `"db":"up"` 就是正常） |
| 公开博客 / RSS / 日历订阅 | `/blog`、`/blog/feed.xml`、`/calendar.ics` |
| 代码仓库（公开） | https://github.com/z1man/civic-voices |
| Azure 门户（资源组） | https://portal.azure.com/#resource/subscriptions/efae4e59-e2a1-4f9c-8427-b8bde9dbdf6e/resourceGroups/rg-civic-voices/overview |

公开页面（不用登录）：首页 `/`、`/about`、`/schedule`（学期例会日历）、`/join`、`/faq`、`/guidelines`（社区准则）、
`/privacy`（隐私说明）、`/blog`。

Azure 资源（订阅 `efae4e59-e2a1-4f9c-8427-b8bde9dbdf6e`，Visual Studio Enterprise；资源组 `rg-civic-voices`）：

| 资源 | 名称 | 说明 |
| --- | --- | --- |
| Container App | `ca-civic-voices`（Central US） | 运行网站。每次推送到 `main` 会自动部署一个新版本（revision） |
| PostgreSQL | `psql-civic-voices-centralus-pvf5jkqtocrkk`（数据库 `civic_voices`） | 全部数据；可恢复到 7 天内任意时间点 |
| Container Registry | `acrcivicpvf5jkqtocrkk` | Docker 镜像 |
| Log Analytics | `log-civic-voices` | 应用日志 |
| App Service（F1 免费） | `civicvoices` | 只负责短链接跳转 |

费用大约每月 $26–40（PostgreSQL 约 $16、ACR 约 $5、Container Apps 约 $5–20）。注意：Visual Studio 订阅的额度只授权
开发/测试，长期正式使用应换到付费订阅。

本地开发环境只在 owner 电脑上（`http://localhost:3000`），里面有 demo 账号 `member_demo`、`leader_demo`、`alumni_demo`。
**生产环境没有 demo 账号**，测试时请用邀请码注册测试账号，测完在 `/admin/users` 删除。

## 2. 管理员账号与登录

- **用户名**：`admin`（网站用用户名登录，不用邮箱）。
- **密码**：第一次部署时设置的 `seedAdminPassword`，只保存在 owner 电脑上的
  `C:\Users\xiangz\.civic-voices\azure-params.json`（不在 Git 里）。在 PowerShell 里查看：

  ```powershell
  (Get-Content "$env:USERPROFILE\.civic-voices\azure-params.json" -Raw | ConvertFrom-Json).parameters.seedAdminPassword.value
  ```

- 如果你已经在网站上改过密码，就用改过的密码。部署脚本**不会**覆盖已有管理员的密码。
- **登录**：打开 `/login`，填 **Username** 和 **Password**，点 **Sign in**。管理员和学生干部登录后，左侧边栏和右上角头像菜单里
  都有 **Admin console**（管理后台入口）。
- **改密码**：`/hub/settings` 的 **Password** 部分，或者直接打开 `/change-password`。建议第一次登录后马上改，并存到密码管理器里。
- 截至 2026-12-06，生产环境只有 **1 个管理员**（`admin`）和 1 个普通成员。

**管理员忘记密码怎么办**：管理员可以在 `/admin/users` 给**别人**重置密码，但不能给自己重置。如果唯一的管理员忘了密码，
只能请集成者（Copilot 会话）直接在数据库里处理。所以建议再加一位可信的成年人做第二个管理员（见 7.10）。

## 3. 角色与权限

一共 5 种角色（界面上显示括号里的英文名）：

| 角色 | 适合谁 | 简单说 |
| --- | --- | --- |
| `admin`（**Advisor / Admin**） | 指导老师等可信的成年人 | 全部权限 |
| `leader`（**Student Leader**） | 学生干部 | 在普通成员基础上，帮忙审核内容、管理例会、主持 Live Quiz、审核发布博客、编辑课程和测验 |
| `member`（**Member**） | 普通学生 | 学习、练习、发帖（受审核）、写博客投稿、例会签到、记录志愿时长、赚 XP 和徽章 |
| `alumni`（**Alumni**） | 毕业的校友 | 和 member 一样（以后的校友录会有校友专区） |
| `guest`（**Guest**） | 家长、嘉宾 | 只读：可以学课程、做练习、参加 Live Quiz，不能发帖，也不赚奖励 |

角色由注册时用的邀请码决定，管理员之后可以在 `/admin/users` 修改（邀请码不能直接创建管理员）。

账号状态（叠加在角色上）：

- **Waiting for parent**（注册时选了 12 岁及以下，家长同意还没确认）：不能发帖、写博客、发反馈；学习、练习、例会签到、
  记录志愿时长、赚 XP 都可以。管理员确认后立即解除（见 4.5）。
- **Paused**（账号被暂停）：不能登录，所有权限关闭。

权限对照表：

| 能做什么 | admin | leader | member / alumni | guest |
| --- | --- | --- | --- | --- |
| 课程、练习、每日挑战、演讲计时器和即兴题 | ✓ | ✓ | ✓ | ✓ |
| 加入 Live Quiz | ✓ | ✓ | ✓ | ✓ |
| 浏览论坛、问答、例会安排、志愿机会、公开博客 | ✓ | ✓ | ✓ | ✓ |
| 发帖、回复、提问、回答、点反应、写演讲日志 | ✓ | ✓ | ✓ ¹ | — |
| 在 Blog Studio 写稿投稿 | ✓ | ✓ | ✓ ¹ | — |
| 例会 RSVP 和签到、记录志愿时长、赚 XP/金币/徽章 | ✓ | ✓ | ✓ | — |
| 发送反馈（顶部 **Feedback** 按钮） | ✓ | ✓ | ✓ ¹ | ✓ |
| 主持 Live Quiz | ✓ | ✓ | — | — |
| 内容审核（Moderation）、处理举报（Reports） | ✓ | ✓ ² | — | — |
| 审核和发布博客（Blog review） | ✓ | ✓ ² | — | — |
| 管理例会（开签到、出勤名单、CSV、取消、议程和纪要） | ✓ | ✓ | — | — |
| 编辑课程和测验 | ✓ | ✓ | — | — |
| 批准志愿时长、管理志愿机会 | ✓ ³ | — | — | — |
| 成员管理、邀请码、站点设置、审计日志、反馈收件箱 | ✓ | — | — | — |

¹ 处于 **Waiting for parent** 状态的账号不行。
² 学生干部不能审核、发布或隐藏**自己**的内容，也看不到举报人是谁。
³ 管理员不能批准自己的志愿时长，需要另一位管理员。

## 4. 管理员上手：从零开始拉学生进来

### 4.1 检查站点开关（`/admin/settings` → **Club switches**）

| 开关 | 默认 | 作用 |
| --- | --- | --- |
| **Sign-ups with invite codes** | Open | 改成 **Paused** 后谁都不能注册（有邀请码也不行），适合学期之间 |
| **Pre-moderation** | On | 开启时，member 和 alumni 的新帖要等学生干部或管理员批准才公开。被词语或个人信息过滤器标记的帖子，不管开关如何都要审核。管理员和学生干部的帖子直接发布 |
| **Leaderboards** | On | 排行榜只列出在个人设置里打开 **Show me on leaderboards** 的成员；关掉后对所有人隐藏 |

改动立即生效，并记入审计日志。

### 4.2 发公告（同一页的 **Announcement banner**）

填 **Message**（必填）。链接可选，填站内路径，比如 `/meetings`，公告会多一个 Details 链接。**Style** 选 **News**（例会提醒）、
**Celebration**（喜讯）或 **Important**（取消、紧急变化），然后保存。公告会显示在成员区每个页面顶部；不需要时点 **Remove**。

### 4.3 创建邀请码（`/admin/invites`）

1. **Who is it for?** 选 Member、Student Leader、Alumni 或 Guest。
2. **How many people can use it?** 填 1 就是给一个学生专用；5、10、30 可以给一个班共用。
3. **Expires after** 选 1 week、30 days（默认）、90 days、6 months 或 Never。
4. 备注可选，比如 “Spring cohort”，只有管理员看得到。
5. 创建后会显示 **Invite code** 和 **Sign-up link**：点 **Copy code** 或 **Copy link** 发给学生，也可以打印带二维码的邀请卡
   （扫码会自动填好邀请码）。
6. 邀请码列表里可以随时 **Revoke invite**（作废）。

### 4.4 学生注册（`/signup`，或扫邀请卡二维码）

依次填写：

1. **Invite code**：用链接或二维码打开会自动填好。
2. **Display name**：名字加姓的首字母，比如 “Maya R.”。
3. **Username**：比如 `maya_r`。
4. **Password**。
5. **Grade**：6–11 年级，或 Adult / alumni。
6. **Are you 13 or older?**：只问学生。

然后勾选同意社区准则和隐私说明，点 **Join Civic Voices**，会直接进入 **My Hub**。
选了 **No, I'm 12 or younger** 的学生，账号状态是 **Waiting for parent**。

### 4.5 确认家长同意（12 岁及以下的学生）

- 有学生在等时，`/admin` 首页的 **Needs your attention** 会显示 “N members waiting for parent consent”，点 **Confirm** 进入
  `/admin/users?consent=pending`。
- 线下或通过邮件收到家长同意后，在这个学生那一行点 **Confirm consent**，再点 **Yes, consent received**。学生马上就能发帖
  （仍然受审核），也会收到通知。
- 也可以用那一行末尾的菜单 **Parent consent…** 把状态改成 Waiting for parent、Parent confirmed 或 Not needed。

### 4.6 指定学生干部

用 Student Leader 邀请码注册，或者在 `/admin/users` 那一行的菜单里选 **Change role…**，选 Student Leader，点 **Save role**。
对方会收到通知。界面会提醒：管理员权限只给可信的成年人，学生给 Student Leader 就够了。

## 5. 管理后台逐页说明（`/admin`）

左侧菜单按权限显示：学生干部只看到 Overview、Moderation、Reports、Meetings、Courses、Quizzes、Blog review；管理员看到全部。

### Overview（`/admin`）

- **Needs your attention** 是待办清单：待回复的反馈、待审核的帖子、未处理的举报、博客下架请求、等家长同意的成员、待审的博客、
  待批的志愿时长、注册已暂停、没有可用的邀请码。点每一项直接进入处理页面。
- **Next club meeting**：下一次例会，以及报名和签到人数。
- **At a glance**：成员数、可用邀请码、待审核数、未处理举报数。
- 下面还有 **Quick actions**、成员搜索、角色分布，以及 **Recent activity**（最近的操作记录，写成通俗的英文句子）。

### Feedback（`/admin/feedback`，仅管理员）

- 成员在任意页面点顶部 **Feedback** 按钮发来的反馈，类型有 **Something's broken**、**An idea**、**Content fix**、**Something else**。
- 你可以回复，也可以写成员看不到的内部备注，还能隐藏某条回复。
- 状态依次是 New → Seen → Planned → In progress → Done，或 Closed（暂不做）。
- 在 updates 页发布 “You said, we did” 更新，说明根据反馈做了什么。
- AI 开发助手（Copilot 集成会话）也能读反馈并回复，它的回复会标注 AI。反馈只有作者本人、管理员和 AI 助手看得到，而且 AI
  看不到真实姓名。

### Moderation（`/admin/moderation`）

等待审核的内容，包括论坛、问答、演讲日志和点评等。每条有三个按钮：

- **Approve**：直接通过。
- **Hide**：隐藏，可以写备注，之后还能再批准。
- **Don't approve**：不通过。作者会收到一条温和的私下通知，看不到你的备注。

博客不在这里审核，在 Blog review 里。

### Reports（`/admin/reports`）

成员用举报按钮提交的举报（保密，学生干部看不到举报人）。处理方式：

- **Hide & resolve**：隐藏内容，并关闭这条举报。
- **Dismiss report**：内容没问题，驳回举报。
- **Mark resolved**：已经用别的方式处理了，比如和学生谈过。

### Meetings（`/admin/meetings`）

列表显示本学期每一场例会（Upcoming / Past / All），以及 going、maybe、present 人数。这一页有 **Add a special meeting**
（加一场特别例会）和 **Calendar feed**。点进某一场（`/admin/meetings/<日期>`）可以：

- **签到**：在 **Keep it open for** 选 15、30 或 60 分钟，点 **Open check-in**，页面会显示大号签到码。
  - **Copy check-in link** 复制签到链接。
  - **Projector view** 是全屏投影，显示二维码、倒计时和已签到人数，按 Esc 退出。
  - **Close check-in** 提前结束签到。
  - **只能在例会当天开签到。**
- **出勤名单**：可以筛选和搜索，用 **Mark present** / **Mark absent** 手动补签或撤销；补签一样发 XP。
- **议程和纪要**：Agenda 会前给成员看，Minutes 会后写。
- **改时间地点**：会通知已经报名（RSVP）的人。
- **Send reminder**：每场例会只能发一次提醒。
- **其他**：
  - **Attendance CSV** 导出出勤表（不含邮箱）。
  - **Cancel meeting…** 取消例会，要写原因，会通知已报名的人；已经有人签到的例会不能取消。
  - **Restore meeting** 恢复已取消的例会。
  - 特别例会可以 **Delete special meeting**。

### Courses（`/admin/courses`）

**New course** 先建一个草稿课程，再 **Add lesson** 加课时（每课带小检查题），然后发布；可以用 **Preview course** 和
**Preview lesson** 预览。现在已经有 6 门课、30 个课时，都已发布。

### Quizzes（`/admin/quizzes`）

**Create quiz** 支持四种题型，可以写解析和资料来源。发布后会出现在 Practice 里，也能用于 Live Quiz。现在已经有 10 个测验、
120 道题。

### Blog review（`/admin/blog`）

筛选：In review / Changes requested / Published / Not published。点开一篇稿子：

- 待审稿子：
  - **Publish**：发布。被过滤器标记过的稿子要先勾选确认。
  - **Request changes**：退回修改，在 **Your note to the writer** 里写几句友善的意见，点 **Send note**。
  - **Decline**：拒绝。
- 已发布的稿子：
  - **View on the blog**：查看线上页面。
  - **Edit post**：直接修改线上稿。
  - **Unpublish**：撤下并退回作者。
- 作者请求下架时，页面顶部会有横幅提醒。

学生干部不能审核自己的稿子。

### Volunteer hours（`/admin/volunteer`，仅管理员）

- 默认显示待审队列，最早提交的在最前；也可以看 Approved、Not approved、All。
- **Approve**（备注可选）→ **Approve hours**：成员每小时得 10 XP 和 5 金币，累计 5 小时和 20 小时各有一枚徽章。
- **Don't approve** 必须写备注。决定之后还能改，已经发的 XP 不收回。
- `/admin/volunteer/opportunities` 管理志愿机会（现有 18 条核实过的 Bellevue/Eastside 机会）：**Add opportunity** 新增，
  也可以编辑、归档或恢复。不能写邮箱、电话、社交账号，只放官网链接。

### Members（`/admin/users`，仅管理员）

可以搜索，按角色、家长同意、账号状态筛选，并排序。每一行末尾的菜单：

- **Change role…**：改角色。
- **Parent consent…**：改家长同意状态。
- **Edit name & grade…**：改昵称和年级。
- **Reset password…**：生成临时密码，请当面交给学生，学生下次登录时必须改密码。
- **View activity**：在审计日志里查看此人的操作记录。
- **Pause account…**：暂停账号，可以设天数和原因（原因只有管理员看得到）；**Unpause account…** 恢复。
- **Delete account…**：永久删除，需要输入确认，无法撤销。只是想让学生休息一下的话，用暂停就行。

管理员不能改自己的角色；最后一个管理员不能被降级、暂停或删除。

### Invites（`/admin/invites`，仅管理员）

见 4.3。

### Settings（`/admin/settings`，仅管理员）

见 4.1 和 4.2。

### Audit log（`/admin/audit`，仅管理员）

谁在什么时候做了什么：成员、邀请码、审核、设置、例会、博客、志愿时长、反馈等。可以按人和操作类型筛选。

## 6. 成员区功能与操作（学生端）

左侧菜单分 5 组：Home、Learn、Community、Club、Play。

### Home

- **My Hub**（`/hub`）：
  - 顶部是问候语和当天提示，例会当天会提醒时间。
  - 私人统计：XP、金币、连续周数。
  - **Next club meeting** 卡片：可以直接 RSVP；签到开放时会出现 **Check in now**。
  - 各模块的小组件：继续学习、可以帮忙回答的问题、最近的讨论、志愿时长、出勤、博客草稿等。
  - 还有通知、徽章，以及每天一次的签到奖励。
- **Achievements**（`/hub/achievements`）：徽章、等级、XP 记录，以及 **Ways to earn XP**（每种行为能得多少 XP）。
- **Feedback**（`/feedback`）：自己发过的反馈和收到的回复；任意页面顶部都有 **Feedback** 按钮。
- 右上角：通知铃铛和头像菜单。个人设置在 `/hub/settings`：
  - **Profile**：昵称和头像。
  - **Privacy**：排行榜开关 **Show me on leaderboards**。
  - **Appearance**：浅色、深色或跟随系统。
  - **Password**：改密码。
- 个人主页 `/u/<用户名>`：别人只能看到昵称、头像、角色、年级和徽章；分数和进度只有本人和管理员看得到。

### Learn

- **Courses**（`/learn`）：6 门短课（写作、演讲、公民），每个课时后有 3 道小检查题，进度自动保存。
- **Practice**（`/practice`）：
  - 10 个测验，中途刷新可以接着做。
  - 每日挑战在 `/practice/daily`。
  - 做题记录在 `/practice/history`，只有自己看得到。
- **Live Quiz**（`/live`）：例会上大家一起玩的抢答。
  - 学生在 **Join your room** 里输入大屏上的 6 位 PIN 加入。
  - 主持流程（学生干部或管理员）：
    1. 点 **Host a quiz**，在 **Choose a published quiz** 里选一个已发布的测验。
    2. 大屏显示 PIN，等大家加入后点 **Start quiz**。
    3. 每题点 **Reveal answer** 公布答案，再点 **Next question**。
    4. 最后一题后点 **Finish & show results**。
  - 中途结束点 **Close room**。
  - 结果只公开自愿上榜的人。
- **Speech Studio**（`/speech`）：
  - 计时器 `/speech/timer`：绿、黄、红灯，可以全屏。
  - 即兴题抽签 `/speech/topics`：150 个 Table Topics。
  - 私人演讲日志：**Log a speech**（`/speech/log/new`）。
  - 在日志页 **Choose your reviewers** 最多邀请 5 位同学点评，可以随时 **Revoke** 撤回。
  - 被邀请点评的人在 `/speech/feedback` 里写点评。
  - 日志和点评都受审核。
- **Writing Lab**：还没开放（M5），点进去是 “coming soon” 页面。

### Community

- **Forum**（`/forum`）：
  - 7 个分区：Announcements（只有学生干部和管理员能发新帖）、Introductions、Speech Practice、Writing Workshop、Civic Ideas、
    Volunteering & Projects、Lounge。
  - 发帖：**Start a discussion** → 选分区，填 **Title** 和 **Your post**（支持 Markdown）→ **Post discussion**。预审核开启时，
    帖子会显示 **Awaiting approval**。
  - 回复：**Your reply** → **Post reply**。
  - 四种反应：点赞、庆祝、灵感、爱心。
  - 作者可以编辑或删除自己的帖子。学生干部和管理员在 **More actions for this discussion** 菜单里可以置顶（**Pin to top**）、
    锁帖（**Lock replies**），以及批准或隐藏。
  - 有关键字搜索，每条内容都有举报按钮。
- **Q&A**（`/qa`）：
  - 提问：**Ask a question**（`/qa/ask`）→ 填 **Your question** 和 **Details (optional)**，选 1–3 个主题（Writing、Speaking、
    Civics、Volunteering、Club、Site help、Other）。打开 **Ask the advisor** 会通知管理员。最后点 **Post question**。
  - 回答：**Your answer** → **Post answer**。
  - 大家可以给答案点 **Helpful**；提问者可以 **Accept answer** 采纳一个答案（也能 **Unaccept**）。
  - 列表筛选：All、Unanswered、Answered、Mine。
- **Yearbook**：还没开放（M5）。
- **Blog Studio**（`/studio/blog`）：
  - 写稿：**New post** → 填 **Title**、**Summary (optional)**、**Your post**（Markdown），选封面 emoji 和颜色、最多 3 个主题。
  - 投稿：**Save draft** → **Submit for review** → **Send for review**。正文至少 200 个字符才能投稿。
  - 审稿人要求修改时，会看到审稿意见，改完点 **Resubmit for review**。
  - 审核中的稿子可以撤回（Withdraw），没发布的稿子可以删除，已发布的可以 **Ask to take it down**（请求下架）。
  - 公开博客 `/blog` 只显示昵称，没有评论区。

### Club

- **Meetings**（`/meetings`）：
  - 下一次例会：倒计时、**Will you be there?**（Going / Maybe / Can't make it）、匿名的 “N going”、**Add to calendar**。
  - 按月列出本学期所有例会，过去的例会可以看纪要。
  - 自己的出勤统计，只有自己看得到。
  - **签到**：例会时打开 `/meetings/check-in`，输入投影上的 6 位码（或者扫二维码），点 **Check in**，看到 “You're checked in!”
    就成功了，会得到 XP。第一次出勤、整月全勤还有徽章。
- **Volunteer**（`/volunteer`）：
  - 18 条核实过的志愿机会，可以按类别（Environment、Community、Education、Civic、Arts、Health）和年龄筛选。
  - 详情页有对方官网链接（在新标签页打开）和 **Log hours here**。每个列表都会提醒先和家长商量。
  - 记录时长（`/volunteer/hours`）：填 **Where did you serve?**、**What did you do?**、**Date**（一年以内，不能是未来的日期）、
    **Hours**（0.25–12，按 15 分钟一档，每天最多 12 小时）、**Reflection (optional)**，点 **Log hours**。
  - 等待审核时可以修改或删除；批准后进入服务记录 `/volunteer/summary`，按学年分组，可以 **Print or save as PDF**。

### Play

Farm、Kitchen、Arcade 属于 M4，**已暂停开发**。菜单里还看得到，点进去是 “coming soon” 页面。

## 7. 常用操作流程

**7.1 每周例会签到（例会当天）**

1. 在 `/admin/meetings` 点开今天的例会。
2. **Keep it open for** 选 30 分钟，点 **Open check-in**，再点 **Projector view** 投到大屏上。
3. 学生用手机扫二维码，或打开 `/meetings/check-in` 输入 6 位码。
4. 名单里实时显示已签到的人。没带手机的学生，用 **Mark present** 帮他补签。
5. 结束后点 **Close check-in**，需要的话再导出 **Attendance CSV**。

学期从 2027-01-05 开始，每周二 4:20–5:20 PM，共 21 次。学期开始前想试签到，就先 **Add a special meeting** 加一场今天的
特别例会，试完删掉。

**7.2 放假或临时取消例会**

在 `/admin/meetings` 点开那一场，点 **Cancel meeting…**，写原因（例如 “No meeting — spring break”）。已经报名的成员会收到通知，
日历订阅里也会显示已取消。需要恢复时点 **Restore meeting**。也可以同时在 Settings 发一条 **Important** 公告。

**7.3 主持 Live Quiz**：见第 6 节 Learn → Live Quiz。

**7.4 审核学生博客**

1. 在 `/admin/blog` 的 In review 里点开稿子，读完。
2. 写得好就点 **Publish**；需要修改就点 **Request changes**，写具体又友善的意见。
3. 作者请求下架时点 **Unpublish**。

**7.5 处理举报**：在 `/admin/reports` 先看内容。确实违规就 **Hide & resolve**；没问题就 **Dismiss report**；已经线下沟通过就
**Mark resolved**。

**7.6 预审核模式下批准帖子**：在 `/admin/moderation` 逐条 **Approve**、**Hide** 或 **Don't approve**。也可以在帖子页面上，
直接用 **More actions** 菜单里的 Approve。

**7.7 批准志愿时长**：在 `/admin/volunteer` 核对时长、日期和机构。合理就 **Approve** → **Approve hours**；不合理就
**Don't approve**，并写清楚原因，比如 “请把每个周六分开记录”。

**7.8 学生忘记密码**：在 `/admin/users` 找到学生，菜单里选 **Reset password…** → **Reset password**，复制临时密码当面交给学生。
学生登录后会被要求设新密码。

**7.9 暂停或删除账号**：违反准则时，在菜单里选 **Pause account…**（可以设天数，原因只有管理员看得到）；恢复用
**Unpause account…**。**Delete account…** 无法撤销，一般用暂停就够了。

**7.10 添加第二个管理员（建议做）**

1. 用 Member 或 Student Leader 邀请码，请那位老师注册一个账号。
2. 在 `/admin/users` 那一行的菜单里选 **Change role…**，选 **Advisor / Admin**，点 **Save role**。
3. 以后两位管理员可以互相重置密码，也可以互相批准志愿时长。

**7.11 学期之间暂停注册**：在 Settings 把 **Sign-ups with invite codes** 改成 **Paused**；下学期开学再改回 Open。

**7.12 查看某人做过什么**：在 `/admin/users` 的菜单里选 **View activity**，或者直接打开 `/admin/audit` 筛选。

**7.13 回复成员反馈**：在 `/admin/feedback` 打开一条反馈，回复并修改状态。也可以让集成者 Copilot 会话 “查看反馈”，AI 会帮忙回复，
回复会标注 AI。

## 8. 安全与隐私规则（设计上的硬性要求）

- 没有私信。学生不能上传图片和文件（博客封面用 emoji）。任何地方都不显示邮箱。
- 学习进度、分数、志愿时长都是私密的，只有本人和管理员看得到。例会出勤是本人、学生干部和管理员能看到；其他成员只能看到
  匿名的人数。
- 排行榜完全自愿，要在个人设置里自己打开。
- 12 岁及以下的学生，要管理员确认家长同意后才能发帖。
- 所有学生发布的内容都有审核状态和举报按钮。词语和个人信息过滤器会自动拦下可疑内容等待审核。
- 公开博客和 RSS 只显示昵称；学生可以请求下架自己的文章。
- 学生干部不能审核自己的内容，也看不到是谁举报的。
- 网站不发邮件，所有提醒都是站内通知（右上角铃铛）。

## 9. 目前还没有的功能

- **M4 Play**（Farm、Kitchen、Arcade、排行榜玩法、社团目标）：owner 2026-12-06 决定暂停，没有明确要求之前不做。
- **M5**：Writing Lab、Yearbook、自定义域名、监控告警等。
- 待办和已知问题见 `docs/PROJECT_PLAN.md` 第 3 节 Backlog。

## 10. 运维速查

- **部署**：推送到 `main` 后，GitHub Actions 依次跑 lint、类型检查、单元测试、构建和浏览器测试，通过后自动部署新版本。
  只改文档不会触发部署。
- **自动迁移**：新版本容器启动时会自动做数据库迁移和初始数据，不会覆盖已有数据或管理员密码。
- **检查是否正常**：
  - 打开 `/api/health`。
  - Azure 门户 → `ca-civic-voices` → Revisions（版本）、Log stream（实时日志）。
  - GitHub → Actions（部署记录）。
- **本机密钥文件**（不要发给别人，不要提交到 Git）：
  - `C:\Users\xiangz\.civic-voices\azure-params.json`：数据库、管理员、登录相关的密钥。
  - `C:\Users\xiangz\.civic-voices\agent-api.json`：AI 反馈助手的 token。
- **要改需求或修 bug**：直接在 Copilot 集成会话里说。成员也可以用 Feedback 按钮，集成会话每次开始都会先看反馈。
- **更多信息**：进度和计划见 `docs/PROJECT_PLAN.md`，产品设计和决策记录见 `docs/PRODUCT_DESIGN.md`，技术约定见
  `docs/ARCHITECTURE.md`。
