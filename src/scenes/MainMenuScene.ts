import * as Phaser from 'phaser';
import { LevelRouter } from '../map/LevelRouter';
import { SaveManager } from '../map/SaveManager';
import { StarManager } from '../map/StarManager';
import { MusicDirector } from '../services/MusicDirector';
import { playUiConfirm, playUiHover } from '../services/UiSound';

interface MenuOption {
  label: string;
  texture: string;
  description: string;
  action: () => void;
}

interface MenuOptionView {
  container: Phaser.GameObjects.Container;
  highlight: Phaser.GameObjects.Rectangle;
  icon: Phaser.GameObjects.Image;
  cursor: Phaser.GameObjects.Image;
  label: Phaser.GameObjects.Text;
}

const MENU_FONT = '"Microsoft YaHei", "PingFang SC", sans-serif';
const INK = '#3b2819';
const MUTED_INK = '#765a38';

export class MainMenuScene extends Phaser.Scene {
  private router!: LevelRouter;
  private optionViews: MenuOptionView[] = [];
  private options: MenuOption[] = [];
  private selectedIndex = 0;
  private noteText!: Phaser.GameObjects.Text;

  constructor() {
    super({ key: 'MainMenuScene' });
  }

  create(): void {
    this.optionViews = [];
    this.options = [];
    this.selectedIndex = 0;
    MusicDirector.ensureMenuLoop(this.sound);
    this.prepareTextures();
    this.add.image(
      this.scale.width / 2,
      this.scale.height / 2,
      'adventure-journal-background',
    ).setDisplaySize(this.scale.width, this.scale.height);

    const stars = new StarManager(new SaveManager(window.localStorage));
    this.router = new LevelRouter(this.scene, stars);

    this.createTitle();
    this.createOptions();
    this.createDailyNote(stars.getTotalStars());
    this.bindKeyboard();
    this.selectOption(0);
    this.cameras.main.fadeIn(260, 3, 8, 18);
  }

  private prepareTextures(): void {
    [
      'adventure-journal-background',
      'menu-icon-adventure',
      'menu-icon-map',
      'menu-icon-collection',
      'menu-icon-settings',
      'menu-icon-sparkle',
    ].forEach((key) => {
      this.textures.get(key).setFilter(Phaser.Textures.FilterMode.NEAREST);
    });
  }

  private createTitle(): void {
    this.add.image(704, 211, 'menu-icon-sparkle')
      .setDisplaySize(22, 22)
      .setTint(0xe3ad3b);
    this.add.image(855, 211, 'menu-icon-sparkle')
      .setDisplaySize(22, 22)
      .setTint(0xe3ad3b);
    this.add.text(780, 211, '冒险日志', {
      color: INK,
      fontFamily: MENU_FONT,
      fontSize: '27px',
      fontStyle: 'bold',
      stroke: '#d8b36d',
      strokeThickness: 1,
    }).setOrigin(0.5);
  }

  private createOptions(): void {
    this.options = [
      {
        label: '开始冒险',
        texture: 'menu-icon-adventure',
        description: '启程前往第一关：\n轨道通信钥匙',
        action: () => {
          if (!this.router.openLevel('1-1')) {
            this.showNote('第一关暂时无法进入，\n请先探索地图。');
          }
        },
      },
      {
        label: '探索地图',
        texture: 'menu-icon-map',
        description: '查看关卡、星星\n与解锁进度',
        action: () => this.scene.start('MenuScene'),
      },
      {
        label: '收集图鉴',
        texture: 'menu-icon-collection',
        description: '整理探险发现的\n元素、知识与公式',
        action: () => this.scene.start('CollectionScene', {
          returnScene: 'MainMenuScene',
        }),
      },
      {
        label: '设置选项',
        texture: 'menu-icon-settings',
        description: '调整声音、显示效果\n与游戏进度',
        action: () => this.scene.start('SettingsScene'),
      },
    ];

    this.options.forEach((option, index) => {
      const y = 286 + index * 66;
      const highlight = this.add.rectangle(0, 0, 302, 56, 0xc89947, 0)
        .setStrokeStyle(2, 0xa47734, 0);
      const cursor = this.add.image(-139, 0, 'menu-icon-sparkle')
        .setDisplaySize(26, 26)
        .setAlpha(0);
      const icon = this.add.image(-103, 0, option.texture)
        .setDisplaySize(64, 64);
      const label = this.add.text(-61, 0, option.label, {
        color: INK,
        fontFamily: MENU_FONT,
        fontSize: '24px',
        fontStyle: 'bold',
        stroke: '#ead49f',
        strokeThickness: 1,
      }).setOrigin(0, 0.5);
      const divider = this.add.graphics();
      divider.lineStyle(2, 0x9e7f52, 0.42);
      for (let x = -64; x < 139; x += 13) {
        divider.lineBetween(x, 28, Math.min(x + 7, 139), 28);
      }

      const container = this.add.container(780, y, [
        highlight,
        divider,
        cursor,
        icon,
        label,
      ]).setSize(302, 58).setInteractive({ useHandCursor: true });

      container.on('pointerover', () => {
        if (index !== this.selectedIndex) playUiHover(this);
        this.selectOption(index);
      });
      container.on('pointerdown', () => this.activateOption(index));
      this.optionViews.push({ container, highlight, icon, cursor, label });
    });
  }

