/**
 * 游戏配置
 * 设计分辨率：1280×720（横屏）
 */

export const GAME_CONFIG = {
  // 游戏尺寸
  WIDTH: 1280,
  HEIGHT: 720,
  
  // 物理常量（游戏缩放值，非真实物理）
  PHYSICS: {
    G: 6.67,           // 引力常数（缩放后）
    TIME_SCALE: 1,     // 时间加速倍率
    
    // 天体参数
    EARTH_MASS: 1000,
    MOON_MASS: 100,
    MARS_MASS: 500,
    SUN_MASS: 10000,
    
    EARTH_RADIUS: 64,
    MOON_RADIUS: 32,
    MARS_RADIUS: 48,
    SUN_RADIUS: 128,
    
    // 重力加速度（游戏值）
    EARTH_GRAVITY: 9.8,
    MOON_GRAVITY: 1.6,
    MARS_GRAVITY: 3.7,
  },
  
  // 颜色主题（星月夜风格）
  COLORS: {
    BACKGROUND: 0x0a0a1a,
    STARFIELD: 0x1a1a3a,
    EARTH: 0x4a90d9,
    MOON: 0xcccccc,
    MARS: 0xd94a4a,
    SUN: 0xffcc00,
    TRAJECTORY: 0x88ccff,
    UI_PRIMARY: 0x4a90d9,
    UI_SECONDARY: 0x2a5a9a,
  },
  
  // 手感参数（参考 Geometry Dash）
  FEEL: {
    JUMP_FORCE: 400,        // 跳跃力度
    GRAVITY_SCALE: 1,       // 重力缩放
    INPUT_BUFFER_MS: 100,   // 输入缓冲时间
    COYOTE_TIME_MS: 50,     // 土狼时间（离地后仍可跳跃的时间窗口）
  },
};

/**
 * 关卡配置接口
 */
export interface LevelConfig {
  id: string;
  name: string;
  description: string;
  chapter: number;
  
  // 天体配置
  celestialBodies: CelestialBodyConfig[];
  
  // 飞船初始配置
  spacecraft?: SpacecraftConfig;
  
  // 任务目标
  objectives: ObjectiveConfig[];
  
  // 知识卡片
  knowledgeCard: KnowledgeCardConfig;
}

export interface CelestialBodyConfig {
  name: string;
  type: 'earth' | 'moon' | 'mars' | 'sun' | 'custom';
  x: number;
  y: number;
  mass: number;
  radius: number;
  gravity: number;
}

export interface SpacecraftConfig {
  x: number;
  y: number;
  velocityX: number;
  velocityY: number;
  fuel: number;
}

export interface ObjectiveConfig {
  type: 'reach_height' | 'enter_orbit' | 'rendezvous' | 'create_stable_orbit';
  target: number | string;
  tolerance?: number;
}

export interface KnowledgeCardConfig {
  id: string;
  title: string;
  summary: string;
  detail: string;
  formula?: string;
  highSchoolTopics: string[];
  collegeTopics: string[];
}
