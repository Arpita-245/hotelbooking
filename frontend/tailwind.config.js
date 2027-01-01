/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        porcelain: '#F6F9FB',
        chalk: '#FFFFFF',
        mist: '#EAF2F5',
        limestone: '#DCE5EB',
        sand: '#EAF2F5',
        ocean: {
          DEFAULT: '#0B1F33',
          deep: '#061524',
          surface: '#102A44',
        },
        teal: {
          DEFAULT: '#126A70',
          dark: '#0E555A',
          text: '#0E5B60',
          soft: '#E6F3F3',
        },
        champagne: {
          DEFAULT: '#C6A875',
          text: '#7A5E2F',
          soft: '#F7F2E7',
        },
        aegean: '#16455B',
        bark: '#0F172A',
        slateink: '#475569',
        terracotta: {
          DEFAULT: '#126A70',
          text: '#0E5B60',
          soft: '#E6F3F3',
        },
        bronze: '#8EA0B2',
        confirmed: {
          ink: '#0F6B4E',
          bg: '#E6F6EF',
        },
        cancelled: {
          ink: '#9B1C31',
          bg: '#FCECEF',
        },
      },
      fontFamily: {
        serif: ['"Cormorant Garamond"', 'Georgia', 'Cambria', '"Times New Roman"', 'serif'],
        sans: ['"Plus Jakarta Sans"', '-apple-system', 'BlinkMacSystemFont', '"Segoe UI"', 'sans-serif'],
      },
      boxShadow: {
        editorial: '0 28px 70px -24px rgba(11, 31, 51, 0.18)',
        card: '0 10px 30px -12px rgba(11, 31, 51, 0.08), 0 2px 8px -2px rgba(11, 31, 51, 0.04)',
        'card-hover': '0 22px 48px -16px rgba(11, 31, 51, 0.16), 0 6px 16px -4px rgba(18, 106, 112, 0.08)',
        floating: '0 22px 55px -16px rgba(11, 31, 51, 0.24)',
        capsule: '0 10px 30px -14px rgba(11, 31, 51, 0.16)',
      },
      borderRadius: {
        card: '20px',
        panel: '22px',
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
      },
      animation: {
        'fade-in': 'fade-in 0.45s cubic-bezier(0.22, 1, 0.36, 1) both',
        'fade-only': 'fade-only 0.25s ease-out both',
      },
    },
  },
  plugins: [],
};
