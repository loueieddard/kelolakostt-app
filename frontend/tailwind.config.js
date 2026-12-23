/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        /* Ramp Design System Tokens */
        'highlighter-yellow': '#e4f222',
        ink: '#0c0a08',
        obsidian: '#1a1919',
        paper: '#ffffff',
        bone: '#f4f2f0',
        ash: '#6d6c6b',
        hairline: '#e5e7eb',
        smoke: '#d3d3d3',

        /* Legacy token aliases mapped cleanly to Ramp monochrome tokens */
        alabaster: '#f4f2f0',
        'ink-secondary': '#6d6c6b',
        'ink-muted': '#6d6c6b',
        'hairline-strong': '#d3d3d3',
        emerald: {
          forest: '#0c0a08',
          hover: '#1a1919',
          soft: '#f4f2f0',
          border: '#e5e7eb',
        },
        terracotta: {
          DEFAULT: '#0c0a08',
          soft: '#f4f2f0',
          border: '#0c0a08',
        },
      },
      fontFamily: {
        display: ['"Inter"', 'ui-sans-serif', 'system-ui', '-apple-system', 'sans-serif'],
        sans: ['"Inter"', 'ui-sans-serif', 'system-ui', '-apple-system', 'sans-serif'],
        mono: ['"Inter"', 'ui-sans-serif', 'system-ui', '-apple-system', 'sans-serif'],
      },
      fontWeight: {
        thin: '400',
        extralight: '400',
        light: '400',
        normal: '400',
        medium: '400',
        semibold: '400',
        bold: '400',
        extrabold: '400',
        black: '400',
      },
      boxShadow: {
        sm: 'none',
        DEFAULT: 'none',
        md: 'none',
        lg: 'none',
        xl: 'none',
        '2xl': 'none',
        subtle: 'rgba(255, 255, 255, 0.6) 0px 0px 2px 0px inset',
      },
    },
  },
  plugins: [],
};
