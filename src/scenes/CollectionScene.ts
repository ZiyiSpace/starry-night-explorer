import * as Phaser from 'phaser';
import {
  createCollectionCards,
  type CollectionCard,
} from '../collection/CollectionBook';
import { createMapNodes, type LevelId } from '../map/MapNode';
import { SaveManager } from '../map/SaveManager';
import { StarManager } from '../map/StarManager';

interface FrameCrop {
  x: number;
  y: number;
  width: number;
  height: number;
}

interface CardView {
  card: CollectionCard;
  container: Phaser.GameObjects.Container;
  hitArea: Phaser.GameObjects.Zone;
  corners: Phaser.GameObjects.Rectangle[];
}

interface CollectionSceneData {
  returnScene?: 'MainMenuScene' | 'MenuScene';
}

const SOURCE_WIDTH = 1_672;
const SOURCE_HEIGHT = 941;
const INK = '#4a311c';
const BODY_INK = '#4f321d';
const PIXEL_FONT = '"Courier New", "Microsoft YaHei", monospace';
const READING_FONT = '"Microsoft YaHei", "PingFang SC", "Noto Sans CJK SC", sans-serif';

const CARD_POSITIONS = [
  [367, 248], [522, 248], [679, 248],
  [367, 429], [522, 429], [679, 429],
  [367, 611], [522, 611], [679, 611],
] as const;

const MAP_FRAMES: Record<string, FrameCrop> = {
  'collection-star-filled': { x: 240, y: 710, width: 125, height: 125 },
  'collection-lock': { x: 620, y: 710, width: 105, height: 130 },
  'collection-thumbnail-1-1': { x: 25, y: 105, width: 260, height: 245 },
};

export class CollectionScene extends Phaser.Scene {
  private cards: CollectionCard[] = [];
  private cardViews: CardView[] = [];
  private detailLayer!: Phaser.GameObjects.Container;
  private selectedIndex = 0;
  private statusText!: Phaser.GameObjects.Text;
  private returnSceneKey: CollectionSceneData['returnScene'] = 'MainMenuScene';

  constructor() {
    super({ key: 'CollectionScene' });
  }

  create(data: CollectionSceneData = {}): void {
    this.returnSceneKey = data.returnScene ?? 'MainMenuScene';
    this.prepareTextures();
    this.createBackground();

    const stars = new StarManager(new SaveManager(window.localStorage));
    this.cards = createCollectionCards(createMapNodes(stars.getProgress()));
    this.detailLayer = this.add.container(0, 0);

    this.cards.forEach((card, index) => this.createCard(card, index));
    this.createNavigation();
    this.bindKeyboard();

    const firstRecorded = this.cards.findIndex((card) => card.status === 'collected');
    const firstDiscoverable = this.cards.findIndex((card) => card.status === 'discoverable');
    this.selectCard(firstRecorded >= 0 ? firstRecorded : Math.max(firstDiscoverable, 0));
    this.cameras.main.fadeIn(230, 3, 8, 18);
  }

  private prepareTextures(): void {
    const texture = this.textures.get('map-assets');
    texture.setFilter(Phaser.Textures.FilterMode.NEAREST);
    this.textures.get('collection-journal-background').setFilter(Phaser.Textures.FilterMode.NEAREST);

    Object.entries(MAP_FRAMES).forEach(([name, crop]) => {
      if (!texture.has(name)) {
        texture.add(name, 0, crop.x, crop.y, crop.width, crop.height);
      }
    });
  }

  private createBackground(): void {
    this.add.image(
      this.scale.width / 2,
      this.scale.height / 2,
      'collection-journal-background',
    ).setDisplaySize(this.scale.width, this.scale.height).setDepth(-10);

    this.statusText = this.add.text(this.x(836), this.y(843), '', {
      color: '#f4d77d',
      fontFamily: PIXEL_FONT,
      fontSize: '13px',
      fontStyle: 'bold',
      stroke: '#132031',
      strokeThickness: 3,
    }).setOrigin(0.5).setDepth(20).setAlpha(0);
  }

