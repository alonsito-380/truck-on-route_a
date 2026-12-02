import { describe, expect, it, vi } from 'vitest';
import {
  FALLBACK_STYLE_URL,
  FALLBACK_VIEW,
  addMissingImage,
  addSatelliteLayer,
  positioned,
} from '../../src/components/map/mapStyles';

describe('map helpers', () => {
  it('falls back to OpenFreeMap liberty over Huauchinango at zoom 14', () => {
    expect(FALLBACK_STYLE_URL).toMatch(/openfreemap\.org\/styles\/liberty$/);
    expect(FALLBACK_VIEW).toEqual({ center: { lat: 20.1767, lng: -98.0525 }, zoom: 14 });
  });

  it('adds a blank image for a missing sprite only once', () => {
    const images = new Set();
    const map = {
      hasImage: (id) => images.has(id),
      addImage: vi.fn((id) => images.add(id)),
    };
    addMissingImage(map, 'wood-pattern');
    addMissingImage(map, 'wood-pattern');
    expect(map.addImage).toHaveBeenCalledTimes(1);
    expect(map.addImage.mock.calls[0][1]).toMatchObject({ width: 1, height: 1 });
  });

  it('keeps the satellite layer hidden in "Mapa" mode', () => {
    const map = {
      getLayer: () => undefined,
      addSource: vi.fn(),
      addLayer: vi.fn(),
      getStyle: () => ({
        layers: [
          { id: 'water', type: 'fill' },
          { id: 'label', type: 'symbol' },
        ],
      }),
    };
    addSatelliteLayer(map, { tilesUrl: 'https://x/{z}/{y}/{x}', attribution: 'a' }, false);
    const [layer, before] = map.addLayer.mock.calls[0];
    expect(layer.layout.visibility).toBe('none');
    expect(before).toBe('label');
  });

  it('positions the wrapper unless the caller already does', () => {
    expect(positioned('h-full w-full')).toBe('relative');
    expect(positioned('absolute inset-0')).toBe('');
  });
});
