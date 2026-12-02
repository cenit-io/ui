import { alpha, createTheme, type Shadows } from '@mui/material/styles';

const ink = '#191e1b';
const muted = '#59635e';
const accent = '#137253';
const line = '#e0e5e2';
const canvas = '#f5f7f6';
const paper = '#ffffff';
const smallShadow = '0 1px 2px rgba(23, 40, 31, 0.06)';
const floatShadow = '0 12px 32px rgba(23, 40, 31, 0.12), 0 2px 6px rgba(23, 40, 31, 0.06)';
const base = createTheme();

const shadows: Shadows = [...base.shadows];
shadows[1] = smallShadow;
for (let elevation = 2; elevation < shadows.length; elevation += 1) {
    shadows[elevation] = floatShadow;
}

const theme = createTheme({
    palette: {
        primary: { light: '#47544d', main: ink, dark: '#101512', contrastText: paper },
        secondary: { light: '#c3ead8', main: accent, dark: '#0b513a', contrastText: paper },
        background: { default: canvas, paper },
        text: { primary: ink, secondary: muted, disabled: '#727e77' },
        divider: line,
        action: {
            active: muted,
            hover: '#f0f3f1',
            selected: '#eaf4ef',
            focus: '#e3f1e9',
            disabledBackground: '#eef0ef',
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
        MuiIconButton: {
            styleOverrides: {
                root: { borderRadius: 8 },
            },
        },
        MuiOutlinedInput: {
            styleOverrides: {
                root: {
                    backgroundColor: paper,
                    '&:hover .MuiOutlinedInput-notchedOutline': { borderColor: '#aab8b0' },
                    '&.Mui-focused .MuiOutlinedInput-notchedOutline': { borderColor: accent },
                },
                notchedOutline: { borderColor: '#d5ddd8' },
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
                root: { '&.MuiTableRow-hover:hover': { backgroundColor: '#f3f7f5' } },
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
