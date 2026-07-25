import * as Phaser from 'phaser';
import { SettingsStore } from '../services/SettingsStore';

interface LivingBackgroundOptions {
  alpha?: number;
  depth?: number;
  overscan?: number;
}

interface StarfieldOptions {
  count?: number;
  depth?: number;
  minY?: number;
  maxY?: number;
}

const reducedMotion = (): boolean => (
  typeof window !== 'undefined'
  && (
    window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
    || new SettingsStore(window.localStorage).load().reducedMotion
  )
);

export const addLivingBackground = (
  scene: Phaser.Scene,
  texture: string,
  options: LivingBackgroundOptions = {},
): Phaser.GameObjects.Image => {
  const overscan = options.overscan ?? 28;
  const image = scene.add.image(scene.scale.width / 2, scene.scale.height / 2, texture)
    .setAlpha(options.alpha ?? 1)
    .setDepth(options.depth ?? -10);
  const coverScale = Math.max(
    (scene.scale.width + overscan * 2) / image.width,
    (scene.scale.height + overscan * 2) / image.height,
  );
  image.setScale(coverScale);

  if (!reducedMotion()) {
    const startScaleX = image.scaleX;
    const startScaleY = image.scaleY;
    scene.tweens.add({
      targets: image,
      x: image.x + 10,
      y: image.y - 6,
      scaleX: startScaleX * 1.025,
      scaleY: startScaleY * 1.025,
      duration: 12_000,
      ease: 'Sine.InOut',
      yoyo: true,
      repeat: -1,
    });
  }

  return image;
};

export const addAmbientStarfield = (
  scene: Phaser.Scene,
  options: StarfieldOptions = {},
): Phaser.GameObjects.Container => {
  const count = options.count ?? 34;
  const minY = options.minY ?? 18;
  const maxY = options.maxY ?? scene.scale.height - 22;
  const stars: Phaser.GameObjects.Arc[] = [];

  for (let index = 0; index < count; index += 1) {
    const x = 18 + ((index * 197 + 71) % (scene.scale.width - 36));
    const y = minY + ((index * 113 + 37) % Math.max(1, maxY - minY));
    const radius = index % 11 === 0 ? 2.4 : index % 4 === 0 ? 1.6 : 0.9;
    const color = index % 6 === 0 ? 0xffdf7b : index % 3 === 0 ? 0x8fdcff : 0xffffff;
    const star = scene.add.circle(x, y, radius, color, 0.28 + (index % 4) * 0.12);
    stars.push(star);

    if (!reducedMotion()) {
      scene.tweens.add({
        targets: star,
        alpha: 0.15 + ((index * 7) % 5) * 0.12,
        scale: index % 8 === 0 ? 1.8 : 1.25,
        duration: 900 + (index % 7) * 230,
        delay: (index % 9) * 120,
        ease: 'Sine.InOut',
        yoyo: true,
        repeat: -1,
      });
    }
  }

  const layer = scene.add.container(0, 0, stars).setDepth(options.depth ?? -8);
  if (!reducedMotion()) {
    scene.tweens.add({
      targets: layer,
      x: 9,
      y: -4,
      duration: 14_000,
      ease: 'Sine.InOut',
      yoyo: true,
      repeat: -1,
    });
  }
  return layer;
};

export const addStarBadge = (
  scene: Phaser.Scene,
  x: number,
  y: number,
  radius: number,
  filled = true,
  depth = 1,
): Phaser.GameObjects.Polygon => {
  const points: number[] = [];
  for (let index = 0; index < 10; index += 1) {
    const pointRadius = index % 2 === 0 ? radius : radius * 0.45;
    const angle = -Math.PI / 2 + index * Math.PI / 5;
    points.push(Math.cos(angle) * pointRadius, Math.sin(angle) * pointRadius);
  }

  return scene.add.polygon(
    x,
    y,
    points,
    filled ? 0xffd85a : 0x193653,
    filled ? 1 : 0.55,
  )
    .setStrokeStyle(filled ? 3 : 2, filled ? 0xfff0a3 : 0x6686a2, filled ? 1 : 0.7)
    .setDepth(depth);
};

export const addCelebrationBurst = (
  scene: Phaser.Scene,
  x: number,
  y: number,
  depth = 40,
): Phaser.GameObjects.Polygon => {
  const ring = scene.add.circle(x, y, 44, 0xffd85a, 0)
    .setStrokeStyle(4, 0xffe784, 0.9)
    .setScale(0.2)
    .setDepth(depth);
  const heroStar = addStarBadge(scene, x, y, 42, true, depth + 2).setScale(0.05).setAlpha(0);

  scene.tweens.add({
    targets: ring,
    scale: 2.2,
    alpha: 0,
    duration: reducedMotion() ? 1 : 760,
    ease: 'Cubic.Out',
  });
  scene.tweens.add({
    targets: heroStar,
    scale: 1,
    alpha: 1,
    angle: 360,
    duration: reducedMotion() ? 1 : 620,
    ease: 'Back.Out',
  });
  if (!reducedMotion()) {
    scene.tweens.add({
      targets: heroStar,
      scale: 1.08,
      duration: 1_150,
      delay: 700,
      ease: 'Sine.InOut',
      yoyo: true,
      repeat: -1,
    });
  }

  const colors = [0xffe784, 0x8fe8ff, 0xffffff];
  for (let index = 0; index < 18; index += 1) {
    const angle = (Math.PI * 2 * index) / 18;
    const distance = 72 + (index % 4) * 18;
    const spark = scene.add.circle(x, y, index % 3 === 0 ? 3.2 : 2, colors[index % colors.length], 1)
      .setDepth(depth + 1);
    scene.tweens.add({
      targets: spark,
      x: x + Math.cos(angle) * distance,
      y: y + Math.sin(angle) * distance,
      scale: 0.1,
      alpha: 0,
      duration: reducedMotion() ? 1 : 620 + (index % 5) * 70,
      delay: reducedMotion() ? 0 : index * 18,
      ease: 'Cubic.Out',
      onComplete: () => spark.destroy(),
    });
  }

  return heroStar;
};
