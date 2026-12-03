import { alpha, createTheme, type Shadows } from '@mui/material/styles';

const ink = '#171717';
const muted = '#525252';
const accent = '#1d4ed8';
const line = '#e5e5e5';
const canvas = '#f7f7f7';
const paper = '#ffffff';
const smallShadow = '0 1px 2px rgba(0, 0, 0, 0.06)';
const floatShadow = '0 12px 32px rgba(0, 0, 0, 0.12), 0 2px 6px rgba(0, 0, 0, 0.06)';
const base = createTheme();

const shadows: Shadows = [...base.shadows];
shadows[1] = smallShadow;
for (let elevation = 2; elevation < shadows.length; elevation += 1) {
    shadows[elevation] = floatShadow;
}

const theme = createTheme({
    palette: {
        primary: { light: '#404040', main: '#000000', dark: ink, contrastText: paper },
        secondary: { light: '#e8f0ff', main: accent, dark: '#1e40af', contrastText: paper },
        background: { default: canvas, paper },
        text: { primary: ink, secondary: muted, disabled: '#737373' },
        divider: line,
        action: {
            active: muted,
            hover: '#f0f0f0',
            selected: '#ededed',
            focus: '#e0e0e0',
            disabledBackground: '#eeeeee',
        },
        success: { main: '#16734f', light: '#dbf4e7', dark: '#0d5338' },
        warning: { main: '#a55312', light: '#fff0d8', dark: '#743606' },
        error: { main: '#b33532', light: '#fde7e5', dark: '#8d2624' },
        info: { main: '#24628b', light: '#e7f1fa', dark: '#184969' },
    },
    shape: { borderRadius: 8 },
    shadows,
    typography: {
        fontFamily: 'Inter, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif',
        h4: { fontWeight: 720, letterSpacing: '-0.045em' },
        h5: { fontWeight: 700, letterSpacing: '-0.035em' },
        h6: { fontSize: '1.125rem', fontWeight: 650, letterSpacing: '-0.025em' },
        subtitle2: { fontWeight: 650 },
        button: { fontWeight: 650, textTransform: 'none' },
    },
    components: {
        MuiCssBaseline: {
            styleOverrides: {
                ':focus-visible': { outline: `2px solid ${accent}`, outlineOffset: 2 },
            },
        },
        MuiAppBar: {
            defaultProps: { elevation: 0 },
            styleOverrides: {
                root: { background: paper, color: ink },
            },
        },
        MuiPaper: {
            styleOverrides: {
                root: { backgroundImage: 'none' },
            },
        },
        MuiCard: {
            styleOverrides: {
                root: { border: `1px solid ${line}`, borderRadius: 12 },
            },
        },
        MuiButton: {
            defaultProps: { disableElevation: true },
            styleOverrides: {
                root: { borderRadius: 8, lineHeight: 1.45 },
                outlinedPrimary: { backgroundColor: paper, borderColor: line },
            },
        },
        MuiLink: {
            defaultProps: { color: 'secondary' },
        },
        MuiIconButton: {
            styleOverrides: {
                root: { borderRadius: 8 },
            },
        },
        MuiOutlinedInput: {
            styleOverrides: {
                root: {
                    backgroundColor: paper,
                    '&:hover .MuiOutlinedInput-notchedOutline': { borderColor: '#a3a3a3' },
                    '&.Mui-focused .MuiOutlinedInput-notchedOutline': { borderColor: accent },
                },
                notchedOutline: { borderColor: '#d4d4d4' },
            },
        },
        MuiInputLabel: {
            styleOverrides: {
                root: { '&.Mui-focused': { color: accent } },
            },
        },
        MuiTabs: {
            styleOverrides: {
                root: { minHeight: 40 },
                indicator: { height: 2, borderRadius: '2px 2px 0 0', background: accent },
            },
        },
        MuiTab: {
            styleOverrides: {
                root: { minHeight: 40, color: muted, '&.Mui-selected': { color: accent } },
            },
        },
        MuiListItemButton: {
            styleOverrides: {
                root: { borderRadius: 8 },
            },
        },
        MuiTableCell: {
            styleOverrides: {
                root: { borderColor: line },
                head: { background: canvas, color: muted, fontWeight: 650 },
            },
        },
        MuiTableRow: {
            styleOverrides: {
                root: { '&.MuiTableRow-hover:hover': { backgroundColor: '#f5f5f5' } },
            },
        },
        MuiDialog: {
            styleOverrides: {
                paper: { border: `1px solid ${line}`, borderRadius: 16 },
            },
        },
        MuiPopover: {
            styleOverrides: {
                paper: { border: `1px solid ${line}`, borderRadius: 10 },
            },
        },
        MuiAlert: {
            styleOverrides: {
                root: { border: '1px solid', borderColor: 'currentColor' },
            },
        },
        MuiChip: {
            styleOverrides: {
                root: { fontWeight: 600 },
                outlined: { borderColor: alpha(ink, 0.18) },
            },
        },
    },
});

export default theme;
