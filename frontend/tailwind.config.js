/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        ivory: '#F8F7F3',
        obsidian: '#151B19',
        charcoal: '#171A1C',
        muted: '#777D82',
        forest: {
          DEFAULT: '#123C32',
          light: '#1B5245',
          dark: '#0C2922',
          subtle: '#EAF0EE',
        },
        gold: {
          DEFAULT: '#C6A66A',
          light: '#D7BE8E',
          dark: '#A6874E',
          subtle: '#F6F0E4',
        },
        line: '#E7E4DC',
        success: {
          DEFAULT: '#2D6A4F',
          subtle: '#E9F2ED',
        },
        warning: {
          DEFAULT: '#A97126',
          subtle: '#F9F0E1',
        },
        danger: {
          DEFAULT: '#9E3A36',
          subtle: '#F8EAE9',
        },
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', '-apple-system', 'sans-serif'],
        heading: ['Manrope', 'Inter', 'system-ui', 'sans-serif'],
      },
      borderRadius: {
        card: '16px',
        control: '12px',
      },
      boxShadow: {
        soft: '0 1px 2px rgba(21, 27, 25, 0.04), 0 8px 24px -12px rgba(21, 27, 25, 0.06)',
        elevated: '0 12px 36px -14px rgba(18, 60, 50, 0.14)',
      },
    },
  },
  plugins: [],
};
