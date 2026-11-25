import { describe, expect, it } from 'vitest';
import { mapSatellite, mapView } from '../../../src/services/settings/mapView.js';

describe('mapView', () => {
  it('uses the center and zoom from the environment', () => {
    const view = mapView();
    expect(view.center).toEqual({ lat: 20.1767, lng: -98.0525 });
    expect(view.zoom).toBe(14);
  });

  it('builds a box of the given radius around the center', () => {
    const { maxBounds } = mapView({ lat: 20.1767, lng: -98.0525, zoom: 14, radiusKm: 15 });
    const [[west, south], [east, north]] = maxBounds;
    expect(west).toBeLessThan(-98.0525);
    expect(east).toBeGreaterThan(-98.0525);
    // 15 km ≈ 0.1347° of latitude; longitude degrees are shorter at 20° N, so the box is wider.
    expect(north - 20.1767).toBeCloseTo(0.1347, 3);
    expect(20.1767 - south).toBeCloseTo(0.1347, 3);
    expect(east - -98.0525).toBeCloseTo(0.1434, 3);
  });

  it('defaults the satellite layer to Esri World Imagery with its attribution', () => {
    const satellite = mapSatellite();
    expect(satellite.tilesUrl).toContain('World_Imagery');
    expect(satellite.tilesUrl).toContain('{z}');
    expect(satellite.attribution).toContain('Esri');
  });
});
