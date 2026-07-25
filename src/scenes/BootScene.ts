import * as Phaser from 'phaser';

/**
 * 启动场景 - 最先加载，负责基础资源加载
 */
export class BootScene extends Phaser.Scene {
  constructor() {
    super({ key: 'BootScene' });
  }

  preload(): void {
    // 显示加载提示
    const centerX = this.cameras.main.centerX;
    const centerY = this.cameras.main.centerY;
    
    this.add.text(centerX, centerY, '星空探索家', {
      fontSize: '48px',
      color: '#4a90d9',
      fontFamily: 'Arial',
    }).setOrigin(0.5);
    
    this.add.text(centerX, centerY + 50, 'Loading...', {
      fontSize: '16px',
      color: '#88ccff',
      fontFamily: 'Arial',
    }).setOrigin(0.5);
  }

  create(): void {
    // 跳转到预加载场景
    this.scene.start('PreloadScene');
  }
}
