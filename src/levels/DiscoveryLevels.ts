import type { LevelId } from '../map/MapNode';

export type DiscoveryVisual = 'gravity' | 'orbit' | 'altitude' | 'rendezvous' | 'system' | 'creator';
export type ChoiceOutcome = 'failure' | 'success' | 'observation';

export interface DiscoveryChoice {
  id: string;
  label: string;
  predictionLabel: string;
  resultTitle: string;
  resultDetail: string;
  outcome: ChoiceOutcome;
  visualValue: number;
}

export interface DiscoveryLevelDefinition {
  id: LevelId;
  sceneKey: string;
  title: string;
  task: string;
  parameterLabel: string;
  predictionPrompt: string;
  visual: DiscoveryVisual;
  choices: readonly DiscoveryChoice[];
  completionMode: 'success-choice' | 'observe-all';
  discovery: string;
  why: string;
  deepDive: string;
  starGoals: readonly [string, string, string];
}

export const starsForAttempts = (
  attempts: number,
  exploredChoiceCount: number,
  totalChoiceCount: number,
): number => {
  const safeAttempts = Math.max(1, Math.floor(attempts));
  const safeTotal = Math.max(1, Math.floor(totalChoiceCount));
  const exploredAll = exploredChoiceCount >= safeTotal;

  if (exploredAll && safeAttempts <= safeTotal) return 3;
  if (exploredAll && safeAttempts <= safeTotal + 2) return 2;
  if (!exploredAll && safeAttempts <= 3) return 2;
  return 1;
};

export const ORBIT_LAUNCH_LEVEL: DiscoveryLevelDefinition = {
  id: '2-1',
  sceneKey: 'OrbitLaunchScene',
  title: '2-1 · 让卫星不掉下来',
  task: '调整切向速度，让卫星稳定运行三圈',
  parameterLabel: '选择初始速度',
  predictionPrompt: '使用这个速度发射后，卫星轨迹会怎样？',
  visual: 'orbit',
  completionMode: 'success-choice',
  discovery: '卫星一直在向地球自由落体，但合适的切向速度让它不断错过地面。',
  why: '引力持续把速度方向弯向地球；切向速度合适时，地表弯离的速度恰好让卫星不会撞地。',
  deepDive: '理想圆轨道速度为 v = √(GM/r)。当 r 近似为地球半径并忽略大气与地形时，它才对应通常所说的第一宇宙速度。',
  starGoals: ['找到稳定轨道', '不超过 3 次发射成功', '先观察坠落与逃逸，再找到稳定轨道'],
  choices: [
    {
      id: 'slow',
      label: '慢',
      predictionLabel: '向内弯并进入大气',
      resultTitle: '轨迹切入大气层',
      resultDetail: '向前速度不足，卫星还没错过地面就撞入大气。',
      outcome: 'failure',
      visualValue: 0.55,
    },
    {
      id: 'stable',
      label: '合适',
      predictionLabel: '形成闭合圆轨道',
      resultTitle: '轨迹闭合 · 稳定三圈',
      resultDetail: '向前运动和持续下坠形成了闭合轨道。',
      outcome: 'success',
      visualValue: 1,
    },
    {
      id: 'fast',
      label: '超过逃逸速度',
      predictionLabel: '形成开放轨迹并逃逸',
      resultTitle: '轨迹张开 · 逃离地球',
      resultDetail: '速度超过此处的逃逸速度，轨迹不再闭合。',
      outcome: 'failure',
      visualValue: 1.55,
    },
  ],
};

