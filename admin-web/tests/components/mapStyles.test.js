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

describe('map readability and scrolling', () => {
  const styleWith = (background) => ({
    layers: [
      { id: 'background', type: 'background', paint: { 'background-color': background } },
      { id: 'road_minor_casing', type: 'line', paint: { 'line-color': '#cfcdca' } },
      { id: 'road_trunk_primary_casing', type: 'line', paint: { 'line-color': '#e9ac77' } },
      { id: 'road_minor', type: 'line', paint: { 'line-color': '#fff' } },
      {
        id: 'highway-name-minor',
        type: 'symbol',
        layout: { 'text-field': 'x' },
        paint: { 'text-color': '#666' },
      },
    ],
  });

  it('darkens street casings and labels on the light map only', async () => {
    const { applyLightContrast } = await import('../../src/components/map/mapStyles');
    const light = { getStyle: () => styleWith('#f8f4f0'), setPaintProperty: vi.fn() };
    expect(applyLightContrast(light)).toBe(3);
    expect(light.setPaintProperty).toHaveBeenCalledWith(
      'road_minor_casing',
      'line-color',
      '#8e938f',
    );
    expect(light.setPaintProperty).toHaveBeenCalledWith(
      'highway-name-minor',
      'text-color',
      '#2f3531',
    );
    expect(light.setPaintProperty).not.toHaveBeenCalledWith(
      'road_minor',
      'line-color',
      expect.anything(),
    );

    const dark = { getStyle: () => styleWith('#0e0e0e'), setPaintProperty: vi.fn() };
    expect(applyLightContrast(dark)).toBe(0);
    expect(dark.setPaintProperty).not.toHaveBeenCalled();
  });

  it('asks for Ctrl + wheel in Spanish', async () => {
    const { COOPERATIVE_LOCALE } = await import('../../src/components/map/mapStyles');
    expect(COOPERATIVE_LOCALE['CooperativeGesturesHandler.WindowsHelpText']).toBe(
      'Usa Ctrl + rueda para acercar el mapa',
    );
  });
});
