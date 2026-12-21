/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        canvas: '#F2F6FB',
        surface: 'rgba(255, 255, 255, 0.78)',
        linen: 'rgba(241, 245, 249, 0.85)',
        border: {
          warm: 'rgba(15, 23, 42, 0.08)',
          strong: 'rgba(15, 23, 42, 0.14)',
        },
        navy: {
          DEFAULT: '#0A84FF',
          hover: '#006BE0',
          soft: 'rgba(10, 132, 255, 0.11)',
        },
        brass: {
          DEFAULT: '#0EA5E9',
          soft: 'rgba(14, 165, 233, 0.11)',
          dark: '#0369A1',
        },
        sage: {
          text: '#15803D',
          bg: 'rgba(52, 199, 89, 0.13)',
          border: 'rgba(52, 199, 89, 0.28)',
        },
        ochre: {
          text: '#B45309',
          bg: 'rgba(245, 158, 11, 0.14)',
          border: 'rgba(245, 158, 11, 0.3)',
        },
        terracotta: {
          text: '#BE123C',
          bg: 'rgba(225, 29, 72, 0.10)',
          border: 'rgba(225, 29, 72, 0.25)',
        },
        slate: {
          ink: '#0F172A',
          muted: '#475569',
          subtle: '#64748B',
          pill: '#334155',
        },
      },
      fontFamily: {
        serif: ['Arial', 'Helvetica Neue', 'Helvetica', 'sans-serif'],
        sans: ['Arial', 'Helvetica Neue', 'Helvetica', 'sans-serif'],
      },
      borderRadius: {
        card: '18px',
      },
      boxShadow: {
        card: '0 8px 30px rgba(15, 23, 42, 0.05), inset 0 1px 0 rgba(255, 255, 255, 0.9)',
        'card-hover': '0 12px 36px rgba(10, 132, 255, 0.10), inset 0 1px 0 rgba(255, 255, 255, 0.95)',
        sheet: '0 -12px 40px rgba(15, 23, 42, 0.14)',
      },
    },
  },
  plugins: [],
};
