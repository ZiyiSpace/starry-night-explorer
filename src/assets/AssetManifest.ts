/**
 * 美术生产注册表。
 *
 * 尺寸以 640×360 美术基准为准，运行时在 1280×720 画布上做 2 倍整数缩放。
 * expectedPath 是 public/ 下的预期路径；带 {layer} 的条目要求每层单独输出同尺寸 PNG。
 */

export type AssetScope =
  | 'map'
  | 'character'
  | 'ui'
  | 'vfx'
  | 'L02'
  | 'L03'
  | 'L04'
  | 'L05'
  | 'L06'
  | 'L07';

export type AssetPlaceholderType =
  | 'background-gradient'
  | 'panel-rectangle'
  | 'primitive-character'
  | 'primitive-icon'
  | 'circle-body'
  | 'line-path'
  | 'particle-burst'
  | 'none';

export interface AssetRecommendedSize {
  width: number;
  height: number;
  unit: 'per-layer' | 'per-frame' | 'sheet';
}

export interface AssetAnimationClip {
  name: string;
  frames: number;
}

export interface AssetAnchor {
  /**
   * 单帧左上角为 (0,0)，坐标单位为美术基准像素。
   */
  x: number;
  y: number;
  basis: 'top-left' | 'visual-center' | 'wall-center' | 'ground-center' | 'frame-base-center';
}

export interface AssetManifestEntry {
  id: string;
  scope: AssetScope;
  expectedPath: string;
  recommendedSize: AssetRecommendedSize;
  transparent: boolean;
  /**
   * 分层资产列出从后到前的层名；非分层资产使用空数组。
   */
  layers: readonly string[];
  /**
   * 静态资产为 1；动画表为所有动作的总帧数。
   */
  frameCount: number;
  clips: readonly AssetAnimationClip[];
  placeholder: AssetPlaceholderType;
  /**
   * 需要与碰撞体或墙面精确对齐的资产应声明固定锚点。
   * 未声明的旧资产继续使用加载器默认锚点。
   */
  anchor?: AssetAnchor;
}

const entry = (asset: AssetManifestEntry): AssetManifestEntry => asset;

