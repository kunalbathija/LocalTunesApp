export type Theme = 'System' | 'Light' | 'Dark';

export const light = { bg: '#FBF5EB', surface: '#FFFEFA', ink: '#2C211B', muted: '#6B5548', line: '#EADBCB', accent: '#963B18', soft: '#F6DFC9', onAccent: '#FFFFFF' };
export const dark = { bg: '#1D1613', surface: '#2B211C', ink: '#FFF1E4', muted: '#D3BCAC', line: '#4B372C', accent: '#FFAB76', soft: '#4A2C20', onAccent: '#2D160C' };
export type Palette = typeof light;
