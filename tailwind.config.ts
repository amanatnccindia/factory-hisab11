/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        canvas: '#FAF7F7',
        surface: '#FFFFFF',
        linen: '#F5EFEF',
        border: {
          warm: '#EDE5E6',
          strong: '#DDD1D4',
        },
        navy: {
          DEFAULT: '#9E2A3B',
          hover: '#822130',
          soft: '#F9ECEE',
        },
        brass: {
          DEFAULT: '#D97706',
          soft: '#FEF5E7',
          dark: '#B45309',
        },
        sage: {
          text: '#15803D',
          bg: '#ECFDF3',
          border: '#BBF7D0',
        },
        ochre: {
          text: '#B45309',
          bg: '#FEF5E7',
          border: '#FDE68A',
        },
        terracotta: {
          text: '#B91C1C',
          bg: '#FEF2F2',
          border: '#FECACA',
        },
        slate: {
          ink: '#1F1A1C',
          muted: '#5D5255',
          subtle: '#84767A',
          pill: '#43383B',
        },
      },
      fontFamily: {
        serif: ['Arial', 'Helvetica Neue', 'Helvetica', 'sans-serif'],
        sans: ['Arial', 'Helvetica Neue', 'Helvetica', 'sans-serif'],
      },
      borderRadius: {
        card: '16px',
      },
      boxShadow: {
        card: '0 1px 3px rgba(31, 26, 28, 0.04), 0 1px 2px rgba(31, 26, 28, 0.02)',
        'card-hover': '0 6px 20px rgba(158, 42, 59, 0.08)',
        sheet: '0 -12px 40px rgba(31, 26, 28, 0.14)',
      },
    },
  },
  plugins: [],
};
