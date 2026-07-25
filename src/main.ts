import * as Phaser from 'phaser';
import { CollectionScene } from './scenes/CollectionScene';
import { GAME_CONFIG } from './config';
import { BootScene } from './scenes/BootScene';
import { GravityLabScene } from './scenes/GravityLabScene';
import { KnowledgeScene } from './scenes/KnowledgeScene';
import { MainMenuScene } from './scenes/MainMenuScene';
import { MenuScene } from './scenes/MenuScene';
import { MoonJumpScene } from './scenes/MoonJumpScene';
import { MoonRepairScene } from './scenes/MoonRepairScene';
import { MoonRescueScene } from './scenes/MoonRescueScene';
import { OrbitAltitudeScene } from './scenes/OrbitAltitudeScene';
import { OrbitLaunchScene } from './scenes/OrbitLaunchScene';
import { OrbitRelayScene } from './scenes/OrbitRelayScene';
import { PlanetCreatorScene } from './scenes/PlanetCreatorScene';
import { PreloadScene } from './scenes/PreloadScene';
import { SettingsScene } from './scenes/SettingsScene';
import { SystemDesignerScene } from './scenes/SystemDesignerScene';
import { TitleScene } from './scenes/TitleScene';

/**
 * Phaser 游戏配置
 */
const config: Phaser.Types.Core.GameConfig = {
  type: Phaser.AUTO,
  parent: 'game-container',
  width: GAME_CONFIG.WIDTH,
  height: GAME_CONFIG.HEIGHT,
  backgroundColor: GAME_CONFIG.COLORS.BACKGROUND,
  pixelArt: true,
  antialias: false,
  roundPixels: true,
  physics: {
    default: 'arcade',
    arcade: {
      gravity: { x: 0, y: 0 },
      debug: false,
    },
  },
  scale: {
    mode: Phaser.Scale.FIT,
    autoCenter: Phaser.Scale.CENTER_BOTH,
  },
  scene: [
    BootScene,
    PreloadScene,
    TitleScene,
    MainMenuScene,
    SettingsScene,
    CollectionScene,
    MenuScene,
    OrbitRelayScene,
    MoonRepairScene,
    MoonJumpScene,
    GravityLabScene,
    OrbitLaunchScene,
    OrbitAltitudeScene,
    MoonRescueScene,
    SystemDesignerScene,
    PlanetCreatorScene,
    KnowledgeScene,
  ],
};

// 创建游戏实例
new Phaser.Game(config);
