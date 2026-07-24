# 星空探索家仓库整理 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 将 Kiro 创建的嵌套 Phaser 工程整理为仓库根目录的可构建 H5 应用，并保留所有产品文档和美术资料。

**Architecture:** 应用源代码、Vite 配置和包清单从 `starfield-explorer/` 提升至 Git 根目录。静态素材放进 Vite 的 `public/assets/ui/`，当前和历史需求文档分别放进 `docs/product/` 与 `docs/archive/`；根目录 `.gitignore` 排除可再生依赖和构建文件。

**Tech Stack:** TypeScript、Vite、Phaser、npm、Git。

## Global Constraints

- 不删除任何 PRD 或 UI 素材内容；历史 Cocos 方案必须保留在归档中。
- 不迁移或提交 `node_modules/`、`dist/`、`.vite/`、`.env*`。
- 保留现有 Phaser 依赖版本；本次不改动关卡玩法、物理参数或素材像素内容。
- README 必须以 Phaser/Vite 和 `docs/product/PRD.md` 为当前项目事实来源。

---

## File Structure

| Path | Responsibility |
| --- | --- |
| `src/` | Kiro 遗留的 Phaser TypeScript 启动代码和后续游戏源码。 |
| `public/assets/ui/` | 由 Vite 原样提供的现有 UI 参考图。 |
| `docs/product/PRD.md` | 当前的 Phaser MVP 产品需求（原 `PRDv3.1.md`）。 |
| `docs/archive/` | PRD v1、v2 和原始 Cocos PRD 的历史记录。 |
| `.gitignore` | 排除依赖、产物和仅本地环境文件。 |
| `package.json` | 根目录 npm 脚本及 Phaser/Vite 依赖。 |
| `README.md` | 当前技术栈、文档入口和本地命令。 |

### Task 1: 提升应用文件并排除可再生目录

**Files:**
- Create: `.gitignore`
- Move: `starfield-explorer/index.html` -> `index.html`
- Move: `starfield-explorer/package.json` -> `package.json`
- Move: `starfield-explorer/package-lock.json` -> `package-lock.json`
- Move: `starfield-explorer/tsconfig.json` -> `tsconfig.json`
- Move: `starfield-explorer/vite.config.ts` -> `vite.config.ts`
- Move: `starfield-explorer/src/` -> `src/`

**Interfaces:**
- Consumes: Vite 默认从根目录解析 `index.html` 和 `/src/main.ts`。
- Produces: 根目录 `npm` 工程，供后续 `npm run typecheck` 和 `npm run build` 使用。

- [ ] **Step 1: 创建忽略规则**

Create `.gitignore` exactly as follows:

```gitignore
node_modules/
dist/
.vite/
.env
.env.*
!.env.example
*.log
.DS_Store
```

- [ ] **Step 2: 移动可版本控制的应用文件**

Run:

```bash
mv starfield-explorer/index.html starfield-explorer/package.json starfield-explorer/package-lock.json starfield-explorer/tsconfig.json starfield-explorer/vite.config.ts .
mv starfield-explorer/src .
```

Expected: 根目录含 `index.html`、`package.json`、`package-lock.json`、`tsconfig.json`、`vite.config.ts` 和 `src/`；`starfield-explorer/node_modules/` 保持原位置，未移动也未删除。

- [ ] **Step 3: 验证忽略规则覆盖依赖和构建产物**

Run:

```bash
git check-ignore -v starfield-explorer/node_modules/phaser/package.json dist/index.html
```

Expected: 两行均显示 `.gitignore` 的匹配规则。

- [ ] **Step 4: 提交根目录应用结构**

Run:

```bash
git add .gitignore index.html package.json package-lock.json tsconfig.json vite.config.ts src
git commit -m "chore: move Phaser app to repository root"
```

Expected: 提交中不包含 `node_modules/` 或 `dist/`。

### Task 2: 整理素材和产品资料

**Files:**
- Move: `UI/` -> `public/assets/ui/`
- Move: `PRDv3.1.md` -> `docs/product/PRD.md`
- Move: `PRDv2.md` -> `docs/archive/PRD-v2.md`
- Move: `prdv1.md` -> `docs/archive/PRD-v1-phaser-draft.md`
- Create: `docs/archive/PRD-v1-cocos.md` (content from `origin/main:prd.md`)
- Delete: `prd.md` (already deleted in working tree; preserve its content through the archive copy)

**Interfaces:**
- Consumes: existing local documents and four image assets; `origin/main:prd.md` is the canonical source for the old Cocos document.
- Produces: unambiguous documentation paths for README and future development.

- [ ] **Step 1: 建立目标目录并移动现行资料**

Run:

```bash
mkdir -p public/assets docs/product docs/archive
mv UI public/assets/ui
mv PRDv3.1.md docs/product/PRD.md
mv PRDv2.md docs/archive/PRD-v2.md
mv prdv1.md docs/archive/PRD-v1-phaser-draft.md
git show origin/main:prd.md > docs/archive/PRD-v1-cocos.md
```

