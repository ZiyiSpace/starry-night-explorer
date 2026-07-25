import { describe, expect, it } from 'vitest';
import {
  ASSET_MANIFEST,
  getAssetManifestEntry,
  getAssetsByScope,
  type AssetScope,
} from '../../src/assets/AssetManifest';

const REQUIRED_SCOPES: readonly AssetScope[] = [
  'map',
  'character',
  'ui',
  'vfx',
  'L02',
  'L03',
  'L04',
  'L05',
  'L06',
  'L07',
];

describe('asset production manifest', () => {
  it('covers global and all remaining level scopes', () => {
    for (const scope of REQUIRED_SCOPES) {
      expect(getAssetsByScope(scope).length, `${scope} should contain assets`).toBeGreaterThan(0);
    }
  });

  it('uses unique ids and valid public asset paths', () => {
    const ids = ASSET_MANIFEST.map((asset) => asset.id);

    expect(new Set(ids).size).toBe(ids.length);
    expect(ASSET_MANIFEST.every((asset) => (
      asset.expectedPath.startsWith('assets/game/')
      && asset.expectedPath.endsWith('.png')
    ))).toBe(true);
  });

  it('defines production dimensions, frames, transparency and placeholder for every asset', () => {
    for (const asset of ASSET_MANIFEST) {
      expect(asset.recommendedSize.width, asset.id).toBeGreaterThan(0);
      expect(asset.recommendedSize.height, asset.id).toBeGreaterThan(0);
      expect(asset.frameCount, asset.id).toBeGreaterThan(0);
      expect(typeof asset.transparent, asset.id).toBe('boolean');
      expect(asset.placeholder, asset.id).toBeTruthy();

      if (asset.clips.length > 0) {
        const clipFrames = asset.clips.reduce((total, clip) => total + clip.frames, 0);
        expect(clipFrames, asset.id).toBe(asset.frameCount);
      }
    }
  });

  it('requires layered backgrounds and at least one animated asset for L02-L07', () => {
    for (const scope of REQUIRED_SCOPES.slice(4)) {
      const assets = getAssetsByScope(scope);
      const background = assets.find((asset) => asset.id.endsWith('.background'));

      expect(background, `${scope} background`).toBeDefined();
      expect(background?.recommendedSize).toMatchObject({
        width: 640,
        height: 360,
        unit: 'per-layer',
      });
      expect(background?.layers).toContain('far');
      expect(background?.layers).toContain('fx-mask');
      expect(assets.some((asset) => asset.frameCount > 1), `${scope} animation`).toBe(true);
    }
  });

  it('supports stable lookup by asset id', () => {
    expect(getAssetManifestEntry('character.astronaut-actions')).toMatchObject({
      scope: 'character',
      transparent: true,
      frameCount: 38,
      placeholder: 'primitive-character',
    });
    expect(getAssetManifestEntry('missing.asset')).toBeUndefined();
  });
});
