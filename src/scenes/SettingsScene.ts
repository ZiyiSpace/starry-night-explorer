import * as Phaser from 'phaser';
import { createMapNodes } from '../map/MapNode';
import { SaveManager } from '../map/SaveManager';
import { StarManager } from '../map/StarManager';
import {
  SettingsStore,
  type GameSettings,
} from '../services/SettingsStore';
import { playUiConfirm, playUiHover } from '../services/UiSound';
import { ProgressStore } from '../services/ProgressStore';
import { addStarBadge } from '../ui/SceneEffects';

interface ControlBinding {
  setSelected: (selected: boolean) => void;
  activate: () => void;
  adjust?: (direction: number) => void;
}

const PIXEL_FONT = '"Courier New", "Microsoft YaHei", monospace';
const READING_FONT = '"Microsoft YaHei", "PingFang SC", sans-serif';
const INK = '#4a301c';
const MUTED_INK = '#755536';
const GOLD = 0xe6b84f;
const GOLD_LIGHT = 0xffdf77;
const MAP_SAVE_KEY = 'starfield-explorer-map-progress-v1';
const LEGACY_PROGRESS_KEY = 'starfield-explorer-progress';

export class SettingsScene extends Phaser.Scene {
  private store!: SettingsStore;
  private settings!: GameSettings;
  private controls: ControlBinding[] = [];
  private selectedIndex = 0;
  private masterValueText!: Phaser.GameObjects.Text;
  private effectsValueText!: Phaser.GameObjects.Text;
  private progressSummaryText!: Phaser.GameObjects.Text;
  private toastText!: Phaser.GameObjects.Text;
  private refreshFullscreenToggle: (() => void) | null = null;
  private modalOpen = false;
  private closeResetModal: (() => void) | null = null;
  private leavingScene = false;

  constructor() {
    super({ key: 'SettingsScene' });
  }

