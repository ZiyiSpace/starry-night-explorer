import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { ASSET_MANIFEST } from '../../src/assets/AssetManifest';

interface PngDimensions {
  width: number;
  height: number;
}

const readPngDimensions = (path: string): PngDimensions => {
  const header = readFileSync(path).subarray(0, 24);
  expect(header.subarray(1, 4).toString('ascii'), path).toBe('PNG');
  return {
    width: header.readUInt32BE(16),
    height: header.readUInt32BE(20),
  };
};

describe('production asset files', () => {
  it('contains every manifest asset at its final public path and expected pixel area', () => {
    for (const asset of ASSET_MANIFEST) {
      const layers = asset.layers.length > 0 ? asset.layers : [null];

      for (const layer of layers) {
        const relativePath = layer
          ? asset.expectedPath.replace('{layer}', layer)
          : asset.expectedPath;
        const absolutePath = join(process.cwd(), 'public', relativePath);

        expect(existsSync(absolutePath), `${asset.id}: ${relativePath}`).toBe(true);
        const dimensions = readPngDimensions(absolutePath);
        const expectedArea = asset.recommendedSize.unit === 'sheet'
          ? asset.recommendedSize.width * asset.recommendedSize.height
          : asset.recommendedSize.width
            * asset.recommendedSize.height
            * (asset.recommendedSize.unit === 'per-frame' ? asset.frameCount : 1);

        expect(
          dimensions.width * dimensions.height,
          `${asset.id}: ${relativePath} (${dimensions.width}×${dimensions.height})`,
        ).toBe(expectedArea);
      }
    }
  });
});
