import { render, screen } from '@testing-library/react-native';
import { StyleSheet } from 'react-native';
import { AppSplash } from '../components/brand/AppSplash';
import { AuthShell } from '../components/brand/AuthShell';
import { Fade } from '../components/brand/Brand';

jest.mock('@tanstack/react-query', () => ({ useQuery: () => ({ data: undefined }) }));
// A plain View with the same props, so the test reads exactly what the app passes.
jest.mock('expo-linear-gradient', () => {
  const { View } = require('react-native');
  return { LinearGradient: (props) => <View {...props} /> };
});

const hidden = { includeHiddenElements: true };

/** A layer over the photo must cover it all: absolute, 0 on every side, no fixed size. */
function expectAbsoluteFill(testID) {
  const style = StyleSheet.flatten(screen.getByTestId(testID, hidden).props.style);
  expect(style).toMatchObject({ position: 'absolute', left: 0, right: 0, top: 0, bottom: 0 });
  expect(style.width).toBeUndefined();
  expect(style.height).toBeUndefined();
}

describe('layers over the city photo', () => {
  it('Fade is a full-size gradient that only changes how far the color reaches', async () => {
    await render(<Fade testID="fade" color="#000000" opacity={0.3} extent={0.4} />);
    expectAbsoluteFill('fade');
    const gradient = screen.getByTestId('fade', hidden).props;
    expect(gradient.colors).toEqual(['rgba(0,0,0,0.3)', 'rgba(0,0,0,0.255)', 'rgba(0,0,0,0)']);
    expect(gradient.locations).toEqual([0, 0.4 * 0.55, 0.4]);
  });

  it('the bottom gradient goes from transparent to the color at the bottom', async () => {
    await render(<Fade testID="fade" color="#0B2E1A" opacity={0.85} extent={1} from="bottom" />);
    const gradient = screen.getByTestId('fade', hidden).props;
    expect(gradient.colors.at(-1)).toBe('rgba(11,46,26,0.85)');
    expect(gradient.colors[0]).toBe('rgba(11,46,26,0)');
    expect(gradient.locations[0]).toBe(0);
    expect(gradient.locations[1]).toBeCloseTo(0.45);
    expect(gradient.locations[2]).toBe(1);
  });

  it('login and sign-up: top and bottom gradients and the card tint fill their box', async () => {
    await render(
      <AuthShell title="Iniciar sesión">
        <></>
      </AuthShell>,
    );
    ['fade-top', 'fade-bottom', 'glass-tint'].forEach(expectAbsoluteFill);
  });

  it('splash: the top gradient fills the photo', async () => {
    await render(<AppSplash />);
    expectAbsoluteFill('fade-top');
  });
});
