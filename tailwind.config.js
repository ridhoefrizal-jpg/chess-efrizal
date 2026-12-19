/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        forest: '#14251E',
        olive: '#26392E',
        ivory: '#F3EFE5',
        gold: '#C5A46D',
        charcoal: '#242820',
        stone: '#96958A',
        board: { light: '#E9E1CC', dark: '#6F8467' },
        move: {
          best: '#C5A46D',
          excellent: '#7FA37A',
          good: '#A9B79A',
          book: '#96958A',
          inaccuracy: '#D2B25A',
          mistake: '#D08A4E',
          blunder: '#B4534A',
        },
      },
      fontFamily: {
        serif: ['"Cormorant Garamond"', 'Georgia', 'serif'],
        sans: ['Inter', 'system-ui', '-apple-system', 'sans-serif'],
      },
      keyframes: {
        fadeIn: { from: { opacity: '0' }, to: { opacity: '1' } },
        rise: {
          from: { opacity: '0', transform: 'translateY(12px)' },
          to: { opacity: '1', transform: 'translateY(0)' },
        },
      },
      animation: {
        'fade-in': 'fadeIn 200ms ease-out both',
        rise: 'rise 280ms cubic-bezier(0.22, 1, 0.36, 1) both',
      },
    },
  },
  plugins: [],
};
