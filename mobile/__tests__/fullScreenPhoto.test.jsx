import { render, screen } from '@testing-library/react-native';
import { StyleSheet } from 'react-native';
import { FullScreenPhoto } from '../components/brand/Brand';

describe('FullScreenPhoto', () => {
  it('is anchored to both sides with no measured width, margin or padding', async () => {
    await render(<FullScreenPhoto />);
    const hidden = { includeHiddenElements: true };
    const image = screen.getByTestId('city-photo-image', hidden);
    const photo = StyleSheet.flatten(image.props.style);
    expect(photo).toMatchObject({ position: 'absolute', left: 0, right: 0, width: '100%' });
    expect(image.props.resizeMode).toBe('cover');

    const container = StyleSheet.flatten(screen.getByTestId('city-photo', hidden).props.style);
    expect(container).toMatchObject({ position: 'absolute', top: 0, left: 0, right: 0 });
    expect(container.width).toBeUndefined();
    expect(container.margin ?? 0).toBe(0);
    expect(container.padding ?? 0).toBe(0);
  });
});
