import { createContext, useContext } from 'react';
import type { PreviewTheme } from '@bridle/domain';

export const spacing = { xs: 4, sm: 8, md: 12, lg: 16, xl: 20, xxl: 24 } as const;
export const radius = { input: 13, surface: 20, sheet: 24, round: 999 } as const;
export const font = { regular: 'Inter_400Regular', medium: 'Inter_500Medium', bold: 'Inter_700Bold' } as const;

export const palettes = {
  dark: {
    canvas: '#000000', panel: '#171916', menu: '#191A17', quiet: '#21251D', line: '#343833',
    ink: '#F6F7F0', muted: '#A6AAA3', soft: '#29341B', result: '#E3FAAF', onAccent: '#151A08',
    accent: '#D4FF1E', accentEnd: '#95B31D', tintInk: '#D9FA72', control: '#080A06',
    avatar: '#CFF63A', error: '#FFA8AC', scrim: '#00000099', volume: '#111111',
    volumeGlow: '#596F12', growth: '#171C0B',
    bankSelection:'#1E2815',bankSelectionLine:'#485D24',bankOutline:'#FFFFFF26',bankInput:'#0D0D0D',
    buyCell:'#24281E',fundingCell:'#12160E',
  },
  light: {
    canvas: '#F4F4F2', panel: '#FFFFFF', menu: '#FFFFFF', quiet: '#F4F6F0', line: '#D8DDD4',
    ink: '#171A13', muted: '#545C4F', soft: '#EAF3D9', result: '#355411', onAccent: '#151A08',
    accent: '#D4FF1E', accentEnd: '#B8D847', tintInk: '#395A16', control: '#EBEFE7',
    avatar: '#CCEF42', error: '#AE242F', scrim: '#00000066', volume: '#FFFFFF',
    volumeGlow: '#EEFFA7', growth: '#F9FCEB',
    bankSelection:'#F1F6E4',bankSelectionLine:'#CBD8AC',bankOutline:'#E5E7EB',bankInput:'#FFFFFF',
    buyCell:'#EFF2E7',fundingCell:'#FFFFFF',
  },
} satisfies Record<PreviewTheme, Record<string, string>>;

export const ThemeContext = createContext<PreviewTheme>('dark');
export const useTheme = () => palettes[useContext(ThemeContext)];
