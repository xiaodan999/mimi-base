# 参与开发

个人项目，但按下面的流程贡献。代码规则见 `AGENTS.md`；具体约束在测试和
`scripts/` 的检查脚本里。

## 环境准备

```bash
bun install
bun run install:server
cp .env.example .env
bun run setup:hooks   # 每次 clone 跑一次，启用 pre-commit 和 commit-msg
```

## Worktree

- `master` 始终保持可部署。一个主题一个 worktree、一个分支，不要复用目录或
  分支名。
- 约定：目录 `../mimi-base-<topic>`，分支 `feat/<topic>`。

```bash
cd <repo>
git worktree add -b feat/<topic> ../mimi-base-<topic> master
cd ../mimi-base-<topic>
bun install --frozen-lockfile
bun run install:server
cp .env.example .env
```

- 每个 worktree 有自己的 `pocketbase/pb_data/`。端口被占用时 `dev:all` 会
  自动往后挑，固定的端口写在各自的 `.env`。
- 主 checkout（`git worktree list` 的第一项）只读：需要写代码时在自己的
  worktree 里做。不要碰别人未提交的改动；不要在主 checkout 里跑会重写
  `app/routeTree.gen.ts` 的 dev server。
- 切走或删除 worktree 前先停掉它的 dev server / preview。

## 落地

`master` 保持线性：先 rebase 到 `origin/master`，再 fast-forward。

```bash
# worktree 里
git fetch origin
git rebase origin/master
bun run typecheck && bun run test

# 主 checkout
git switch master
git merge --ff-only feat/<topic>
git push   # 用户要求时
```

- `--ff-only` 拒绝说明分支不在 `master` 顶端，重新 rebase；不要把 `master`
  merge 进功能分支，也不要制造 merge commit。
- 生成的冲突（`app/routeTree.gen.ts`、`bun.lock`）取 `master` 的一侧再重新
  生成：`bun install`，让 dev server 重写 route tree。不要手工合并。
- 已 push 的分支或已在别处 checkout 的分支不要 rebase；需要时用
  `--force-with-lease`。
- 分支合并并 push 后立即删掉对应 worktree 和分支（确认工作区干净）。未合并
  或有未提交改动的 worktree 保持原样。

## 提交信息

conventional、祈使句、短：

```text
fix(feed): insert a newline in the comment box

Enter now inserts a newline; only the send button posts.

Closes #99
```

标题不超过 72 字符，正文最多两行（`Closes/Fixes/Refs #N` 不算）。提交时
`commit-msg` 钩子会运行 `scripts/check-commits.ts`；CI 也会检查最后一个提交。
不要为了缩短信息重写已经在 `master` 上的提交。

## 验证

```bash
bun run typecheck
bun run test
bun run test:pb      # 真实 PocketBase 迁移/钩子
bun lint
bun fmt --check
bun run build
bun run compile:server  # Bun AOT 服务端
bun run preview      # 生产布局；用 /home?dev=test 登录
```

不要把 `scripts/bundle-budget.json`、覆盖率下限或策略测试改松来让改动通过。
