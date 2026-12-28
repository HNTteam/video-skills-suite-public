import type { ThemeName, Tone } from './lib/types.ts';

export type Theme = {
  bg: string; panel: string; grid: string; text: string; dim: string; axis: string; box: string;
  up: string; down: string; accent: string; info: string; neutral: string; warn: string; purple: string;
  volUp: string; volDown: string;
};

export const THEMES: Record<ThemeName, Theme> = {
  dark: {
    bg: '#0f1217', panel: '#161a21', grid: '#232a35', text: '#eef1f5', dim: '#8a93a3', axis: '#6d7686', box: '#0b0e13',
    up: '#22c58b', down: '#ef3b55', accent: '#f2c230', info: '#4b8df8', neutral: '#c9ced6', warn: '#f29a30', purple: '#9b6cff',
    volUp: '#22c58b55', volDown: '#ef3b5555',
  },
  light: {
    bg: '#f3f4f6', panel: '#ffffff', grid: '#e4e7ec', text: '#141820', dim: '#5f6878', axis: '#7a8394', box: '#ffffff',
    up: '#0f9d6b', down: '#d93348', accent: '#c98a00', info: '#2563eb', neutral: '#374151', warn: '#d9730d', purple: '#7c4dff',
    volUp: '#0f9d6b44', volDown: '#d9334844',
  },
};

export const toneColor = (th: Theme, t: Tone | undefined, fallback: Tone = 'accent') => th[t ?? fallback];

export const FONT = '"TC Be Vietnam Pro","Be Vietnam Pro","Segoe UI","Noto Sans","Helvetica Neue",Arial,sans-serif';
export const MONO = '"JetBrains Mono","Cascadia Mono","Consolas","Noto Sans Mono",monospace';