Expected: `public/assets/ui/` 包含 4 个素材文件，`docs/product/PRD.md` 为当前需求，历史 Cocos 内容只在 `docs/archive/PRD-v1-cocos.md` 保留。

- [ ] **Step 2: 验证文档和素材均被保留**

Run:

```bash
find public/assets/ui -maxdepth 1 -type f | wc -l
find docs/product docs/archive -maxdepth 1 -type f | sort
git diff --numstat -- prd.md docs/archive/PRD-v1-cocos.md
```

Expected: 素材计数为 `4`；`docs/product` 有 1 个当前 PRD、`docs/archive` 有 3 个历史 PRD；原 `prd.md` 的删除由同内容归档补偿。

- [ ] **Step 3: 提交资料归档**

Run:

```bash
git add -A docs public/assets
git add -u -- prd.md
git commit -m "docs: organize product requirements and assets"
```

Expected: Git 显示 PRD 和素材的移动/新增，不出现素材删除或内容丢失。

### Task 3: 建立可用的根目录命令与项目入口

**Files:**
- Modify: `package.json`
- Modify: `README.md`

**Interfaces:**
- Consumes: 根目录 Vite 工程、当前 PRD 路径、现有 `devDependencies`。
- Produces: `npm run dev`、`npm run typecheck`、`npm run build` 和面向协作者的正确运行指引。

- [ ] **Step 1: 写入最小 npm 脚本配置**

In `package.json`, replace the `scripts` object with:

```json
"scripts": {
  "dev": "vite",
  "typecheck": "tsc --noEmit",
  "build": "npm run typecheck && vite build"
}
```

- [ ] **Step 2: 更新 README 项目信息**

Replace the old Cocos-specific status and technical-stack statements with this content:

~~~~markdown
## 项目状态

- **当前阶段**：Phaser MVP 开发中
- **当前需求**：[PRD v3.1](./docs/product/PRD.md)
- **历史方案**：[归档 PRD](./docs/archive/)

## 本地开发

```bash
npm install
npm run dev
npm run build
```

## 技术栈

- **游戏引擎**：Phaser + TypeScript
- **构建工具**：Vite
- **发布平台**：H5 网页
~~~~

- [ ] **Step 3: 验证说明链接和脚本定义**

Run:

```bash
node -e "const p=require('./package.json'); if (!['dev','typecheck','build'].every((key) => p.scripts[key])) process.exit(1)"
rg -n "docs/product/PRD.md|Phaser \+ TypeScript|npm run build" README.md
```

Expected: 两个命令均以退出码 `0` 完成。

- [ ] **Step 4: 提交命令和说明更新**

Run:

```bash
git add package.json README.md
git commit -m "docs: document Phaser development workflow"
```

Expected: README 不再把 Cocos Creator 表述为当前技术方案。

### Task 4: 在根目录重新安装依赖并验证构建

**Files:**
- Modify: `package-lock.json` (only if npm changes its normalized lockfile)
- Create: `dist/` (ignored build output)

**Interfaces:**
- Consumes: 根目录 `package.json`、`src/main.ts`、Vite 配置。
- Produces: 可审查的 TypeScript 诊断或成功构建；不隐瞒 Kiro 遗留源码缺失问题。

- [ ] **Step 1: 安装根目录依赖**

Run:

```bash
npm install
```

Expected: 根目录生成被 `.gitignore` 排除的 `node_modules/`，且 `package-lock.json` 与 `package.json` 一致。

- [ ] **Step 2: 运行类型检查并记录当前实际结果**

Run:

```bash
npm run typecheck
```

Expected: 若 Kiro 遗留的 `PreloadScene`、`TitleScene`、`MenuScene`、`GameScene`、`CodexScene` 仍不存在，命令失败并准确报告这些模块缺失；不要在这次整理任务中伪造空场景来掩盖问题。

- [ ] **Step 3: 尝试生产构建并记录当前实际结果**

Run:

```bash
npm run build
```

Expected: 在缺失场景尚未实现的前提下，构建同样失败；失败输出成为随后“启动流程与第一个关卡”实现任务的验收基线。

- [ ] **Step 4: 验证依赖和构建产物未被 Git 跟踪**

Run:

```bash
git status --short
git check-ignore -v node_modules/phaser/package.json dist/index.html
```

Expected: 状态不列出 `node_modules/` 或 `dist/`；第二个命令显示对应忽略规则。

- [ ] **Step 5: 提交锁文件规范化（仅在变更时）**

Run:

```bash
git diff --quiet -- package-lock.json || (git add package-lock.json && git commit -m "chore: normalize root dependency lockfile")
```

Expected: 没有锁文件变化时不会创建空提交；存在变化时仅提交 `package-lock.json`。

## Final Verification

- [ ] Run `git diff --check` and expect no whitespace errors.
- [ ] Run `git ls-files | rg '(^|/)(node_modules|dist)/'` and expect no output.
- [ ] Run `find public/assets/ui -maxdepth 1 -type f | wc -l` and expect `4`.
- [ ] Run `git status --short` and ensure every remaining entry is either an intentional root-code issue to be addressed next or no entry at all.