export const ORBIT_ALTITUDE_LEVEL: DiscoveryLevelDefinition = {
  id: '2-2',
  sceneKey: 'OrbitAltitudeScene',
  title: '2-2 · 轨道高度',
  task: '用两次点火把卫星送入目标高轨道',
  parameterLabel: '选择点火方案',
  predictionPrompt: '执行这个点火方案后，最终轨道会怎样？',
  visual: 'altitude',
  completionMode: 'success-choice',
  discovery: '第一次点火抬高远地点，第二次在远地点把轨道变圆。',
  why: '第一次顺行点火进入经过当前位置的椭圆轨道；到达远地点后再次顺行点火，才能消除继续下落的趋势并圆化。',
  deepDive: '这是理想共面圆轨道间霍曼转移的核心：把两次短时点火放在近地点和远地点，是常用且省燃料的升轨方案。',
  starGoals: ['进入目标高圆轨道', '不超过 3 次方案选择成功', '观察两种错误方案后，一次选中远地点点火'],
  choices: [
    {
      id: 'one-burn',
      label: '只点火一次',
      predictionLabel: '停留在椭圆转移轨道',
      resultTitle: '仍在椭圆转移轨道',
      resultDetail: '远地点够高，但卫星还会再次落回低轨。',
      outcome: 'failure',
      visualValue: 0.6,
    },
    {
      id: 'early-burn',
      label: '未到远地点就点火',
      predictionLabel: '形成偏心轨道',
      resultTitle: '形成偏心轨道',
      resultDetail: '第二次点火位置不对，轨道没有在目标高度圆化。',
      outcome: 'failure',
      visualValue: 0.82,
    },
    {
      id: 'apogee-burn',
      label: '远地点第二次点火',
      predictionLabel: '进入目标高圆轨道',
      resultTitle: '进入目标高圆轨道',
      resultDetail: '两次点火各自完成“抬高”和“圆化”。',
      outcome: 'success',
      visualValue: 1,
    },
  ],
};

export const MOON_RESCUE_LEVEL: DiscoveryLevelDefinition = {
  id: '2-3',
  sceneKey: 'MoonRescueScene',
  title: '2-3 · 月球救援',
  task: '选择发射时机，与移动目标同时到达',
  parameterLabel: '选择发射时机',
  predictionPrompt: '从这个时刻出发，谁会先到交会点？',
  visual: 'rendezvous',
  completionMode: 'success-choice',
  discovery: '追赶轨道上的移动目标，要选择让双方同时到达交会点的发射窗口。',
  why: '飞船沿转移轨道飞行需要时间，目标也会继续运动；出发时两者的相对位置必须与飞行时间匹配。',
  deepDive: '轨道交会要同时匹配位置与速度。本关只练习由相位角和转移时间决定的发射时机，真正对接还需要后续速度匹配。',
  starGoals: ['在窗口内成功交会', '不超过 3 次发射成功', '比较过早与过晚后，在窗口中心发射'],
  choices: [
    {
      id: 'early',
      label: '提前很多',
      predictionLabel: '飞船先到',
      resultTitle: '飞船先到 · 错过目标',
      resultDetail: '飞船越过交会点时，目标还没到；本次转移无法原地等待。',
      outcome: 'failure',
      visualValue: -0.7,
    },
    {
      id: 'window',
      label: '窗口中心',
      predictionLabel: '双方同时到达',
      resultTitle: '同时到达 · 对接成功',
      resultDetail: '飞船和目标在同一时刻进入金色对接框。',
      outcome: 'success',
      visualValue: 0,
    },
    {
      id: 'late',
      label: '晚一点',
      predictionLabel: '目标先到',
      resultTitle: '目标已经通过',
      resultDetail: '飞船到达时，目标已经移动到交会点前方。',
      outcome: 'failure',
      visualValue: 0.7,
    },
  ],
};

