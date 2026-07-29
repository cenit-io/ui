import { purple, green, orange, blue, red } from '@mui/material/colors';

export const OriginsColors = {
  owner: purple[200],
  shared: green[200],
  cenit: orange[200],
  admin: blue[600],
  tmp: red[200],
};

export const originColor = origin => OriginsColors[origin];

export const originBackgroundSx = origin => {
  const color = originColor(origin);
  return color ? { background: color } : {};
};

export const originTextSx = (theme, origin) => {
  const color = originColor(origin);
  if (!color) return {};

  const contrastText = theme.palette.getContrastText(color);
  return {
    color: `${contrastText} !important`,
    '&.Mui-checked': {
      color: contrastText,
    },
  };
};
