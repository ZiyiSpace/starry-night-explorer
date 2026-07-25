# 月球跳高可玩切片 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (\`- [ ]\`) syntax for tracking.

**Goal:** 交付标题页、手账菜单、单一启动台月球跳高与知识卡片的可构建 H5 闭环。

**Architecture:** 以独立于 Phaser 的跳跃状态机承载重力积分、输入缓冲和目标事件；场景只负责资源、输入和渲染。星体预设与本地进度独立封装，避免物理和浏览器存储泄漏到 UI。

**Tech Stack:** TypeScript、Phaser 4、Vite、Vitest、Playwright。

## Global Constraints

- 单一启动台；预设选择必须同步改变天体视觉、显示重力和实际重力。
- \`Space\`、\`ArrowUp\`、屏幕点击等价；起跳 \`400px/s\`，缓冲 \`100ms\`，离地宽限 \`50ms\`。
- 地球 \`980px/s²\`、月球 \`162px/s²\`、火星 \`371px/s²\`；目标线在启动台上方 \`310px\`。
- 不实现连续滑块、LLM、轨道、音频或网络功能。

---

## File Structure

| Path | Responsibility |
| --- | --- |
| \`src/game/celestialBodies.ts\` | 三个受限星体预设和目标常量。 |
| \`src/game/GravityJumpController.ts\` | 可测试跳跃状态机。 |
| \`src/services/ProgressStore.ts\` | 注入式本地进度读写。 |
| \`src/scenes/*.ts\` | Phaser 资源、路由和渲染层。 |
| \`src/ui/SceneUi.ts\` | 固定尺寸交互控件。 |
| \`tests/**/*.test.ts\` | 单元和场景模块测试。 |
| \`tests/e2e/moon-jump.spec.ts\` | 真实浏览器玩家流程。 |

### Task 1: 测试工具与跳跃核心

**Files:**
- Modify: \`package.json\`, \`package-lock.json\`
- Create: \`src/game/celestialBodies.ts\`, \`src/game/GravityJumpController.ts\`
- Create: \`tests/game/GravityJumpController.test.ts\`

**Interfaces:** \`GravityJumpController({ floorY, targetY, gravity })\`, \`requestJump(nowMs)\`, \`step(deltaSeconds, nowMs)\` and \`CELESTIAL_BODIES\`.

- [ ] **Step 1: 添加测试命令与 Vitest**

Run \`npm install --save-dev vitest\` and add:

\`\`\`json
"test": "vitest run",
"test:watch": "vitest"
\`\`\`

- [ ] **Step 2: 写失败测试**

Create \`tests/game/GravityJumpController.test.ts\`:

\`\`\`ts
it('lets a moon jump cross the target that earth cannot reach', () => {
  expect(simulate(CELESTIAL_BODIES.earth.gravity).reachedTarget).toBe(false);
  expect(simulate(CELESTIAL_BODIES.moon.gravity).reachedTarget).toBe(true);
});

it('consumes a press buffered before landing', () => {
  const jump = new GravityJumpController({ floorY: 600, targetY: 290, gravity: 980 });
  jump.requestJump(0);
  stepUntilDescending(jump);
  jump.requestJump(720);
  expect(jump.step(0.016, 736).velocityY).toBeLessThan(0);
});
\`\`\`

- [ ] **Step 3: 运行失败测试**

Run \`npm test -- tests/game/GravityJumpController.test.ts\`.

Expected: FAIL because the imported modules do not exist.

- [ ] **Step 4: 最小实现**

Create the following public configuration:

\`\`\`ts
export const TARGET_HEIGHT = 310;
export const CELESTIAL_BODIES = {
  earth: { id: 'earth', name: '地球', gravityLabel: '9.8 m/s²', gravity: 980, color: 0x4a90d9 },
  moon: { id: 'moon', name: '月球', gravityLabel: '1.62 m/s²', gravity: 162, color: 0xd7d7c8 },
  mars: { id: 'mars', name: '火星', gravityLabel: '3.71 m/s²', gravity: 371, color: 0xc85b48 },
} as const;
\`\`\`

Implement positive-down coordinates, landing clamp, fixed \`-400\` launch velocity, target crossing and one \`targetReachedThisFrame\` event. Keep a \`bufferedUntil\` timestamp; consume it on the first landing before it expires.

- [ ] **Step 5: Verify and commit**

Run:

\`\`\`bash
npm test -- tests/game/GravityJumpController.test.ts
git add package.json package-lock.json src/game tests/game
git commit -m "feat: add gravity jump core"
\`\`\`

Expected: test PASS.

### Task 2: 可恢复进度存储

**Files:**
- Create: \`src/services/ProgressStore.ts\`, \`tests/services/ProgressStore.test.ts\`

**Interfaces:** \`load(): PlayerProgress\` and \`completeMoonJump(): PlayerProgress\` with \`moonJumpCompleted\` plus \`unlockedKnowledgeIds\`.

- [ ] **Step 1: 写失败测试**

\`\`\`ts
it('falls back for invalid JSON', () => {
  const storage = memoryStorage('{');
  expect(new ProgressStore(storage).load()).toEqual({ moonJumpCompleted: false, unlockedKnowledgeIds: [] });
});

it('persists the moon card only once', () => {
  const store = new ProgressStore(memoryStorage());
  store.completeMoonJump(); store.completeMoonJump();
  expect(store.load().unlockedKnowledgeIds).toEqual(['gravity-difference']);
});
\`\`\`

- [ ] **Step 2: 验证失败并实现**

Run \`npm test -- tests/services/ProgressStore.test.ts\`; it must fail for the missing module. Implement against an injected \`getItem\`/\`setItem\` interface, reject malformed shapes, and deduplicate the knowledge ID.

- [ ] **Step 3: Verify and commit**

\`\`\`bash
npm test -- tests/services/ProgressStore.test.ts
git add src/services tests/services
git commit -m "feat: persist moon jump progress"
\`\`\`

Expected: test PASS.

### Task 3: 标题和手账入口

**Files:**
- Modify: \`src/main.ts\`, \`src/scenes/BootScene.ts\`
- Create: \`src/scenes/PreloadScene.ts\`, \`src/scenes/TitleScene.ts\`, \`src/scenes/MenuScene.ts\`, \`src/scenes/MoonJumpScene.ts\`, \`src/scenes/KnowledgeScene.ts\`, \`src/ui/SceneUi.ts\`
- Create: \`tests/scenes/sceneModules.test.ts\`

**Interfaces:** scene keys are \`BootScene\`, \`PreloadScene\`, \`TitleScene\`, \`MenuScene\`, \`MoonJumpScene\`, \`KnowledgeScene\`; \`SceneUi.button(scene, x, y, label, handler)\` creates a fixed-size button.

- [ ] **Step 1: 写失败模块测试**

\`\`\`ts
import { expect, it } from 'vitest';
import { PreloadScene } from '../../src/scenes/PreloadScene';
import { TitleScene } from '../../src/scenes/TitleScene';
import { MenuScene } from '../../src/scenes/MenuScene';
import { MoonJumpScene } from '../../src/scenes/MoonJumpScene';
import { KnowledgeScene } from '../../src/scenes/KnowledgeScene';

it('exports every registered scene', () => expect([PreloadScene, TitleScene, MenuScene, MoonJumpScene, KnowledgeScene]).toHaveLength(5));
\`\`\`

- [ ] **Step 2: 验证失败并实现启动流**

Run \`npm test -- tests/scenes/sceneModules.test.ts\`, expecting missing-module failure. \`PreloadScene\` loads the four \`/assets/ui/\` assets. \`TitleScene\` displays \`首页.png\` edge-to-edge and routes click, \`Space\`, or \`Enter\` to \`MenuScene\`. \`MenuScene\` renders the notebook asset on the background, a “开始冒险” button to \`MoonJumpScene\`, and a “收集图鉴” button to \`KnowledgeScene\` in gallery mode. Add minimal \`MoonJumpScene\` and \`KnowledgeScene\` classes that render their title and can be registered; Task 4 replaces their contents. Register only real scene modules in \`main.ts\`.

- [ ] **Step 3: Verify and commit**

\`\`\`bash
npm test -- tests/scenes/sceneModules.test.ts
npm run typecheck
npm run build
git add src tests/scenes
git commit -m "feat: add title and notebook menu flow"
\`\`\`

Expected: all commands PASS; no missing-scene error remains.

### Task 4: 月球跳高与知识卡片

**Files:**
- Modify: \`src/scenes/MoonJumpScene.ts\`, \`src/scenes/KnowledgeScene.ts\`
- Create: \`tests/game/moonJumpCompletion.test.ts\`

**Interfaces:** \`MoonJumpScene\` persists success then starts \`KnowledgeScene\` with \`{ mode: 'completion' }\`; gallery navigation uses \`{ mode: 'gallery' }\`.

- [ ] **Step 1: 写单次成功事件的失败测试**

\`\`\`ts
it('emits one target event for a moon run', () => {
  const jump = moonController(); jump.requestJump(0);
  const events = simulate(jump).filter((state) => state.targetReachedThisFrame);
  expect(events).toHaveLength(1);
});
\`\`\`

- [ ] **Step 2: 验证红灯并实现游戏场景**

Run \`npm test -- tests/game/moonJumpCompletion.test.ts\`, expecting the controller to lack the one-shot event. Add it, then draw the background, one launch platform, astronaut rectangle, target line and large circular placeholder planet. Fixed-size top-right controls select 地球/月球/火星 and update gravity, color and \`重力加速度：<label>\`. Bind pointer, \`Space\`, and \`ArrowUp\`. Show the earth-apex hint only once; on moon target event persist then change scene.

- [ ] **Step 3: 实现知识页并验证**

Use \`2级页面.jpg\` as the centered card. Show the discovery text by default; “为什么” reveals the plain explanation; “深入探索” reveals \`g = G·M/r²\` and high-school context. Include “重试” and “返回菜单”. Then run \`npm test\`, \`npm run typecheck\`, and \`npm run build\`.

Expected: every command PASS.

- [ ] **Step 4: Commit**

\`\`\`bash
git add src tests
git commit -m "feat: add moon jump playable level"
\`\`\`

### Task 5: 浏览器验收

**Files:**
- Create: \`tests/e2e/moon-jump.spec.ts\`
- Modify: \`README.md\`

**Interfaces:** test path is title -> menu -> earth hint -> moon success -> knowledge card.

- [ ] **Step 1: 写浏览器流程**

Use Playwright at \`1280x720\` to click through visible labels, trigger the earth hint, select 月球, trigger success, and assert the discovery text. At \`390x844\`, assert nonzero canvas dimensions and no horizontal overflow.

- [ ] **Step 2: Run browser verification**

Start \`npm run dev -- --host 127.0.0.1\` and run the exact command prescribed by the local Playwright skill. Capture desktop and mobile screenshots; correct only observed visual or interaction defects.

- [ ] **Step 3: Final verification and commit**

Add the first playable level to README. Run \`npm test\`, \`npm run typecheck\`, \`npm run build\`, \`git diff --check\`, and \`git status --short\`. All commands must exit \`0\`. Then commit \`README.md\` and \`tests/e2e\` with \`test: verify moon jump player flow\`.
