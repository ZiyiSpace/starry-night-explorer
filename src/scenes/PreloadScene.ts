import * as Phaser from 'phaser';
import { SettingsStore } from '../services/SettingsStore';

export class PreloadScene extends Phaser.Scene {
  constructor() {
    super({ key: 'PreloadScene' });
  }

  preload(): void {
    this.add.text(this.scale.width / 2, this.scale.height / 2, '正在整理实验器材...', {
      color: '#fff5ca',
      fontFamily: 'Arial, sans-serif',
      fontSize: '26px',
    }).setOrigin(0.5);

    this.load.image('background', 'assets/ui/背景图.png');
    this.load.image('home', 'assets/ui/首页.png');
    this.load.audio('bgm-space-quest-intro', 'assets/audio/space-quest-intro.ogg');
    this.load.audio('bgm-space-quest-loop', 'assets/audio/space-quest-loop.ogg');
    this.load.audio('ui-hover', 'assets/audio/ui-hover-loud.wav');
    this.load.audio('ui-confirm', 'assets/audio/ui-confirm-loud.wav');
    this.load.image('notebook', 'assets/ui/手册页面.jpg');
    this.load.image('detail-page', 'assets/ui/2级页面.jpg');
    this.load.image('level-map', 'assets/ui/关卡地图.jpg');
    this.load.image('earth-planet', 'assets/ui/earth-planet.png');
    this.load.image('map-background', 'assets/map/map-background.png');
    this.load.image('map-assets', 'assets/map/map-assets-dynamic.png');
    this.load.image(
      'adventure-journal-background',
      'assets/menu/adventure-journal-background.png',
    );
    this.load.image('menu-icon-adventure', 'assets/menu/icon-adventure.png');
    this.load.image('menu-icon-map', 'assets/menu/icon-map.png');
    this.load.image('menu-icon-collection', 'assets/menu/icon-collection.png');
    this.load.image('menu-icon-settings', 'assets/menu/icon-settings.png');
    this.load.image('menu-icon-sparkle', 'assets/menu/icon-sparkle.png');
    this.load.image(
      'collection-journal-background',
      'assets/collection/collection-journal-background.png',
    );
    this.load.image(
      'settings-journal-background',
      'assets/settings/settings-journal-background.png',
    );

    this.load.image('map-background-far', 'assets/game/map/background-far.png');
    this.load.image('map-background-mid', 'assets/game/map/background-mid.png');
    this.load.image('map-background-near', 'assets/game/map/background-near.png');
    this.load.image('map-background-fx-mask', 'assets/game/map/background-fx-mask.png');
    this.load.spritesheet('map-level-nodes', 'assets/game/map/level-nodes.png', {
      frameWidth: 128,
      frameHeight: 112,
    });
    this.load.spritesheet('map-route-tiles', 'assets/game/map/route-tiles.png', {
      frameWidth: 24,
      frameHeight: 24,
    });
    this.load.spritesheet('map-lock', 'assets/game/map/lock.png', {
      frameWidth: 32,
      frameHeight: 40,
    });
    this.load.image('map-number-tag', 'assets/game/map/number-tag.png');
    this.load.image('map-completion-glow', 'assets/game/map/completion-state-green-glow.png');
    this.load.image('map-completion-stamp', 'assets/game/map/completion-state-completion-stamp.png');
    this.load.spritesheet('map-star-slot', 'assets/game/map/star-slot.png', {
      frameWidth: 28,
      frameHeight: 28,
    });

    this.load.spritesheet('astronaut-idle', 'assets/game/characters/astronaut-idle.png', {
      frameWidth: 64,
      frameHeight: 64,
    });
    this.load.spritesheet('astronaut-jump', 'assets/game/characters/astronaut-jump.png', {
      frameWidth: 64,
      frameHeight: 64,
    });
    this.load.spritesheet('astronaut-hover', 'assets/game/characters/astronaut-hover.png', {
      frameWidth: 64,
      frameHeight: 64,
    });
    this.load.spritesheet('astronaut-actions', 'assets/game/characters/astronaut-actions.png', {
      frameWidth: 64,
      frameHeight: 64,
    });
    this.load.spritesheet('astronaut-turnaround', 'assets/game/characters/astronaut-turnaround.png', {
      frameWidth: 64,
      frameHeight: 64,
    });
    this.load.spritesheet('stardust-companion', 'assets/game/characters/stardust-companion.png', {
      frameWidth: 48,
      frameHeight: 48,
    });

    [
      'guidance-core',
      'communication-payload',
      'direction-console',
      'speed-console',
      'launch-lever',
    ].forEach((asset) => {
      this.load.image(`l01-${asset}`, `assets/game/levels/l01/${asset}.png`);
    });

    this.load.spritesheet('ui-panel-nine-slice', 'assets/game/ui/panel-nine-slice.png', {
      frameWidth: 96,
      frameHeight: 96,
    });
    this.load.spritesheet('ui-primary-button', 'assets/game/ui/primary-button.png', {
      frameWidth: 160,
      frameHeight: 48,
    });
    this.load.spritesheet('ui-secondary-button', 'assets/game/ui/secondary-button.png', {
      frameWidth: 144,
      frameHeight: 44,
    });
    this.load.image('ui-experiment-controls', 'assets/game/ui/experiment-controls.png');
    this.load.image('ui-task-tag', 'assets/game/ui/task-tag.png');
    this.load.image('ui-discovery-card', 'assets/game/ui/discovery-card.png');
    this.load.image('ui-hint-bubble', 'assets/game/ui/hint-bubble.png');
    this.load.image('ui-result-star-panel', 'assets/game/ui/result-star-panel.png');

    this.load.spritesheet('vfx-click-gold', 'assets/game/vfx/click-gold.png', {
      frameWidth: 48,
      frameHeight: 48,
    });
    this.load.spritesheet('vfx-trajectory-cyan', 'assets/game/vfx/trajectory-cyan.png', {
      frameWidth: 16,
      frameHeight: 16,
    });
    this.load.spritesheet('vfx-impact-coral', 'assets/game/vfx/impact-coral.png', {
      frameWidth: 64,
      frameHeight: 64,
    });
    this.load.spritesheet('vfx-stable-orbit-green', 'assets/game/vfx/stable-orbit-green.png', {
      frameWidth: 32,
      frameHeight: 32,
    });
    this.load.spritesheet('vfx-star-award', 'assets/game/vfx/star-award.png', {
      frameWidth: 48,
      frameHeight: 48,
    });
    this.load.spritesheet('vfx-square-dust', 'assets/game/vfx/square-dust.png', {
      frameWidth: 32,
      frameHeight: 32,
    });
    this.load.spritesheet('vfx-thruster-flame', 'assets/game/vfx/thruster-flame.png', {
      frameWidth: 40,
      frameHeight: 24,
    });
    this.load.spritesheet('vfx-communication-wave', 'assets/game/vfx/communication-wave.png', {
      frameWidth: 64,
      frameHeight: 64,
    });

    ['far', 'mid', 'near', 'fx-mask'].forEach((layer) => {
      this.load.image(`l04-background-${layer}`, `assets/game/levels/l04/background-${layer}.png`);
    });
    this.load.spritesheet('l04-transfer-satellite', 'assets/game/levels/l04/transfer-satellite.png', {
      frameWidth: 64,
      frameHeight: 64,
    });
    this.load.spritesheet('l04-orbit-tiles', 'assets/game/levels/l04/orbit-tiles.png', {
      frameWidth: 32,
      frameHeight: 16,
    });
    this.load.spritesheet('l04-apogee-window', 'assets/game/levels/l04/apogee-window.png', {
      frameWidth: 72,
      frameHeight: 72,
    });
    this.load.image('l04-debris-and-error', 'assets/game/levels/l04/debris-and-error.png');
    this.load.spritesheet('l04-propellant-cells', 'assets/game/levels/l04/propellant-cells.png', {
      frameWidth: 48,
      frameHeight: 48,
    });

    ['far', 'earth', 'moon', 'near', 'fx-mask'].forEach((layer) => {
      this.load.image(`l05-background-${layer}`, `assets/game/levels/l05/background-${layer}.png`);
    });
    this.load.spritesheet('l05-rescue-ship', 'assets/game/levels/l05/rescue-ship.png', {
      frameWidth: 96,
      frameHeight: 72,
    });
    this.load.spritesheet('l05-stranded-astronaut', 'assets/game/levels/l05/stranded-astronaut.png', {
      frameWidth: 64,
      frameHeight: 64,
    });
    this.load.image('l05-rendezvous-kit', 'assets/game/levels/l05/rendezvous-kit.png');
    this.load.spritesheet('l05-rescue-supplies', 'assets/game/levels/l05/rescue-supplies.png', {
      frameWidth: 64,
      frameHeight: 64,
    });

    ['far', 'mid', 'near', 'fx-mask'].forEach((layer) => {
      this.load.image(`l06-background-${layer}`, `assets/game/levels/l06/background-${layer}.png`);
    });
    this.load.spritesheet('l06-central-bodies', 'assets/game/levels/l06/central-bodies.png', {
      frameWidth: 160,
      frameHeight: 160,
    });
    this.load.spritesheet('l06-central-core-growth', 'assets/game/levels/l06/central-core-growth.png', {
      frameWidth: 160,
      frameHeight: 160,
    });
    this.load.spritesheet('l06-satellites', 'assets/game/levels/l06/satellites.png', {
      frameWidth: 48,
      frameHeight: 48,
    });
    this.load.image('l06-experiment-instruments', 'assets/game/levels/l06/experiment-instruments.png');
    this.load.spritesheet('l06-outcome-vfx', 'assets/game/levels/l06/outcome-vfx.png', {
      frameWidth: 64,
      frameHeight: 64,
    });

    ['far', 'mid', 'near', 'fx-mask'].forEach((layer) => {
      this.load.image(`l07-background-${layer}`, `assets/game/levels/l07/background-${layer}.png`);
    });
    ['body', 'corona', 'flare'].forEach((layer) => {
      this.load.spritesheet(`l07-sun-${layer}`, `assets/game/levels/l07/sun-${layer}.png`, {
        frameWidth: 240,
        frameHeight: 240,
      });
    });
    this.load.spritesheet('l07-planet-generator', 'assets/game/levels/l07/planet-generator.png', {
      frameWidth: 128,
      frameHeight: 128,
    });
    this.load.spritesheet('l07-planets', 'assets/game/levels/l07/planets.png', {
      frameWidth: 96,
      frameHeight: 96,
    });
    this.load.spritesheet('l07-resource-canisters', 'assets/game/levels/l07/resource-canisters.png', {
      frameWidth: 96,
      frameHeight: 96,
    });
    this.load.image('l07-orbit-environments', 'assets/game/levels/l07/orbit-environments.png');
    this.load.image(
      'l07-century-season-mask',
      'assets/game/levels/l07/century-acceleration-season-mask.png',
    );
    this.load.image(
      'l07-century-year-counter',
      'assets/game/levels/l07/century-acceleration-year-counter-base.png',
    );
    this.load.image(
      'l07-century-stable-glow',
      'assets/game/levels/l07/century-acceleration-stable-orbit-glow.png',
    );

    ['far', 'mid', 'near', 'fx-mask'].forEach((layer) => {
      this.load.image(`l02-background-${layer}`, `assets/game/levels/l02/background-${layer}.png`);
    });
    const l02Sheets = [
      ['facility-tiles', 32, 32],
      ['gravity-console', 96, 96],
      ['fuse-pickup', 32, 32],
      ['pressure-plate', 96, 32],
      ['isolation-gate', 96, 160],
      ['fuse-console', 112, 112],
      ['exit-door', 112, 160],
      ['facility-vfx', 64, 64],
    ] as const;
    l02Sheets.forEach(([key, frameWidth, frameHeight]) => {
      this.load.spritesheet(`l02-${key}`, `assets/game/levels/l02/${key}.png`, {
        frameWidth,
        frameHeight,
      });
    });
    this.load.image('l02-counterweight', 'assets/game/levels/l02/counterweight.png');

    ['far', 'mid', 'near', 'fx-mask'].forEach((layer) => {
      this.load.image(`l03-background-${layer}`, `assets/game/levels/l03/background-${layer}.png`);
    });
    ['body', 'clouds', 'highlight', 'atmosphere-danger'].forEach((layer) => {
      this.load.image(`l03-earth-${layer}`, `assets/game/levels/l03/earth-${layer}.png`);
    });
    this.load.spritesheet(
      'l03-communication-satellite',
      'assets/game/levels/l03/communication-satellite.png',
      { frameWidth: 64, frameHeight: 64 },
    );
    this.load.image('l03-launch-kit', 'assets/game/levels/l03/launch-kit.png');
    this.load.spritesheet('l03-outcome-vfx', 'assets/game/levels/l03/outcome-vfx.png', {
      frameWidth: 64,
      frameHeight: 64,
    });
  }

  create(): void {
    const settings = new SettingsStore(window.localStorage).load();
    this.sound.volume = settings.masterVolume;
    this.sound.mute = !settings.audioEnabled;
    this.scene.start('TitleScene');
  }
}