  private createDailyNote(totalStars: number): void {
    const objective = totalStars > 0
      ? `已经收集 ${totalStars} 颗星星，\n继续探索新的秘密！`
      : '连接轨道通信，\n发现宇宙的秘密！';

    this.add.text(705, 544, '今日探险目标：', {
      color: MUTED_INK,
      fontFamily: MENU_FONT,
      fontSize: '15px',
      fontStyle: 'bold',
    });
    this.noteText = this.add.text(705, 566, objective, {
      color: INK,
      fontFamily: MENU_FONT,
      fontSize: '14px',
      fontStyle: 'bold',
      wordWrap: { width: 170 },
      lineSpacing: 2,
    });
  }

  private bindKeyboard(): void {
    const keyboard = this.input.keyboard;
    if (!keyboard) return;
    const moveUp = (): void => this.moveSelection(-1);
    const moveDown = (): void => this.moveSelection(1);
    const activate = (): void => this.activateOption(this.selectedIndex);
    const returnToTitle = (): void => {
      this.scene.start('TitleScene');
    };

    keyboard.on('keydown-UP', moveUp);
    keyboard.on('keydown-W', moveUp);
    keyboard.on('keydown-DOWN', moveDown);
    keyboard.on('keydown-S', moveDown);
    keyboard.on('keydown-ENTER', activate);
    keyboard.on('keydown-SPACE', activate);
    keyboard.on('keydown-ESC', returnToTitle);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      keyboard.off('keydown-UP', moveUp);
      keyboard.off('keydown-W', moveUp);
      keyboard.off('keydown-DOWN', moveDown);
      keyboard.off('keydown-S', moveDown);
      keyboard.off('keydown-ENTER', activate);
      keyboard.off('keydown-SPACE', activate);
      keyboard.off('keydown-ESC', returnToTitle);
    });
  }

  private moveSelection(offset: number): void {
    const next = Phaser.Math.Wrap(this.selectedIndex + offset, 0, this.options.length);
    if (next !== this.selectedIndex) playUiHover(this);
    this.selectOption(next);
  }

  private selectOption(index: number): void {
    this.selectedIndex = index;
    this.optionViews.forEach((view, viewIndex) => {
      const selected = viewIndex === index;
      view.highlight.setFillStyle(0xc89947, selected ? 0.15 : 0);
      view.highlight.setStrokeStyle(2, 0xa47734, selected ? 0.38 : 0);
      view.cursor.setAlpha(selected ? 1 : 0);
      view.label.setColor(selected ? '#2c1c12' : INK);
      this.tweens.killTweensOf([view.container, view.icon, view.cursor]);
      view.container.setScale(1);
      view.icon.setY(0);
      view.cursor.setDisplaySize(26, 26);

      if (selected) {
        const cursorScaleX = view.cursor.scaleX;
        const cursorScaleY = view.cursor.scaleY;
        this.tweens.add({
          targets: view.icon,
          y: -3,
          duration: 520,
          ease: 'Stepped',
          yoyo: true,
          repeat: -1,
        });
        this.tweens.add({
          targets: view.cursor,
          scaleX: cursorScaleX * 1.18,
          scaleY: cursorScaleY * 1.18,
          alpha: 0.65,
          duration: 620,
          ease: 'Stepped',
          yoyo: true,
          repeat: -1,
        });
      }
    });
    this.showNote(this.options[index].description);
  }

  private activateOption(index: number): void {
    const view = this.optionViews[index];
    playUiConfirm(this);
    this.selectOption(index);
    this.tweens.add({
      targets: view.container,
      scale: 0.96,
      duration: 70,
      ease: 'Stepped',
      yoyo: true,
      onComplete: () => this.options[index].action(),
    });
  }

  private showNote(message: string): void {
    this.noteText?.setText(message);
  }
}
