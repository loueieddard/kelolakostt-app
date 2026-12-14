/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        alabaster: '#F8F7F4',
        ink: '#141514',
        'ink-secondary': '#4A4C47',
        'ink-muted': '#70726C',
        hairline: '#E2E0D8',
        'hairline-strong': '#C9C6BC',
        emerald: {
          forest: '#0F5132',
          hover: '#0B3E26',
          soft: '#ECF4F0',
          border: '#B8D8C7',
        },
        terracotta: {
          DEFAULT: '#C2410C',
          soft: '#FDF1EB',
          border: '#F2C4AD',
        },
      },
      fontFamily: {
        display: ['"Plus Jakarta Sans"', 'system-ui', 'sans-serif'],
        sans: ['Inter', 'system-ui', 'sans-serif'],
        mono: ['"JetBrains Mono"', 'ui-monospace', 'monospace'],
      },
    },
  },
  plugins: [],
};
