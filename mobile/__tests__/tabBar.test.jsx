import { fireEvent, render, screen } from '@testing-library/react-native';
import { TabBar } from '../components/ui/TabBar';

const routes = [
  { key: 'map-1', name: 'index' },
  { key: 'calendar-1', name: 'calendar' },
  { key: 'hidden-1', name: 'hidden' },
];
const descriptors = {
  'map-1': { options: { title: 'Mapa', iconName: 'map' } },
  'calendar-1': { options: { title: 'Calendario', iconName: 'calendar-month' } },
  'hidden-1': { options: { title: 'Oculta', href: null } },
};

// The props expo-router 58 gives a custom tabBar: no `navigation`, but emitter + navigateToTab.
function renderBar({ defaultPrevented = false } = {}) {
  const emitter = { emit: jest.fn(() => ({ defaultPrevented })) };
  const navigateToTab = jest.fn();
  const insets = { top: 0, right: 0, bottom: 0, left: 0 };
  const result = render(
    <TabBar
      state={{ index: 0, routes }}
      descriptors={descriptors}
      emitter={emitter}
      navigateToTab={navigateToTab}
      insets={insets}
    />,
  );
  return { emitter, navigateToTab, result };
}

describe('TabBar', () => {
  it('switches tab with the expo-router 58 props (it used to crash on navigation.emit)', async () => {
    const { emitter, navigateToTab, result } = renderBar();
    await result;
    await fireEvent.press(screen.getByRole('tab', { name: 'Calendario' }));
    expect(emitter.emit).toHaveBeenCalledWith({
      type: 'tabPress',
      target: 'calendar-1',
      canPreventDefault: true,
    });
    expect(navigateToTab).toHaveBeenCalledWith('calendar-1');
  });

  it('does not navigate when pressing the current tab or when the press is prevented', async () => {
    const { navigateToTab, result } = renderBar({ defaultPrevented: true });
    await result;
    await fireEvent.press(screen.getByRole('tab', { name: 'Mapa' }));
    await fireEvent.press(screen.getByRole('tab', { name: 'Calendario' }));
    expect(navigateToTab).not.toHaveBeenCalled();
  });

  it('hides routes with href null and marks the selected tab', async () => {
    await renderBar().result;
    expect(screen.queryByRole('tab', { name: 'Oculta' })).toBeNull();
    expect(screen.getByRole('tab', { name: 'Mapa' })).toBeSelected();
  });
});
