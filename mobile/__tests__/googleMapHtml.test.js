const { googleMapHtml } = require('../assets/map/googleMapHtml');

const view = {
  center: { lat: 20.1767, lng: -98.0525 },
  zoom: 14,
  maxBounds: [
    [-98.2, 20],
    [-97.9, 20.3],
  ],
};

describe('googleMapHtml', () => {
  it('loads the Maps JavaScript API in Spanish for Mexico with the key', () => {
    const html = googleMapHtml({ apiKey: 'AIza-test', mapId: 'abc', view, dark: false });
    expect(html).toContain('maps.googleapis.com/maps/api/js?key=AIza-test');
    expect(html).toContain('language=es');
    expect(html).toContain('region=MX');
    expect(html).toContain('"abc"');
    expect(html).toContain('"lat":20.1767');
  });

  it('cannot be broken out of the script tag by the data', () => {
    const html = googleMapHtml({
      apiKey: 'k',
      mapId: '</script><script>alert(1)',
      view,
      dark: true,
    });
    expect(html).not.toContain('</script><script>alert(1)');
  });
});