  create(): void {
    this.controls = [];
    this.selectedIndex = 0;
    this.modalOpen = false;
    this.closeResetModal = null;
    this.leavingScene = false;
    this.store = new SettingsStore(window.localStorage);
    this.settings = this.store.load();
    this.applyAudioSettings();
    this.textures.get('settings-journal-background').setFilter(Phaser.Textures.FilterMode.NEAREST);

    this.add.image(
      this.scale.width / 2,
      this.scale.height / 2,
      'settings-journal-background',
    ).setDisplaySize(this.scale.width, this.scale.height).setDepth(-10);

    this.createPageTitles();
    this.createSoundAndDisplayControls();
    this.createGuideAndProgress();
    this.createFooterActions();
    this.createToast();
    this.bindKeyboard();
    this.selectControl(0);

    document.addEventListener('fullscreenchange', this.handleFullscreenChange);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      document.removeEventListener('fullscreenchange', this.handleFullscreenChange);
    });

    this.cameras.main.fadeIn(this.settings.reducedMotion ? 1 : 240, 3, 8, 18);
  }

  private createPageTitles(): void {
    this.add.text(406, 143, '声音与画面', {
      color: INK,
      fontFamily: PIXEL_FONT,
      fontSize: '22px',
      fontStyle: 'bold',
      stroke: '#ead09a',
      strokeThickness: 2,
    }).setOrigin(0.5);

    this.add.text(865, 143, '操作与存档', {
      color: INK,
      fontFamily: PIXEL_FONT,
      fontSize: '22px',
      fontStyle: 'bold',
      stroke: '#ead09a',
      strokeThickness: 2,
    }).setOrigin(0.5);
  }

  private createSoundAndDisplayControls(): void {
    this.createSlider(
      '主音量',
      209,
      () => this.settings.masterVolume,
      (value) => this.updateSettings({ masterVolume: value }),
      (text) => {
        this.masterValueText = text;
      },
    );
    this.createSlider(
      '音效音量',
      281,
      () => this.settings.effectsVolume,
      (value) => this.updateSettings({ effectsVolume: value }),
      (text) => {
        this.effectsValueText = text;
      },
    );

    this.createToggle(
      '开启声音',
      362,
      () => this.settings.audioEnabled,
      (value) => this.updateSettings({ audioEnabled: value }),
    );
    this.createToggle(
      '减少动态效果',
      411,
      () => this.settings.reducedMotion,
      (value) => {
        this.updateSettings({ reducedMotion: value });
        this.showToast(value ? '已减少漂浮、闪烁与镜头动画' : '已恢复完整像素动效');
      },
    );
    this.createToggle(
      '显示操作提示',
      460,
      () => this.settings.showHints,
      (value) => this.updateSettings({ showHints: value }),
    );
    this.refreshFullscreenToggle = this.createToggle(
      '全屏显示',
      510,
      () => document.fullscreenElement !== null,
      () => {
        void this.toggleFullscreen();
      },
      false,
    );
  }

  private createSlider(
    label: string,
    y: number,
    readValue: () => number,
    writeValue: (value: number) => void,
    captureValueText: (text: Phaser.GameObjects.Text) => void,
  ): void {
    const focus = this.add.rectangle(397, y, 350, 52, 0xe7bd62, 0)
      .setStrokeStyle(2, GOLD, 0);
    this.add.text(261, y, label, {
      color: INK,
      fontFamily: READING_FONT,
      fontSize: '17px',
      fontStyle: 'bold',
    }).setOrigin(0, 0.5);
    const valueText = this.add.text(367, y, '', {
      color: MUTED_INK,
      fontFamily: PIXEL_FONT,
      fontSize: '14px',
      fontStyle: 'bold',
    }).setOrigin(1, 0.5);
    captureValueText(valueText);

    const trackStart = 386;
    const trackWidth = 174;
    const fill = this.add.rectangle(trackStart, y, 0, 8, GOLD, 0.92).setOrigin(0, 0.5);
    const knob = addStarBadge(this, trackStart, y, 11, true, 4);
    const updateView = (): void => {
      const value = readValue();
      fill.width = Math.max(3, trackWidth * value);
      knob.setX(trackStart + trackWidth * value);
      valueText.setText(`${Math.round(value * 100)}%`);
    };
    const setFromPointer = (pointer: Phaser.Input.Pointer): void => {
      const value = Phaser.Math.Clamp((pointer.x - trackStart) / trackWidth, 0, 1);
      writeValue(Math.round(value * 20) / 20);
      updateView();
    };
    const hitArea = this.add.zone(473, y, 205, 42).setInteractive({ useHandCursor: true });
    const bindingIndex = this.controls.length;
    hitArea.on('pointerdown', (pointer: Phaser.Input.Pointer) => {
      this.selectControl(bindingIndex);
      setFromPointer(pointer);
    });
    hitArea.on('pointermove', (pointer: Phaser.Input.Pointer) => {
      if (pointer.isDown) setFromPointer(pointer);
    });

    updateView();
    this.controls.push({
      setSelected: (selected) => {
        focus.setFillStyle(GOLD_LIGHT, selected ? 0.08 : 0);
        focus.setStrokeStyle(2, GOLD, selected ? 0.62 : 0);
      },
      activate: () => {
        writeValue(readValue() >= 0.5 ? 0 : 0.8);
        updateView();
      },
      adjust: (direction) => {
        writeValue(Phaser.Math.Clamp(readValue() + direction * 0.05, 0, 1));
        updateView();
      },
    });
  }

  private createToggle(
    label: string,
    y: number,
    readValue: () => boolean,
    writeValue: (value: boolean) => void,
    notify = true,
  ): () => void {
    const focus = this.add.rectangle(397, y, 350, 42, 0xe7bd62, 0)
      .setStrokeStyle(2, GOLD, 0);
    this.add.text(261, y, label, {
      color: INK,
      fontFamily: READING_FONT,
      fontSize: '17px',
      fontStyle: 'bold',
    }).setOrigin(0, 0.5);
    const switchGraphics = this.add.graphics();
    const draw = (): void => {
      const active = readValue();
      switchGraphics.clear();
      switchGraphics.fillStyle(active ? 0xc99535 : 0x5b432b, 1);
      switchGraphics.lineStyle(3, active ? 0x7a4e1f : 0x3f2c1d, 1);
      switchGraphics.fillRoundedRect(511, y - 14, 50, 28, 8);
      switchGraphics.strokeRoundedRect(511, y - 14, 50, 28, 8);
      switchGraphics.fillStyle(active ? GOLD_LIGHT : 0xc2a574, 1);
      switchGraphics.fillCircle(active ? 546 : 526, y, 9);
      switchGraphics.lineStyle(2, active ? 0x9b681f : 0x6a4b2b, 1);
      switchGraphics.strokeCircle(active ? 546 : 526, y, 9);
    };
    const bindingIndex = this.controls.length;
    const hitArea = this.add.zone(397, y, 350, 40).setInteractive({ useHandCursor: true });
    const toggle = (): void => {
      playUiConfirm(this);
      writeValue(!readValue());
      draw();
      if (notify) this.showToast(`${label}：${readValue() ? '开启' : '关闭'}`);
    };
    hitArea.on('pointerover', () => {
      if (bindingIndex !== this.selectedIndex) playUiHover(this);
      this.selectControl(bindingIndex);
    });
    hitArea.on('pointerdown', toggle);

    draw();
    this.controls.push({
      setSelected: (selected) => {
        focus.setFillStyle(GOLD_LIGHT, selected ? 0.07 : 0);
        focus.setStrokeStyle(2, GOLD, selected ? 0.58 : 0);
      },
      activate: toggle,
    });
    return draw;
  }

  private createGuideAndProgress(): void {
    this.add.text(694, 185, [
      '键盘操作',
      '↑ ↓ / W S   选择项目',
      '← → / A D   调整数值',
      'Enter / 空格   确认',
      'Esc   返回冒险日志',
    ], {
      color: INK,
      fontFamily: READING_FONT,
      fontSize: '16px',
      fontStyle: 'bold',
      lineSpacing: 7,
    });

    this.add.text(694, 338, '本地探险记录', {
      color: MUTED_INK,
      fontFamily: PIXEL_FONT,
      fontSize: '15px',
      fontStyle: 'bold',
    });
    this.progressSummaryText = this.add.text(694, 365, '', {
      color: INK,
      fontFamily: READING_FONT,
      fontSize: '15px',
      fontStyle: 'bold',
      lineSpacing: 4,
    });
    this.refreshProgressSummary();

    this.add.text(694, 437, '进度管理', {
      color: '#8b3528',
      fontFamily: PIXEL_FONT,
      fontSize: '17px',
      fontStyle: 'bold',
    });
    this.add.text(694, 466, [
      '重置会清空关卡星星、地图解锁和图鉴记录。',
      '声音与画面设置会保留，并且需要再次确认。',
    ], {
      color: '#673a28',
      fontFamily: READING_FONT,
      fontSize: '15px',
      fontStyle: 'bold',
      lineSpacing: 7,
      wordWrap: { width: 335 },
    });
  }

  private createFooterActions(): void {
    this.createPixelButton(772, 574, 146, 42, '恢复默认', () => {
      this.settings = this.store.reset();
      this.applyAudioSettings();
      this.scene.restart();
    });
    this.createPixelButton(958, 574, 146, 42, '重置进度', () => {
      this.openResetConfirmation();
    }, true);

    const backFocus = this.add.rectangle(640, 670, 70, 54, 0xf7ce69, 0)
      .setStrokeStyle(2, GOLD_LIGHT, 0);
    const backHit = this.add.zone(640, 670, 86, 62).setInteractive({ useHandCursor: true });
    const backIndex = this.controls.length;
    backHit.on('pointerover', () => {
      if (backIndex !== this.selectedIndex) playUiHover(this);
      this.selectControl(backIndex);
    });
    backHit.on('pointerdown', () => {
      playUiConfirm(this);
      this.returnToMenu();
    });
    this.add.text(640, 704, '返回', {
      color: '#f7d47b',
      fontFamily: PIXEL_FONT,
      fontSize: '12px',
      fontStyle: 'bold',
      stroke: '#1b2430',
      strokeThickness: 3,
    }).setOrigin(0.5);
    this.controls.push({
      setSelected: (selected) => {
        backFocus.setFillStyle(GOLD_LIGHT, selected ? 0.11 : 0);
        backFocus.setStrokeStyle(2, GOLD_LIGHT, selected ? 0.78 : 0);
      },
      activate: () => this.returnToMenu(),
    });
  }

  private createPixelButton(
    x: number,
    y: number,
    width: number,
    height: number,
    label: string,
    onPress: () => void,
    danger = false,
  ): void {
    const outer = this.add.rectangle(0, 0, width, height, danger ? 0x7c3d2c : 0x7a5529, 1);
    const inner = this.add.rectangle(0, -2, width - 8, height - 8, danger ? 0xa95a43 : 0xd5a94f, 1)
      .setStrokeStyle(2, danger ? 0xd58b69 : 0xffdc72, 0.72);
    const text = this.add.text(0, -1, label, {
      color: danger ? '#fff0cf' : '#432b18',
      fontFamily: PIXEL_FONT,
      fontSize: '15px',
      fontStyle: 'bold',
      stroke: danger ? '#5f2d24' : '#efd38e',
      strokeThickness: 2,
    }).setOrigin(0.5);
    const container = this.add.container(x, y, [outer, inner, text])
      .setSize(width, height)
      .setInteractive({ useHandCursor: true });
    const bindingIndex = this.controls.length;
    container.on('pointerover', () => {
      if (bindingIndex !== this.selectedIndex) playUiHover(this);
      this.selectControl(bindingIndex);
      container.setScale(1.035);
      inner.setFillStyle(danger ? 0xc76e51 : 0xe6bd63);
    });
    container.on('pointerout', () => {
      container.setScale(1);
      inner.setFillStyle(danger ? 0xa95a43 : 0xd5a94f);
    });
    container.on('pointerdown', () => {
      playUiConfirm(this);
      this.tweens.add({
        targets: container,
        scale: 0.95,
        duration: this.settings.reducedMotion ? 1 : 70,
        ease: 'Stepped',
        yoyo: true,
        onComplete: onPress,
      });
    });
    this.controls.push({
      setSelected: (selected) => {
        outer.setFillStyle(selected ? GOLD_LIGHT : danger ? 0x7c3d2c : 0x7a5529);
      },
      activate: onPress,
    });
  }

  private createToast(): void {
    this.toastText = this.add.text(640, 627, '', {
      color: '#ffe69a',
      fontFamily: PIXEL_FONT,
      fontSize: '13px',
      fontStyle: 'bold',
      stroke: '#172336',
      strokeThickness: 4,
    }).setOrigin(0.5).setDepth(50).setAlpha(0);
  }

  private bindKeyboard(): void {
    const keyboard = this.input.keyboard;
    if (!keyboard) return;
    const moveUp = (): void => this.moveSelection(-1);
    const moveDown = (): void => this.moveSelection(1);
    const adjustLeft = (): void => this.adjustSelection(-1);
    const adjustRight = (): void => this.adjustSelection(1);
    const activate = (): void => {
      if (!this.modalOpen) this.controls[this.selectedIndex]?.activate();
    };
    const escape = (): void => {
      if (this.modalOpen) {
        this.closeResetModal?.();
      } else {
        this.returnToMenu();
      }
    };

    keyboard.on('keydown-UP', moveUp);
    keyboard.on('keydown-W', moveUp);
    keyboard.on('keydown-DOWN', moveDown);
    keyboard.on('keydown-S', moveDown);
    keyboard.on('keydown-LEFT', adjustLeft);
    keyboard.on('keydown-A', adjustLeft);
    keyboard.on('keydown-RIGHT', adjustRight);
    keyboard.on('keydown-D', adjustRight);
    keyboard.on('keydown-ENTER', activate);
    keyboard.on('keydown-SPACE', activate);
    keyboard.on('keydown-ESC', escape);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      keyboard.off('keydown-UP', moveUp);
      keyboard.off('keydown-W', moveUp);
      keyboard.off('keydown-DOWN', moveDown);
      keyboard.off('keydown-S', moveDown);
      keyboard.off('keydown-LEFT', adjustLeft);
      keyboard.off('keydown-A', adjustLeft);
      keyboard.off('keydown-RIGHT', adjustRight);
      keyboard.off('keydown-D', adjustRight);
      keyboard.off('keydown-ENTER', activate);
      keyboard.off('keydown-SPACE', activate);
      keyboard.off('keydown-ESC', escape);
    });
  }

  private moveSelection(offset: number): void {
    if (this.modalOpen) return;
    this.selectControl(Phaser.Math.Wrap(this.selectedIndex + offset, 0, this.controls.length));
  }

  private selectControl(index: number): void {
    this.selectedIndex = index;
    this.controls.forEach((control, controlIndex) => control.setSelected(controlIndex === index));
  }

  private adjustSelection(direction: number): void {
    if (this.modalOpen) return;
    this.controls[this.selectedIndex]?.adjust?.(direction);
  }

  private updateSettings(patch: Partial<Omit<GameSettings, 'version'>>): void {
    this.settings = this.store.update(patch);
    this.applyAudioSettings();
    this.masterValueText?.setText(`${Math.round(this.settings.masterVolume * 100)}%`);
    this.effectsValueText?.setText(`${Math.round(this.settings.effectsVolume * 100)}%`);
  }

  private applyAudioSettings(): void {
    this.sound.volume = this.settings.masterVolume;
    this.sound.mute = !this.settings.audioEnabled;
  }

  private refreshProgressSummary(): void {
    const stars = new StarManager(new SaveManager(window.localStorage));
    const nodes = createMapNodes(stars.getProgress());
    const completed = nodes.filter((node) => node.completed).length;
    const unlocked = nodes.filter((node) => node.unlocked).length;
    const knowledge = new ProgressStore(window.localStorage).load().unlockedKnowledgeIds.length;
    this.progressSummaryText.setText([
      `完成关卡 ${completed}/${nodes.length}  ·  收集星星 ${stars.getTotalStars()}`,
      `已开放地图 ${unlocked}  ·  图鉴记录 ${knowledge}`,
    ]);
  }

  private openResetConfirmation(): void {
    if (this.modalOpen) return;
    this.modalOpen = true;
    const shade = this.add.rectangle(640, 360, 1280, 720, 0x06101d, 0.76)
      .setInteractive()
      .setDepth(100);
    const panel = this.add.rectangle(640, 355, 520, 250, 0xe5c886, 1)
      .setStrokeStyle(6, 0x56391f, 1)
      .setDepth(101);
    const inner = this.add.rectangle(640, 355, 494, 224, 0xf2dda6, 1)
      .setStrokeStyle(2, 0xa7793d, 1)
      .setDepth(102);
    const title = this.add.text(640, 286, '确认重置探险进度？', {
      color: '#78352a',
      fontFamily: PIXEL_FONT,
      fontSize: '22px',
      fontStyle: 'bold',
    }).setOrigin(0.5).setDepth(103);
    const body = this.add.text(640, 340, '星星、地图解锁与图鉴记录将被清空。\n这个操作不能撤销。', {
      color: INK,
      fontFamily: READING_FONT,
      fontSize: '17px',
      fontStyle: 'bold',
      align: 'center',
      lineSpacing: 7,
    }).setOrigin(0.5).setDepth(103);
    const cancel = this.modalButton(553, 416, '取消', false);
    const confirm = this.modalButton(727, 416, '确认重置', true);
    const modalObjects: Phaser.GameObjects.GameObject[] = [
      shade, panel, inner, title, body, cancel, confirm,
    ];
    const close = (): void => {
      modalObjects.forEach((object) => object.destroy());
      this.modalOpen = false;
      this.closeResetModal = null;
    };
    this.closeResetModal = close;
    shade.on('pointerdown', close);
    cancel.on('pointerdown', close);
    confirm.on('pointerdown', () => {
      window.localStorage.removeItem(MAP_SAVE_KEY);
      window.localStorage.removeItem(LEGACY_PROGRESS_KEY);
      close();
      this.refreshProgressSummary();
      this.showToast('探险进度已重置，第一关重新开放');
    });
  }

  private modalButton(
    x: number,
    y: number,
    label: string,
    danger: boolean,
  ): Phaser.GameObjects.Container {
    const background = this.add.rectangle(0, 0, 142, 44, danger ? 0x9b4b38 : 0xb58743, 1)
      .setStrokeStyle(3, danger ? 0x6e3027 : 0x60401f, 1);
    const text = this.add.text(0, 0, label, {
      color: danger ? '#fff0d2' : INK,
      fontFamily: PIXEL_FONT,
      fontSize: '15px',
      fontStyle: 'bold',
    }).setOrigin(0.5);
    return this.add.container(x, y, [background, text])
      .setSize(142, 44)
      .setInteractive({ useHandCursor: true })
      .setDepth(104);
  }

  private async toggleFullscreen(): Promise<void> {
    try {
      if (document.fullscreenElement) {
        await document.exitFullscreen();
      } else {
        const target = this.game.canvas.parentElement ?? this.game.canvas;
        await target.requestFullscreen();
      }
    } catch {
      this.showToast('浏览器没有允许全屏，请检查页面权限');
    } finally {
      this.refreshFullscreenToggle?.();
    }
  }

  private handleFullscreenChange = (): void => {
    this.refreshFullscreenToggle?.();
  };

  private showToast(message: string): void {
    this.tweens.killTweensOf(this.toastText);
    this.toastText.setText(message).setAlpha(1);
    this.tweens.add({
      targets: this.toastText,
      alpha: 0,
      delay: 1_450,
      duration: this.settings.reducedMotion ? 1 : 320,
    });
  }

  private returnToMenu(): void {
    if (this.leavingScene) return;
    this.leavingScene = true;
    // 延后一帧切换，避免当前 Esc 事件被刚创建的主菜单再次接收。
    this.time.delayedCall(0, () => this.scene.start('MainMenuScene'));
  }
}