export const SYSTEM_DESIGN_LEVEL: DiscoveryLevelDefinition = {
  id: '3-1',
  sceneKey: 'SystemDesignerScene',
  title: '3-1 · 设计星系',
  task: '中心天体质量增大后，重新匹配圆轨道速度',
  parameterLabel: '为增强后的引力选择速度',
  predictionPrompt: '使用这个速度后，卫星轨道会怎样？',
  visual: 'system',
  completionMode: 'success-choice',
  discovery: '中心天体质量增大，同一距离的圆轨道需要更高的切向速度。',
  why: '质量增大使同一距离处的引力加速度增大；保持原速度时，轨道会向内弯，不能维持原来的圆形。',
  deepDive: '圆轨道满足 v = √(GM/r)。在轨道半径 r 不变时，中心质量 M 增大为原来的 k 倍，匹配速度会增大为 √k 倍。',
  starGoals: ['为新质量恢复圆轨道', '不超过 3 次选择成功', '比较速度不足与超过逃逸速度后，再选中匹配速度'],
  choices: [
    {
      id: 'old-speed',
      label: '保持原速度',
      predictionLabel: '轨道向内弯',
      resultTitle: '新引力更强 · 轨道向内弯',
      resultDetail: '中心质量变大后，原速度不足以维持原来的圆轨道。',
      outcome: 'failure',
      visualValue: 0.55,
    },
    {
      id: 'matched-speed',
      label: '提高到匹配速度',
      predictionLabel: '恢复圆轨道',
      resultTitle: '重新建立稳定系统',
      resultDetail: '新的速度与新的引力重新平衡。',
      outcome: 'success',
      visualValue: 1,
    },
    {
      id: 'excess-speed',
      label: '提高到超过逃逸速度',
      predictionLabel: '形成开放轨迹并逃逸',
      resultTitle: '速度超过阈值 · 卫星逃逸',
      resultDetail: '匹配不是越快越好；超过新系统的逃逸速度后，轨迹不再闭合。',
      outcome: 'failure',
      visualValue: 1.55,
    },
  ],
};

export const PLANET_CREATOR_LEVEL: DiscoveryLevelDefinition = {
  id: '3-2',
  sceneKey: 'PlanetCreatorScene',
  title: '3-2 · 创造你的星球',
  task: '让新星球稳定运行 100 年',
  parameterLabel: '选择距离与初速度组合',
  predictionPrompt: '采用这个距离与速度组合，星球会怎样运行？',
  visual: 'creator',
  completionMode: 'success-choice',
  discovery: '稳定世界不是静止，而是在引力中以匹配的速度持续运动。',
  why: '在选定距离上，速度低于圆轨道所需值会向内落，超过逃逸速度会飞离；不同距离对应不同的匹配速度。',
  deepDive: '当太阳质量远大于行星质量时，圆轨道速度近似为 v = √(GM/r)，距离 r 越大，匹配速度越低。运行 100 年只证明它在本关模型中稳定。',
  starGoals: ['让星球稳定运行 100 年', '不超过 3 次组合选择成功', '比较坠落与逃逸后，再建立稳定轨道'],
  choices: [
    {
      id: 'near-slow',
      label: '近距离 · 低于匹配速度',
      predictionLabel: '向内落入太阳',
      resultTitle: '第 18 天坠入太阳',
      resultDetail: '距离近而速度不足，轨迹迅速向太阳弯曲。',
      outcome: 'failure',
      visualValue: 0.55,
    },
    {
      id: 'matched',
      label: '中距离 · 匹配速度',
      predictionLabel: '保持闭合轨道',
      resultTitle: '稳定运行 100 年',
      resultDetail: '距离和速度匹配，轨道在时间加速中保持闭合。',
      outcome: 'success',
      visualValue: 1,
    },
    {
      id: 'far-fast',
      label: '远距离 · 超过逃逸速度',
      predictionLabel: '飞出恒星系统',
      resultTitle: '第 2 年飞出系统',
      resultDetail: '远处引力较弱，过高速度使轨迹无法闭合。',
      outcome: 'failure',
      visualValue: 1.55,
    },
  ],
};

export const REMAINING_LEVELS: readonly DiscoveryLevelDefinition[] = [
  ORBIT_LAUNCH_LEVEL,
  ORBIT_ALTITUDE_LEVEL,
  MOON_RESCUE_LEVEL,
  SYSTEM_DESIGN_LEVEL,
  PLANET_CREATOR_LEVEL,
];
