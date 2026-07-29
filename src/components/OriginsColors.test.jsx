import { describe, expect, it, vi } from 'vitest';

import {
  OriginsColors,
  originBackgroundSx,
  originColor,
  originTextSx,
} from './OriginsColors';

describe('OriginsColors', () => {
  const theme = {
    palette: {
      getContrastText: vi.fn(() => '#fff'),
    },
  };

  it('returns background and contrast styles for known origins', () => {
    expect(originColor('owner')).toBe(OriginsColors.owner);
    expect(originBackgroundSx('owner')).toEqual({ background: OriginsColors.owner });
    expect(originTextSx(theme, 'owner')).toEqual({
      color: '#fff !important',
      '&.Mui-checked': { color: '#fff' },
    });
    expect(theme.palette.getContrastText).toHaveBeenCalledWith(OriginsColors.owner);
  });

  it.each([undefined, null, 'unknown'])(
    'returns safe empty styles for unsupported origin %s',
    origin => {
      theme.palette.getContrastText.mockClear();

      expect(originColor(origin)).toBeUndefined();
      expect(originBackgroundSx(origin)).toEqual({});
      expect(originTextSx(theme, origin)).toEqual({});
      expect(theme.palette.getContrastText).not.toHaveBeenCalled();
    }
  );
});
