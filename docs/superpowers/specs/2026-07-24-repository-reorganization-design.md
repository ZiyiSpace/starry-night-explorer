# 星空探索家仓库整理设计

## 目标

将当前“文档仓库 + 未追踪的嵌套 Phaser 工程”整理为单一、可构建、可维护的 H5 游戏仓库。根目录成为 Vite/Phaser 应用根，产品与历史资料被明确区分，所有运行时依赖均不纳入版本控制。

## 现状与依据

- 远程 `main` 只包含 `README.md`、`prd.md` 与协作说明，尚未有游戏源码。
- 本地 `starfield-explorer/` 包含 Kiro 创建的 Vite/Phaser 工程及 130MB 未追踪依赖目录。
- 本地 `UI/` 含四张可用素材；`PRDv3.1.md` 是当前 Phaser MVP 定义。
- 远程 `prd.md` 采用 Cocos Creator 方案，保留为设计演进记录，不作为现行需求。

## 目标结构

```text
/
  src/                    Phaser TypeScript 源码
  public/assets/ui/        现有 UI 素材
  tests/                   自动化测试
  docs/product/PRD.md      当前产品需求（PRDv3.1）
  docs/archive/            历史 PRD 与方案
  index.html
  package.json
  vite.config.ts
  tsconfig.json
  .gitignore
  README.md
```

## 迁移规则

1. 把 `starfield-explorer` 中的应用配置与源码提升至仓库根目录；不迁移 `node_modules` 或未来构建产物。
2. 将 `UI/` 移至 `public/assets/ui/`，保留原文件名和内容，避免无必要的素材损失或引用变更。
3. 将 `PRDv3.1.md` 移至 `docs/product/PRD.md`，将 `PRDv2.md`、`prdv1.md` 和原 `prd.md` 内容归档至 `docs/archive/`。
4. 补齐 `.gitignore`，至少忽略 `node_modules/`、`dist/`、Vite 临时文件及本地环境文件。
5. 更新 README，使其反映 Phaser/Vite 技术栈、当前 PRD 和本地启动/构建命令。

## 非目标

- 本次不改动关卡玩法、物理参数或素材美术。
- 本次不删除任何 PRD 内容；仅移动或复制到历史归档。
- 本次不将当前工程切换到另一个游戏引擎。现有 Phaser 依赖会先保留，待首个可玩切片验证后再评估版本策略。

## 验证

整理后，根目录应能执行依赖安装、TypeScript 检查与 Vite 构建；Git 状态中不应出现 `node_modules` 或 `dist`。README 中的入口命令和文档链接应指向新位置。