  private createCard(card: CollectionCard, index: number): void {
    const [sourceX, sourceY] = CARD_POSITIONS[index];
    const x = this.x(sourceX);
    const y = this.y(sourceY);
    const container = this.add.container(x, y).setDepth(3);
    const corners = this.createSelectionCorners();
    container.add(corners);

    if (card.status === 'collected') {
      const thumbnail = this.createThumbnail(card.levelId);
      if (thumbnail) container.add(thumbnail);
      const levelTag = this.add.text(0, this.sy(-57), card.levelId ?? '', {
        color: '#fff0ba',
        fontFamily: PIXEL_FONT,
        fontSize: '11px',
        fontStyle: 'bold',
        stroke: '#49301a',
        strokeThickness: 3,
      }).setOrigin(0.5);
      container.add(levelTag);
      this.addStars(container, card.stars);
    } else if (card.status === 'discoverable') {
      const questionMark = this.add.text(0, this.sy(-10), '?', {
        color: '#8c6a3d',
        fontFamily: PIXEL_FONT,
        fontSize: '37px',
        fontStyle: 'bold',
        stroke: '#f8e1aa',
        strokeThickness: 2,
      }).setOrigin(0.5);
      const label = this.add.text(0, this.sy(25), '待发现', {
        color: '#765a38',
        fontFamily: PIXEL_FONT,
        fontSize: '12px',
        fontStyle: 'bold',
      }).setOrigin(0.5);
      container.add([questionMark, label]);
    } else if (card.status === 'locked') {
      const shadow = this.add.rectangle(0, this.sy(-10), this.sx(92), this.sy(88), 0x342c20, 0.68);
      const lock = this.add.image(0, this.sy(-10), 'map-assets', 'collection-lock')
        .setDisplaySize(this.sx(34), this.sy(42));
      container.add([shadow, lock]);
    } else {
      const dots = this.add.text(0, this.sy(-8), '…', {
        color: '#a4804f',
        fontFamily: PIXEL_FONT,
        fontSize: '31px',
        fontStyle: 'bold',
      }).setOrigin(0.5);
      container.add(dots);
    }

    const hitArea = this.add.zone(x, y, this.sx(106), this.sy(146))
      .setInteractive({ useHandCursor: card.status !== 'locked' && card.status !== 'future' })
      .setDepth(7);
    hitArea.on('pointerover', () => {
      if (card.status === 'locked' || card.status === 'future') return;
      this.selectCard(index);
      this.tweens.add({ targets: container, scale: 1.035, duration: 90, ease: 'Stepped' });
    });
    hitArea.on('pointerout', () => {
      this.tweens.add({ targets: container, scale: 1, duration: 90, ease: 'Stepped' });
    });
    hitArea.on('pointerdown', () => this.handleCardPress(index));

    this.cardViews.push({ card, container, hitArea, corners });
  }

  private createSelectionCorners(): Phaser.GameObjects.Rectangle[] {
    const halfWidth = this.sx(54);
    const halfHeight = this.sy(73);
    const color = 0xffd363;
    const pieces = [
      this.add.rectangle(-halfWidth + this.sx(9), -halfHeight, this.sx(18), this.sy(3), color),
      this.add.rectangle(-halfWidth, -halfHeight + this.sy(9), this.sx(3), this.sy(18), color),
      this.add.rectangle(halfWidth - this.sx(9), -halfHeight, this.sx(18), this.sy(3), color),
      this.add.rectangle(halfWidth, -halfHeight + this.sy(9), this.sx(3), this.sy(18), color),
      this.add.rectangle(-halfWidth + this.sx(9), halfHeight, this.sx(18), this.sy(3), color),
      this.add.rectangle(-halfWidth, halfHeight - this.sy(9), this.sx(3), this.sy(18), color),
      this.add.rectangle(halfWidth - this.sx(9), halfHeight, this.sx(18), this.sy(3), color),
      this.add.rectangle(halfWidth, halfHeight - this.sy(9), this.sx(3), this.sy(18), color),
    ];
    pieces.forEach((piece) => piece.setAlpha(0));
    return pieces;
  }

  private createThumbnail(levelId: LevelId | null): Phaser.GameObjects.Image | null {
    if (levelId !== '1-1') return null;
    return this.add.image(0, this.sy(-11), 'map-assets', 'collection-thumbnail-1-1')
      .setDisplaySize(this.sx(75), this.sy(70));
  }

  private addStars(container: Phaser.GameObjects.Container, stars: number): void {
    for (let index = 0; index < stars; index += 1) {
      const star = this.add.image(this.sx((index - 1) * 34), this.sy(55), 'map-assets', 'collection-star-filled')
        .setDisplaySize(this.sx(23), this.sy(23));
      container.add(star);
    }
  }

  private createNavigation(): void {
    this.createNavigationZone(95, 871, () => this.showStatus('这是第一册图鉴。'));
    this.createNavigationZone(834, 871, () => this.scene.start(this.returnSceneKey));
    this.createNavigationZone(1_576, 871, () => this.showStatus('新的图鉴页将在后续章节出现。'));
  }

