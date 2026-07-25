import * as Phaser from 'phaser';
import { ProgressStore } from '../services/ProgressStore';
import { addAmbientStarfield, addCelebrationBurst, addLivingBackground, addStarBadge } from '../ui/SceneEffects';
import { addButton } from '../ui/SceneUi';

interface KnowledgeSceneData { mode?: 'completion' | 'gallery'; }

export class KnowledgeScene extends Phaser.Scene {
  constructor() {
    super({ key: 'KnowledgeScene' });
  }

  create(data: KnowledgeSceneData): void {
    addLivingBackground(this, 'background', { alpha: 0.72, overscan: 34 });
    addAmbientStarfield(this, { count: 24, depth: -8 });
    this.add.rectangle(this.scale.width / 2, this.scale.height / 2, 790, 570, 0xf4e6bd, 0.98)
      .setStrokeStyle(5, 0x6a4930);
    this.add.rectangle(this.scale.width / 2, 168, 610, 54, 0xdbc28b, 1).setStrokeStyle(2, 0x6a4930);
    const unlocked = new ProgressStore(window.localStorage).load().moonJumpCompleted;
    const title = data.mode === 'completion' ? '实验发现' : '知识图鉴';
    this.add.text(this.scale.width / 2, 168, title, { color: '#3d3020', fontFamily: 'Arial, sans-serif', fontSize: '34px', fontStyle: 'bold' }).setOrigin(0.5);
    if (data.mode === 'completion') {
      addCelebrationBurst(this, this.scale.width / 2, 98, 12);
      const earned = addStarBadge(this, this.scale.width / 2, 98, 30, true, 14);
      this.tweens.add({
        targets: earned,
        scale: 1.08,
        duration: 1_000,
        ease: 'Sine.InOut',
        yoyo: true,
        repeat: -1,
      });
    }

    if (!unlocked) {
      this.add.text(this.scale.width / 2, 330, '这里还没有解锁的发现。\n先完成「月球跳高」实验吧！', { color: '#473a2a', fontFamily: 'Arial, sans-serif', fontSize: '24px', align: 'center', lineSpacing: 10 }).setOrigin(0.5);
    } else {
      this.add.text(this.scale.width / 2, 265, '你发现了：同样的力气，在月球可以跳 6 倍高！', {
        color: '#473a2a', fontFamily: 'Arial, sans-serif', fontSize: '25px', fontStyle: 'bold', wordWrap: { width: 670 }, align: 'center',
      }).setOrigin(0.5);
      const detail = this.add.text(this.scale.width / 2, 365, '月球的引力只有地球的约 1/6，所以相同的起跳会飞得更高、落得更慢。', {
        color: '#514632', fontFamily: 'Arial, sans-serif', fontSize: '21px', wordWrap: { width: 660 }, align: 'center', lineSpacing: 8,
      }).setOrigin(0.5);
      addButton(this, 500, 480, '为什么', () => detail.setText('星球质量和半径会影响引力。月球比地球小得多，所以对你的拉力更弱。'), 130, 44);
      addButton(this, 730, 480, '深入探索', () => detail.setText('g = G·M/r²\n高中物理：万有引力'), 150, 44);
    }
    addButton(this, 495, 605, '重试关卡', () => this.scene.start('MoonJumpScene'), 150, 48);
    addButton(this, 780, 605, '返回地图', () => this.scene.start('MenuScene'), 150, 48);
  }
}
