/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      fontFamily: {
        sans: ['Outfit', 'system-ui', 'sans-serif'],
      },
      colors: {
        warm: {
          50: '#FAF8F5',
          100: '#F3EDE4',
          200: '#E8DDD0',
          800: '#3D3428',
          900: '#2A2318',
        },
        earth: {
          600: '#6B5A47',
          700: '#524636',
          800: '#3D3428',
        },
        brand: {
          50: '#FFF7ED',
          100: '#FFEDD5',
          500: '#F97316',
          600: '#EA580C',
          700: '#C2410C',
        },
      },
      boxShadow: {
        card: '0 1px 3px rgba(61, 52, 40, 0.06), 0 4px 12px rgba(61, 52, 40, 0.04)',
        'card-hover': '0 4px 16px rgba(234, 88, 12, 0.12)',
      },
    },
  },
  plugins: [],
};