  private createNavigationZone(sourceX: number, sourceY: number, onPress: () => void): void {
    const zone = this.add.zone(this.x(sourceX), this.y(sourceY), this.sx(94), this.sy(84))
      .setInteractive({ useHandCursor: true })
      .setDepth(8);
    zone.on('pointerdown', onPress);
  }

  private bindKeyboard(): void {
    this.input.keyboard?.on('keydown-LEFT', () => this.moveSelection(-1));
    this.input.keyboard?.on('keydown-A', () => this.moveSelection(-1));
    this.input.keyboard?.on('keydown-RIGHT', () => this.moveSelection(1));
    this.input.keyboard?.on('keydown-D', () => this.moveSelection(1));
    this.input.keyboard?.on('keydown-UP', () => this.moveSelection(-3));
    this.input.keyboard?.on('keydown-W', () => this.moveSelection(-3));
    this.input.keyboard?.on('keydown-DOWN', () => this.moveSelection(3));
    this.input.keyboard?.on('keydown-S', () => this.moveSelection(3));
    this.input.keyboard?.on('keydown-ENTER', () => this.handleCardPress(this.selectedIndex));
    this.input.keyboard?.on('keydown-SPACE', () => this.handleCardPress(this.selectedIndex));
    this.input.keyboard?.on('keydown-ESC', () => this.scene.start(this.returnSceneKey));
  }

  private moveSelection(offset: number): void {
    const next = Phaser.Math.Wrap(this.selectedIndex + offset, 0, this.cardViews.length);
    this.selectCard(next);
  }

  private handleCardPress(index: number): void {
    const card = this.cards[index];
    if (card.status === 'locked') {
      this.showStatus('先在地图中完成前置关卡，才能解锁这页档案。');
      const view = this.cardViews[index];
      this.tweens.add({ targets: view.container, x: view.container.x + 5, duration: 45, ease: 'Stepped', yoyo: true, repeat: 3 });
      return;
    }
    if (card.status === 'future') {
      this.showStatus('新的探险章节正在准备中。');
      return;
    }
    this.selectCard(index);
  }

  private selectCard(index: number): void {
    this.selectedIndex = index;
    this.cardViews.forEach((view, viewIndex) => {
      const selected = viewIndex === index;
      view.corners.forEach((piece) => piece.setAlpha(selected ? 1 : 0));
    });
    this.renderDetail(this.cards[index]);
  }

