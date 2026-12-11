/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  darkMode: 'class',
  theme: {
    extend: {
      colors: {
        navy: { 50: '#eef1fb', 100: '#d9def3', 200: '#b3bde6', 300: '#8896d0', 400: '#5a6bb5', 500: '#34448f', 600: '#243175', 700: '#1a2459', 800: '#111a45', 900: '#0b1233', 950: '#070b22' },
        royal: { 50: '#f3f0ff', 100: '#ebe5ff', 200: '#d9cffe', 300: '#bba8fd', 400: '#9a7dfa', 500: '#7c55f5', 600: '#6a38ea', 700: '#5a2bcf', 800: '#4a25a7', 900: '#3d2185' },
        lavender: { 50: '#faf8ff', 100: '#f1ecff', 200: '#e4dbff', 300: '#d2c4ff' },
        turq: { 300: '#5eead4', 400: '#2dd4bf', 500: '#14b8a6', 600: '#0d9488' },
      },
      fontFamily: { sans: ['Inter', 'system-ui', 'sans-serif'], display: ['"Plus Jakarta Sans"', 'Inter', 'system-ui', 'sans-serif'] },
      boxShadow: { soft: '0 1px 2px rgba(16,24,64,.04), 0 8px 24px -8px rgba(16,24,64,.10)', glow: '0 10px 40px -10px rgba(106,56,234,.55)' },
      keyframes: { float: { '0%,100%': { transform: 'translateY(0)' }, '50%': { transform: 'translateY(-10px)' } }, shimmer: { '100%': { transform: 'translateX(100%)' } } },
      animation: { float: 'float 6s ease-in-out infinite' },
    },
  },
  plugins: [],
};
