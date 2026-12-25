/** @type {import('tailwindcss').Config} */
export default {
  darkMode: 'class',
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      fontFamily: {
        sans: [
          '"Segoe UI Variable"',
          '"Segoe UI"',
          'Roboto',
          'Inter',
          'system-ui',
          'sans-serif',
        ],
      },
      colors: {
        oneui: {
          blue: '#0381FE',
          blueDark: '#3E91FF',
          red: '#E53935',
          lightBg: '#F2F2F5',
          lightCard: '#FFFFFF',
          lightHover: '#ECECF0',
          darkBg: '#010102',
          darkCard: '#17171A',
          darkSurface: '#232327',
          darkBorder: '#2E2E33',
        },
      },
      boxShadow: {
        oneui: '0 4px 20px rgba(0, 0, 0, 0.05)',
        'oneui-lg': '0 12px 36px rgba(0, 0, 0, 0.14)',
        'oneui-dark': '0 4px 24px rgba(0, 0, 0, 0.45)',
      },
    },
  },
  plugins: [],
};
