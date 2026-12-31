/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        alabaster: '#FAF8F5',
        espresso: '#1C1917',
        stoneborder: '#E7E2D9',
        mutedstone: '#57534E',
        brass: {
          DEFAULT: '#A8834A',
          link: '#9A7237',
          text: '#825F2A',
          soft: '#F4EDE1',
        },
        confirmed: {
          ink: '#166534',
          bg: '#DCFCE7',
        },
        cancelled: {
          ink: '#9F1239',
          bg: '#FFE4E6',
        },
      },
      fontFamily: {
        serif: ['"Playfair Display"', 'Georgia', 'Cambria', '"Times New Roman"', 'serif'],
        sans: ['Inter', '-apple-system', 'BlinkMacSystemFont', '"Segoe UI"', 'sans-serif'],
      },
      boxShadow: {
        editorial: '0 24px 60px -24px rgba(28, 25, 23, 0.14)',
        card: '0 8px 30px -18px rgba(28, 25, 23, 0.12)',
        floating: '0 18px 50px -18px rgba(28, 25, 23, 0.28)',
      },
      keyframes: {
        'fade-in': {
          from: { opacity: '0', transform: 'translateY(8px)' },
          to: { opacity: '1', transform: 'translateY(0)' },
        },
        'fade-only': {
          from: { opacity: '0' },
          to: { opacity: '1' },
        },
        'slide-in-right': {
          from: { transform: 'translateX(100%)' },
          to: { transform: 'translateX(0)' },
        },
      },
      animation: {
        'fade-in': 'fade-in 0.45s cubic-bezier(0.22, 1, 0.36, 1) both',
        'fade-only': 'fade-only 0.25s ease-out both',
        'slide-in-right': 'slide-in-right 0.32s cubic-bezier(0.22, 1, 0.36, 1) both',
      },
    },
  },
  plugins: [],
};