export const ASSET_MANIFEST: readonly AssetManifestEntry[] = [
  // 地图全局资产
  entry({
    id: 'map.clean-background',
    scope: 'map',
    expectedPath: 'assets/game/map/background-{layer}.png',
    recommendedSize: { width: 640, height: 360, unit: 'per-layer' },
    transparent: false,
    layers: ['far', 'mid', 'near', 'fx-mask'],
    frameCount: 1,
    clips: [],
    placeholder: 'background-gradient',
  }),
  entry({
    id: 'map.level-node-set',
    scope: 'map',
    expectedPath: 'assets/game/map/level-nodes.png',
    recommendedSize: { width: 128, height: 112, unit: 'per-frame' },
    transparent: true,
    layers: [],
    frameCount: 7,
    clips: [{ name: 'level-nodes', frames: 7 }],
    placeholder: 'circle-body',
  }),
  entry({
    id: 'map.route-tiles',
    scope: 'map',
    expectedPath: 'assets/game/map/route-tiles.png',
    recommendedSize: { width: 24, height: 24, unit: 'per-frame' },
    transparent: true,
    layers: [],
    frameCount: 7,
    clips: [{ name: 'horizontal-vertical-corners-checkpoint', frames: 7 }],
    placeholder: 'line-path',
  }),
  entry({
    id: 'map.number-tag',
    scope: 'map',
    expectedPath: 'assets/game/map/number-tag.png',
    recommendedSize: { width: 56, height: 32, unit: 'sheet' },
    transparent: true,
    layers: [],
    frameCount: 1,
    clips: [],
    placeholder: 'panel-rectangle',
  }),
  entry({
    id: 'map.lock',
    scope: 'map',
    expectedPath: 'assets/game/map/lock.png',
    recommendedSize: { width: 32, height: 40, unit: 'per-frame' },
    transparent: true,
    layers: [],
    frameCount: 3,
    clips: [{ name: 'closed-unlocking-open', frames: 3 }],
    placeholder: 'primitive-icon',
  }),
  entry({
    id: 'map.star-slot',
    scope: 'map',
    expectedPath: 'assets/game/map/star-slot.png',
    recommendedSize: { width: 28, height: 28, unit: 'per-frame' },
    transparent: true,
    layers: [],
    frameCount: 6,
    clips: [{ name: 'empty-light-up-sparkle', frames: 6 }],
    placeholder: 'primitive-icon',
  }),
  entry({
    id: 'map.completion-state',
    scope: 'map',
    expectedPath: 'assets/game/map/completion-state-{layer}.png',
    recommendedSize: { width: 112, height: 112, unit: 'per-layer' },
    transparent: true,
    layers: ['green-glow', 'completion-stamp'],
    frameCount: 1,
    clips: [],
    placeholder: 'circle-body',
  }),

  // 角色
  entry({
    id: 'character.astronaut-turnaround',
    scope: 'character',
    expectedPath: 'assets/game/characters/astronaut-turnaround.png',
    recommendedSize: { width: 64, height: 64, unit: 'per-frame' },
    transparent: true,
    layers: [],
    frameCount: 4,
    clips: [{ name: 'front-side-back-three-quarter', frames: 4 }],
    placeholder: 'primitive-character',
  }),
  entry({
    id: 'character.astronaut-actions',
    scope: 'character',
    expectedPath: 'assets/game/characters/astronaut-actions.png',
    recommendedSize: { width: 64, height: 64, unit: 'per-frame' },
    transparent: true,
    layers: [],
    frameCount: 38,
    clips: [
      { name: 'idle', frames: 4 },
      { name: 'walk', frames: 8 },
      { name: 'crouch', frames: 3 },
      { name: 'rise', frames: 3 },
      { name: 'float', frames: 4 },
      { name: 'fall', frames: 3 },
      { name: 'land', frames: 4 },
      { name: 'celebrate', frames: 6 },
      { name: 'startled', frames: 3 },
    ],
    placeholder: 'primitive-character',
  }),
  entry({
    id: 'character.stardust-companion',
    scope: 'character',
    expectedPath: 'assets/game/characters/stardust-companion.png',
    recommendedSize: { width: 48, height: 48, unit: 'per-frame' },
    transparent: true,
    layers: [],
    frameCount: 24,
    clips: [
      { name: 'normal', frames: 4 },
      { name: 'observe', frames: 4 },
      { name: 'think', frames: 4 },
      { name: 'remind', frames: 4 },
      { name: 'surprised', frames: 4 },
      { name: 'celebrate', frames: 4 },
    ],
    placeholder: 'primitive-character',
  }),

  // 公共 UI
  entry({
    id: 'ui.panel-nine-slice',
    scope: 'ui',
    expectedPath: 'assets/game/ui/panel-nine-slice.png',
    recommendedSize: { width: 96, height: 96, unit: 'per-frame' },
    transparent: true,
    layers: [],
    frameCount: 3,
    clips: [{ name: 'normal-danger-success', frames: 3 }],
    placeholder: 'panel-rectangle',
  }),
  entry({
    id: 'ui.primary-button',
    scope: 'ui',
    expectedPath: 'assets/game/ui/primary-button.png',
    recommendedSize: { width: 160, height: 48, unit: 'per-frame' },
    transparent: true,
    layers: [],
    frameCount: 4,
    clips: [{ name: 'normal-hover-pressed-disabled', frames: 4 }],
    placeholder: 'panel-rectangle',
  }),
  entry({
    id: 'ui.secondary-button',
    scope: 'ui',
    expectedPath: 'assets/game/ui/secondary-button.png',
    recommendedSize: { width: 144, height: 44, unit: 'per-frame' },
    transparent: true,
    layers: [],
    frameCount: 3,
    clips: [{ name: 'normal-hover-pressed', frames: 3 }],
    placeholder: 'panel-rectangle',
  }),
  entry({
    id: 'ui.experiment-controls',
    scope: 'ui',
    expectedPath: 'assets/game/ui/experiment-controls.png',
    recommendedSize: { width: 256, height: 128, unit: 'sheet' },
    transparent: true,
    layers: [],
    frameCount: 8,
    clips: [
      { name: 'three-position-lever', frames: 3 },
      { name: 'slider-parts', frames: 2 },
      { name: 'time-window-parts', frames: 3 },
    ],
    placeholder: 'panel-rectangle',
  }),
  entry({
    id: 'ui.task-tag',
    scope: 'ui',
    expectedPath: 'assets/game/ui/task-tag.png',
    recommendedSize: { width: 240, height: 64, unit: 'sheet' },
    transparent: true,
    layers: [],
    frameCount: 1,
    clips: [],
    placeholder: 'panel-rectangle',
  }),
  entry({
    id: 'ui.discovery-card',
    scope: 'ui',
    expectedPath: 'assets/game/ui/discovery-card.png',
    recommendedSize: { width: 400, height: 176, unit: 'sheet' },
    transparent: true,
    layers: [],
    frameCount: 1,
    clips: [],
    placeholder: 'panel-rectangle',
  }),
  entry({
    id: 'ui.hint-bubble',
    scope: 'ui',
    expectedPath: 'assets/game/ui/hint-bubble.png',
    recommendedSize: { width: 256, height: 112, unit: 'sheet' },
    transparent: true,
    layers: [],
    frameCount: 1,
    clips: [],
    placeholder: 'panel-rectangle',
  }),
  entry({
    id: 'ui.result-star-panel',
    scope: 'ui',
    expectedPath: 'assets/game/ui/result-star-panel.png',
    recommendedSize: { width: 360, height: 208, unit: 'sheet' },
    transparent: true,
    layers: [],
    frameCount: 1,
    clips: [],
    placeholder: 'panel-rectangle',
  }),

  // 公共特效
  entry({
    id: 'vfx.click-gold',
    scope: 'vfx',
    expectedPath: 'assets/game/vfx/click-gold.png',
    recommendedSize: { width: 48, height: 48, unit: 'per-frame' },
    transparent: true,
    layers: [],
    frameCount: 6,
    clips: [{ name: 'burst', frames: 6 }],
    placeholder: 'particle-burst',
  }),
  entry({
    id: 'vfx.trajectory-cyan',
    scope: 'vfx',
    expectedPath: 'assets/game/vfx/trajectory-cyan.png',
    recommendedSize: { width: 16, height: 16, unit: 'per-frame' },
    transparent: true,
    layers: [],
    frameCount: 4,
    clips: [{ name: 'pulse', frames: 4 }],
    placeholder: 'line-path',
  }),
  entry({
    id: 'vfx.impact-coral',
    scope: 'vfx',
    expectedPath: 'assets/game/vfx/impact-coral.png',
    recommendedSize: { width: 64, height: 64, unit: 'per-frame' },
    transparent: true,
    layers: [],
    frameCount: 8,
    clips: [{ name: 'impact', frames: 8 }],
    placeholder: 'particle-burst',
  }),
  entry({
    id: 'vfx.stable-orbit-green',
    scope: 'vfx',
    expectedPath: 'assets/game/vfx/stable-orbit-green.png',
    recommendedSize: { width: 32, height: 32, unit: 'per-frame' },
    transparent: true,
    layers: [],
    frameCount: 8,
    clips: [{ name: 'stable-pulse', frames: 8 }],
    placeholder: 'line-path',
  }),
  entry({
    id: 'vfx.star-award',
    scope: 'vfx',
    expectedPath: 'assets/game/vfx/star-award.png',
    recommendedSize: { width: 48, height: 48, unit: 'per-frame' },
    transparent: true,
    layers: [],
    frameCount: 8,
    clips: [{ name: 'fly-and-slot', frames: 8 }],
    placeholder: 'primitive-icon',
  }),
  entry({
    id: 'vfx.square-dust',
    scope: 'vfx',
    expectedPath: 'assets/game/vfx/square-dust.png',
    recommendedSize: { width: 32, height: 32, unit: 'per-frame' },
    transparent: true,
    layers: [],
    frameCount: 6,
    clips: [{ name: 'dust', frames: 6 }],
    placeholder: 'particle-burst',
  }),
  entry({
    id: 'vfx.thruster-flame',
    scope: 'vfx',
    expectedPath: 'assets/game/vfx/thruster-flame.png',
    recommendedSize: { width: 40, height: 24, unit: 'per-frame' },
    transparent: true,
    layers: [],
    frameCount: 6,
    clips: [{ name: 'thruster', frames: 6 }],
    placeholder: 'particle-burst',
  }),
  entry({
    id: 'vfx.communication-wave',
    scope: 'vfx',
    expectedPath: 'assets/game/vfx/communication-wave.png',
    recommendedSize: { width: 64, height: 64, unit: 'per-frame' },
    transparent: true,
    layers: [],
    frameCount: 8,
    clips: [{ name: 'wave', frames: 8 }],
    placeholder: 'particle-burst',
  }),

  // L02 重力设施：低重力取高处保险丝，高重力压板开门，修复出口
  entry({
    id: 'l02.background',
    scope: 'L02',
    expectedPath: 'assets/game/levels/l02/background-{layer}.png',
    recommendedSize: { width: 640, height: 360, unit: 'per-layer' },
    transparent: false,
    layers: ['far', 'mid', 'near', 'fx-mask'],
    frameCount: 1,
    clips: [],
    placeholder: 'background-gradient',
    anchor: { x: 0, y: 0, basis: 'top-left' },
  }),
  entry({
    id: 'l02.facility-tiles',
    scope: 'L02',
    expectedPath: 'assets/game/levels/l02/facility-tiles.png',
    recommendedSize: { width: 32, height: 32, unit: 'per-frame' },
    transparent: true,
    layers: [],
    frameCount: 12,
    clips: [{ name: 'floor-beams-corners-hazard-cable', frames: 12 }],
    placeholder: 'panel-rectangle',
    anchor: { x: 0, y: 0, basis: 'top-left' },
  }),
  entry({
    id: 'l02.gravity-console',
    scope: 'L02',
    expectedPath: 'assets/game/levels/l02/gravity-console.png',
    recommendedSize: { width: 96, height: 96, unit: 'per-frame' },
    transparent: true,
    layers: [],
    frameCount: 10,
    clips: [
      { name: 'earth-active', frames: 2 },
      { name: 'mars-active', frames: 2 },
      { name: 'moon-active', frames: 2 },
      { name: 'switch-pulse', frames: 4 },
    ],
    placeholder: 'primitive-icon',
    anchor: { x: 48, y: 48, basis: 'wall-center' },
  }),
  entry({
    id: 'l02.fuse-pickup',
    scope: 'L02',
    expectedPath: 'assets/game/levels/l02/fuse-pickup.png',
    recommendedSize: { width: 32, height: 32, unit: 'per-frame' },
    transparent: true,
    layers: [],
    frameCount: 8,
    clips: [
      { name: 'hover-glow', frames: 4 },
      { name: 'pickup-flash', frames: 4 },
    ],
    placeholder: 'primitive-icon',
    anchor: { x: 16, y: 16, basis: 'visual-center' },
  }),
  entry({
    id: 'l02.counterweight',
    scope: 'L02',
    expectedPath: 'assets/game/levels/l02/counterweight.png',
    recommendedSize: { width: 72, height: 72, unit: 'per-frame' },
    transparent: true,
    layers: [],
    frameCount: 1,
    clips: [],
    placeholder: 'panel-rectangle',
    anchor: { x: 36, y: 64, basis: 'ground-center' },
  }),
  entry({
    id: 'l02.pressure-plate',
    scope: 'L02',
    expectedPath: 'assets/game/levels/l02/pressure-plate.png',
    recommendedSize: { width: 96, height: 32, unit: 'per-frame' },
    transparent: true,
    layers: [],
    frameCount: 5,
    clips: [
      { name: 'raised', frames: 1 },
      { name: 'pressing', frames: 3 },
      { name: 'depressed', frames: 1 },
    ],
    placeholder: 'panel-rectangle',
    anchor: { x: 48, y: 28, basis: 'ground-center' },
  }),
  entry({
    id: 'l02.isolation-gate',
    scope: 'L02',
    expectedPath: 'assets/game/levels/l02/isolation-gate.png',
    recommendedSize: { width: 96, height: 160, unit: 'per-frame' },
    transparent: true,
    layers: [],
    frameCount: 9,
    clips: [
      { name: 'closed', frames: 1 },
      { name: 'unlocking', frames: 2 },
      { name: 'opening', frames: 5 },
      { name: 'open', frames: 1 },
    ],
    placeholder: 'panel-rectangle',
    anchor: { x: 48, y: 152, basis: 'frame-base-center' },
  }),
  entry({
    id: 'l02.fuse-console',
    scope: 'L02',
    expectedPath: 'assets/game/levels/l02/fuse-console.png',
    recommendedSize: { width: 112, height: 112, unit: 'per-frame' },
    transparent: true,
    layers: [],
    frameCount: 7,
    clips: [
      { name: 'empty', frames: 1 },
      { name: 'first-fuse', frames: 1 },
      { name: 'second-fuse', frames: 1 },
      { name: 'power-pulse', frames: 4 },
    ],
    placeholder: 'panel-rectangle',
    anchor: { x: 56, y: 56, basis: 'wall-center' },
  }),
  entry({
    id: 'l02.exit-door',
    scope: 'L02',
    expectedPath: 'assets/game/levels/l02/exit-door.png',
    recommendedSize: { width: 112, height: 160, unit: 'per-frame' },
    transparent: true,
    layers: [],
    frameCount: 9,
    clips: [
      { name: 'unpowered', frames: 1 },
      { name: 'powered-idle', frames: 2 },
      { name: 'opening', frames: 5 },
      { name: 'open', frames: 1 },
    ],
    placeholder: 'panel-rectangle',
    anchor: { x: 56, y: 152, basis: 'frame-base-center' },
  }),
  entry({
    id: 'l02.facility-vfx',
    scope: 'L02',
    expectedPath: 'assets/game/levels/l02/facility-vfx.png',
    recommendedSize: { width: 64, height: 64, unit: 'per-frame' },
    transparent: true,
    layers: [],
    frameCount: 18,
    clips: [
      { name: 'low-gravity-jump-trail', frames: 6 },
      { name: 'pressure-impact-dust', frames: 6 },
      { name: 'power-line-pulse', frames: 6 },
    ],
    placeholder: 'particle-burst',
    anchor: { x: 32, y: 32, basis: 'visual-center' },
  }),

  // L03 让卫星不掉下来
  entry({
    id: 'l03.background',
    scope: 'L03',
    expectedPath: 'assets/game/levels/l03/background-{layer}.png',
    recommendedSize: { width: 640, height: 360, unit: 'per-layer' },
    transparent: false,
    layers: ['far', 'mid', 'near', 'fx-mask'],
    frameCount: 1,
    clips: [],
    placeholder: 'background-gradient',
  }),
  entry({
    id: 'l03.earth',
    scope: 'L03',
    expectedPath: 'assets/game/levels/l03/earth-{layer}.png',
    recommendedSize: { width: 280, height: 280, unit: 'per-layer' },
    transparent: true,
    layers: ['body', 'clouds', 'highlight', 'atmosphere-danger'],
    frameCount: 1,
    clips: [],
    placeholder: 'circle-body',
  }),
  entry({
    id: 'l03.communication-satellite',
    scope: 'L03',
    expectedPath: 'assets/game/levels/l03/communication-satellite.png',
    recommendedSize: { width: 64, height: 64, unit: 'per-frame' },
    transparent: true,
    layers: [],
    frameCount: 12,
    clips: [
      { name: 'idle', frames: 4 },
      { name: 'thrust', frames: 4 },
      { name: 'damaged', frames: 4 },
    ],
    placeholder: 'primitive-icon',
  }),
  entry({
    id: 'l03.launch-kit',
    scope: 'L03',
    expectedPath: 'assets/game/levels/l03/launch-kit.png',
    recommendedSize: { width: 192, height: 96, unit: 'sheet' },
    transparent: true,
    layers: [],
    frameCount: 3,
    clips: [{ name: 'launcher-speed-arrow-trajectory-point', frames: 3 }],
    placeholder: 'line-path',
  }),
  entry({
    id: 'l03.outcome-vfx',
    scope: 'L03',
    expectedPath: 'assets/game/levels/l03/outcome-vfx.png',
    recommendedSize: { width: 64, height: 64, unit: 'per-frame' },
    transparent: true,
    layers: [],
    frameCount: 22,
    clips: [
      { name: 'reentry-fire', frames: 8 },
      { name: 'communication-wave', frames: 8 },
      { name: 'escape-trail', frames: 6 },
    ],
    placeholder: 'particle-burst',
  }),

  // L04 轨道高度（地球复用 l03.earth）
  entry({
    id: 'l04.background',
    scope: 'L04',
    expectedPath: 'assets/game/levels/l04/background-{layer}.png',
    recommendedSize: { width: 640, height: 360, unit: 'per-layer' },
    transparent: false,
    layers: ['far', 'mid', 'near', 'fx-mask'],
    frameCount: 1,
    clips: [],
    placeholder: 'background-gradient',
  }),
  entry({
    id: 'l04.transfer-satellite',
    scope: 'L04',
    expectedPath: 'assets/game/levels/l04/transfer-satellite.png',
    recommendedSize: { width: 64, height: 64, unit: 'per-frame' },
    transparent: true,
    layers: [],
    frameCount: 12,
    clips: [
      { name: 'coast', frames: 4 },
      { name: 'first-burn', frames: 4 },
      { name: 'second-burn', frames: 4 },
    ],
    placeholder: 'primitive-icon',
  }),
  entry({
    id: 'l04.orbit-tiles',
    scope: 'L04',
    expectedPath: 'assets/game/levels/l04/orbit-tiles.png',
    recommendedSize: { width: 32, height: 16, unit: 'per-frame' },
    transparent: true,
    layers: [],
    frameCount: 3,
    clips: [{ name: 'low-transfer-high', frames: 3 }],
    placeholder: 'line-path',
  }),
  entry({
    id: 'l04.apogee-window',
    scope: 'L04',
    expectedPath: 'assets/game/levels/l04/apogee-window.png',
    recommendedSize: { width: 72, height: 72, unit: 'per-frame' },
    transparent: true,
    layers: [],
    frameCount: 6,
    clips: [{ name: 'window-pulse', frames: 6 }],
    placeholder: 'primitive-icon',
  }),
  entry({
    id: 'l04.debris-and-error',
    scope: 'L04',
    expectedPath: 'assets/game/levels/l04/debris-and-error.png',
    recommendedSize: { width: 192, height: 96, unit: 'sheet' },
    transparent: true,
    layers: [],
    frameCount: 7,
    clips: [
      { name: 'debris', frames: 6 },
      { name: 'wrong-burn-marker', frames: 1 },
    ],
    placeholder: 'primitive-icon',
  }),

  // L05 月球救援
  entry({
    id: 'l05.background',
    scope: 'L05',
    expectedPath: 'assets/game/levels/l05/background-{layer}.png',
    recommendedSize: { width: 640, height: 360, unit: 'per-layer' },
    transparent: false,
    layers: ['far', 'earth', 'moon', 'near', 'fx-mask'],
    frameCount: 1,
    clips: [],
    placeholder: 'background-gradient',
  }),
  entry({
    id: 'l05.rescue-ship',
    scope: 'L05',
    expectedPath: 'assets/game/levels/l05/rescue-ship.png',
    recommendedSize: { width: 96, height: 72, unit: 'per-frame' },
    transparent: true,
    layers: [],
    frameCount: 16,
    clips: [
      { name: 'cruise', frames: 4 },
      { name: 'burn', frames: 4 },
      { name: 'dock', frames: 4 },
      { name: 'near-miss', frames: 4 },
    ],
    placeholder: 'primitive-icon',
  }),
  entry({
    id: 'l05.stranded-astronaut',
    scope: 'L05',
    expectedPath: 'assets/game/levels/l05/stranded-astronaut.png',
    recommendedSize: { width: 64, height: 64, unit: 'per-frame' },
    transparent: true,
    layers: [],
    frameCount: 14,
    clips: [
      { name: 'float', frames: 6 },
      { name: 'wave', frames: 4 },
      { name: 'rescued', frames: 4 },
    ],
    placeholder: 'primitive-character',
  }),
  entry({
    id: 'l05.rendezvous-kit',
    scope: 'L05',
    expectedPath: 'assets/game/levels/l05/rendezvous-kit.png',
    recommendedSize: { width: 256, height: 112, unit: 'sheet' },
    transparent: true,
    layers: [],
    frameCount: 3,
    clips: [{ name: 'docking-window-time-scale-transfer-point', frames: 3 }],
    placeholder: 'line-path',
  }),

  // L06 设计星系
  entry({
    id: 'l06.background',
    scope: 'L06',
    expectedPath: 'assets/game/levels/l06/background-{layer}.png',
    recommendedSize: { width: 640, height: 360, unit: 'per-layer' },
    transparent: false,
    layers: ['far', 'mid', 'near', 'fx-mask'],
    frameCount: 1,
    clips: [],
    placeholder: 'background-gradient',
  }),
  entry({
    id: 'l06.central-bodies',
    scope: 'L06',
    expectedPath: 'assets/game/levels/l06/central-bodies.png',
    recommendedSize: { width: 160, height: 160, unit: 'per-frame' },
    transparent: true,
    layers: [],
    frameCount: 3,
    clips: [{ name: 'rocky-terrestrial-hot-giant', frames: 3 }],
    placeholder: 'circle-body',
  }),
  entry({
    id: 'l06.satellites',
    scope: 'L06',
    expectedPath: 'assets/game/levels/l06/satellites.png',
    recommendedSize: { width: 48, height: 48, unit: 'per-frame' },
    transparent: true,
    layers: [],
    frameCount: 12,
    clips: [
      { name: 'rocky-satellite', frames: 4 },
      { name: 'terrestrial-satellite', frames: 4 },
      { name: 'giant-satellite', frames: 4 },
    ],
    placeholder: 'primitive-icon',
  }),
  entry({
    id: 'l06.experiment-instruments',
    scope: 'L06',
    expectedPath: 'assets/game/levels/l06/experiment-instruments.png',
    recommendedSize: { width: 320, height: 160, unit: 'sheet' },
    transparent: true,
    layers: [],
    frameCount: 3,
    clips: [{ name: 'gravity-grid-mass-core-stability-meter', frames: 3 }],
    placeholder: 'panel-rectangle',
  }),
  entry({
    id: 'l06.outcome-vfx',
    scope: 'L06',
    expectedPath: 'assets/game/levels/l06/outcome-vfx.png',
    recommendedSize: { width: 64, height: 64, unit: 'per-frame' },
    transparent: true,
    layers: [],
    frameCount: 18,
    clips: [
      { name: 'crash-debris', frames: 6 },
      { name: 'escape-trail', frames: 6 },
      { name: 'stable-resonance', frames: 6 },
    ],
    placeholder: 'particle-burst',
  }),

  // L07 创造你的星球
  entry({
    id: 'l07.background',
    scope: 'L07',
    expectedPath: 'assets/game/levels/l07/background-{layer}.png',
    recommendedSize: { width: 640, height: 360, unit: 'per-layer' },
    transparent: false,
    layers: ['far', 'mid', 'near', 'fx-mask'],
    frameCount: 1,
    clips: [],
    placeholder: 'background-gradient',
  }),
  entry({
    id: 'l07.sun',
    scope: 'L07',
    expectedPath: 'assets/game/levels/l07/sun-{layer}.png',
    recommendedSize: { width: 240, height: 240, unit: 'per-frame' },
    transparent: true,
    layers: ['body', 'corona', 'flare'],
    frameCount: 8,
    clips: [{ name: 'solar-loop', frames: 8 }],
    placeholder: 'circle-body',
  }),
  entry({
    id: 'l07.planet-generator',
    scope: 'L07',
    expectedPath: 'assets/game/levels/l07/planet-generator.png',
    recommendedSize: { width: 128, height: 128, unit: 'per-frame' },
    transparent: true,
    layers: [],
    frameCount: 6,
    clips: [{ name: 'generate', frames: 6 }],
    placeholder: 'primitive-icon',
  }),
  entry({
    id: 'l07.planets',
    scope: 'L07',
    expectedPath: 'assets/game/levels/l07/planets.png',
    recommendedSize: { width: 96, height: 96, unit: 'per-frame' },
    transparent: true,
    layers: [],
    frameCount: 24,
    clips: [
      { name: 'rocky-rotate', frames: 8 },
      { name: 'ocean-rotate', frames: 8 },
      { name: 'forest-rotate', frames: 8 },
    ],
    placeholder: 'circle-body',
  }),
  entry({
    id: 'l07.orbit-environments',
    scope: 'L07',
    expectedPath: 'assets/game/levels/l07/orbit-environments.png',
    recommendedSize: { width: 256, height: 128, unit: 'sheet' },
    transparent: true,
    layers: [],
    frameCount: 3,
    clips: [{ name: 'near-middle-far', frames: 3 }],
    placeholder: 'line-path',
  }),
  entry({
    id: 'l07.century-acceleration',
    scope: 'L07',
    expectedPath: 'assets/game/levels/l07/century-acceleration-{layer}.png',
    recommendedSize: { width: 240, height: 96, unit: 'per-layer' },
    transparent: true,
    layers: ['season-mask', 'year-counter-base', 'stable-orbit-glow'],
    frameCount: 4,
    clips: [{ name: 'season-mask', frames: 4 }],
    placeholder: 'panel-rectangle',
  }),
];

export const getAssetManifestEntry = (id: string): AssetManifestEntry | undefined => (
  ASSET_MANIFEST.find((asset) => asset.id === id)
);

export const getAssetsByScope = (scope: AssetScope): AssetManifestEntry[] => (
  ASSET_MANIFEST.filter((asset) => asset.scope === scope)
);