  private renderDetail(card: CollectionCard): void {
    this.detailLayer.removeAll(true);
    const addText = (
      sourceX: number,
      sourceY: number,
      text: string,
      style: Phaser.Types.GameObjects.Text.TextStyle,
      origin: [number, number] = [0.5, 0.5],
    ): Phaser.GameObjects.Text => {
      const label = this.add.text(this.x(sourceX), this.y(sourceY), text, {
        fontFamily: READING_FONT,
        resolution: 2,
        ...style,
      }).setOrigin(origin[0], origin[1]);
      this.detailLayer.add(label);
      return label;
    };

    if (card.status === 'collected' && card.detail) {
      addText(1_210, 201, `${card.levelId} · ${card.title}`, {
        color: INK,
        fontSize: '23px',
        fontStyle: 'bold',
        fixedWidth: this.sx(250),
        fixedHeight: this.sy(48),
        align: 'center',
        maxLines: 1,
      });
      const thumbnail = this.createThumbnail(card.levelId);
      if (thumbnail) {
        thumbnail.setPosition(this.x(964), this.y(280)).setDisplaySize(this.sx(155), this.sy(145));
        this.detailLayer.add(thumbnail);
      }
      addText(1_231, 301, card.detail.summary, {
        color: BODY_INK,
        fontSize: '16px',
        fontStyle: 'bold',
        fixedWidth: this.sx(238),
        fixedHeight: this.sy(108),
        wordWrap: { width: this.sx(220), useAdvancedWrap: true },
        align: 'center',
        lineSpacing: 6,
        maxLines: 3,
        stroke: '#f4dfaa',
        strokeThickness: 1,
      });
      [884, 992, 1_103, 1_218, 1_332].forEach((sourceX, index) => {
        addText(sourceX, 454, card.detail?.tags[index] ?? '', {
          color: '#6a4522',
          fontSize: '13px',
          fontStyle: 'bold',
          fixedWidth: this.sx(92),
          fixedHeight: this.sy(34),
          align: 'center',
          maxLines: 1,
        });
      });
      addText(990, 526, '科学原理', {
        color: INK,
        fontSize: '16px',
        fontStyle: 'bold',
        fixedWidth: this.sx(250),
        fixedHeight: this.sy(30),
        align: 'center',
        maxLines: 1,
      });
      addText(990, 574, card.detail.principle, {
        color: BODY_INK,
        fontSize: '14px',
        fontStyle: 'bold',
        fixedWidth: this.sx(258),
        fixedHeight: this.sy(78),
        wordWrap: { width: this.sx(242), useAdvancedWrap: true },
        align: 'center',
        lineSpacing: 4,
        maxLines: 3,
        stroke: '#f4dfaa',
        strokeThickness: 1,
      });
      addText(1_255, 526, '核心公式', {
        color: '#315f70',
        fontSize: '16px',
        fontStyle: 'bold',
        fixedWidth: this.sx(205),
        fixedHeight: this.sy(30),
        align: 'center',
        maxLines: 1,
      });
      addText(1_255, 574, card.detail.formula, {
        color: '#245d73',
        fontSize: '15px',
        fontStyle: 'bold',
        fixedWidth: this.sx(205),
        fixedHeight: this.sy(72),
        align: 'center',
        lineSpacing: 7,
        maxLines: 2,
        stroke: '#e7ddb5',
        strokeThickness: 1,
      });
      addText(1_115, 674, '实验记录', {
        color: INK,
        fontSize: '16px',
        fontStyle: 'bold',
        fixedWidth: this.sx(500),
        fixedHeight: this.sy(32),
        align: 'center',
        maxLines: 1,
      });
      addText(1_115, 733, card.detail.observation, {
        color: BODY_INK,
        fontSize: '16px',
        fontStyle: 'bold',
        fixedWidth: this.sx(520),
        fixedHeight: this.sy(90),
        wordWrap: { width: this.sx(500), useAdvancedWrap: true },
        align: 'center',
        lineSpacing: 6,
        maxLines: 3,
        stroke: '#f4dfaa',
        strokeThickness: 1,
      });
      return;
    }

    const isDiscoverable = card.status === 'discoverable';
    const isRecordedWithoutDetail = card.status === 'collected';
    addText(1_210, 201, isDiscoverable
      ? `${card.levelId} · 待发现`
      : isRecordedWithoutDetail
        ? `${card.levelId} · 档案待整理`
        : '档案尚未解锁', {
      color: INK,
      fontSize: '23px',
      fontStyle: 'bold',
      fixedWidth: this.sx(250),
      fixedHeight: this.sy(48),
      align: 'center',
      maxLines: 1,
    });
    if (isDiscoverable || isRecordedWithoutDetail) {
      addText(964, 280, '?', {
        color: isRecordedWithoutDetail ? '#75906c' : '#927144',
        fontSize: '62px',
        fontStyle: 'bold',
      });
    } else {
      const lock = this.add.image(this.x(964), this.y(280), 'map-assets', 'collection-lock')
        .setDisplaySize(this.sx(54), this.sy(66));
      this.detailLayer.add(lock);
    }
    addText(1_231, 302, isDiscoverable
      ? '完成关卡后，\n这里会自动写下\n新的发现。'
      : isRecordedWithoutDetail
        ? '这次探险已经记录，\n详细知识卡正在整理中。'
        : '前往地图继续探索，\n解锁新的知识档案。', {
      color: BODY_INK,
      fontSize: '16px',
      fontStyle: 'bold',
      fixedWidth: this.sx(238),
      fixedHeight: this.sy(108),
      wordWrap: { width: this.sx(220), useAdvancedWrap: true },
      align: 'center',
      lineSpacing: 6,
      maxLines: 3,
      stroke: '#f4dfaa',
      strokeThickness: 1,
    });
    addText(1_115, 670, isDiscoverable
      ? '现在就去完成关卡吧！'
      : isRecordedWithoutDetail
        ? '新的知识条目将随关卡更新。'
        : '这页仍被封存，等待下一次探险。', {
      color: '#8b6738',
      fontSize: '17px',
      fontStyle: 'bold',
    });
  }

  private showStatus(message: string): void {
    this.statusText.setText(message).setAlpha(1);
    this.tweens.killTweensOf(this.statusText);
    this.tweens.add({
      targets: this.statusText,
      alpha: 0,
      delay: 1_500,
      duration: 400,
      ease: 'Stepped',
    });
  }

  private x(sourceX: number): number {
    return (sourceX / SOURCE_WIDTH) * this.scale.width;
  }

  private y(sourceY: number): number {
    return (sourceY / SOURCE_HEIGHT) * this.scale.height;
  }

  private sx(sourceWidth: number): number {
    return (sourceWidth / SOURCE_WIDTH) * this.scale.width;
  }

  private sy(sourceHeight: number): number {
    return (sourceHeight / SOURCE_HEIGHT) * this.scale.height;
  }
}
