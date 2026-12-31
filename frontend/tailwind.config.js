/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        porcelain: '#F7F6F2',
        chalk: '#FDFCF9',
        limestone: '#E3DFD5',
        sand: '#E9E2D5',
        ocean: {
          DEFAULT: '#0E2433',
          deep: '#091A25',
        },
        aegean: '#1D4257',
        bark: '#2B2623',
        slateink: '#58514A',
        terracotta: {
          DEFAULT: '#A3573B',
          text: '#86432B',
          soft: '#F4EBE6',
        },
        bronze: '#9C8566',
        confirmed: {
          ink: '#174E3A',
          bg: '#E4EFEA',
        },
        cancelled: {
          ink: '#7F2331',
          bg: '#F5E6E8',
        },
        // Semantic aliases mapping legacy utility names to the new coastal palette
        alabaster: '#F7F6F2',
        espresso: '#0E2433',
        stoneborder: '#E3DFD5',
        mutedstone: '#58514A',
        brass: {
          DEFAULT: '#9C8566',
          link: '#A3573B',
          text: '#86432B',
          soft: '#F4EBE6',
        },
      },
      fontFamily: {
        serif: ['"Cormorant Garamond"', 'Georgia', 'Cambria', '"Times New Roman"', 'serif'],
        sans: ['"Plus Jakarta Sans"', '-apple-system', 'BlinkMacSystemFont', '"Segoe UI"', 'sans-serif'],
      },
      boxShadow: {
        editorial: '0 28px 70px -28px rgba(14, 36, 51, 0.16)',
        card: '0 10px 34px -20px rgba(14, 36, 51, 0.12)',
        floating: '0 20px 55px -20px rgba(14, 36, 51, 0.24)',
        capsule: '0 14px 40px -18px rgba(14, 36, 51, 0.22)',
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
