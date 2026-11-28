/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      fontFamily: {
        sans: ['"Noto Sans Telugu"', '"Noto Sans Devanagari"', 'Inter', 'system-ui', 'sans-serif'],
      },
      boxShadow: {
        brutal: '4px 4px 0px 0px #111827',
        'brutal-sm': '2px 2px 0px 0px #111827',
        'brutal-lg': '6px 6px 0px 0px #111827',
      },
    },
  },
  plugins: [],
};
