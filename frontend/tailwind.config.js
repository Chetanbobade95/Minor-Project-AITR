/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        brand: {
          primary: '#1557A6',
          navy: '#103B70',
          bg: '#EAF4FF',
          light: '#D8EBFF',
          cyan: '#35B9D8',
          text: '#18324D',
          muted: '#71849A',
          success: '#22A77A',
          warning: '#F0A83C',
          danger: '#E65353',
        },
        teal: {
          50: '#EAF4FF',
          100: '#D8EBFF',
          200: '#B5DBFA',
          300: '#7FD6EB',
          400: '#35B9D8',
          500: '#239BC2',
          600: '#1557A6',
          700: '#12498C',
          800: '#103B70',
          900: '#0C2D56',
        },
        navy: {
          50: '#EAF4FF',
          100: '#D8EBFF',
          200: '#B5D6FA',
          300: '#8AB9F2',
          400: '#5493E3',
          500: '#2A72CA',
          600: '#1557A6',
          700: '#12498C',
          800: '#103B70',
          900: '#0B2B54',
          950: '#071D3B',
        },
        medical: {
          blue: '#1557A6',
          navy: '#103B70',
          cyan: '#35B9D8',
          bg: '#EAF4FF',
          light: '#D8EBFF',
          teal: '#35B9D8',
          lightblue: '#35B9D8',
          green: '#22A77A',
          red: '#E65353',
          orange: '#F0A83C',
        },
      },
      fontFamily: {
        sans: ['Inter', 'Noto Sans Devanagari', 'system-ui', 'sans-serif'],
      },
      animation: {
        'pulse-slow': 'pulse 3s cubic-bezier(0.4, 0, 0.6, 1) infinite',
        'fade-in': 'fadeIn 0.45s ease-out',
        'slide-up': 'slideUp 0.4s ease-out',
        'slide-in': 'slideIn 0.3s ease-out',
        'float-slow': 'floatSlow 5s ease-in-out infinite',
      },
      keyframes: {
        fadeIn: {
          '0%': { opacity: '0' },
          '100%': { opacity: '1' },
        },
        slideUp: {
          '0%': { transform: 'translateY(16px)', opacity: '0' },
          '100%': { transform: 'translateY(0)', opacity: '1' },
        },
        slideIn: {
          '0%': { transform: 'translateX(-10px)', opacity: '0' },
          '100%': { transform: 'translateX(0)', opacity: '1' },
        },
        floatSlow: {
          '0%, 100%': { transform: 'translateY(0px)' },
          '50%': { transform: 'translateY(-6px)' },
        },
      },
      boxShadow: {
        'medical': '0 10px 34px rgba(16, 59, 112, 0.10)',
        'glass': '0 8px 32px rgba(21, 87, 166, 0.09)',
        'card': '0 4px 20px rgba(16, 59, 112, 0.06)',
        'hover': '0 14px 36px rgba(21, 87, 166, 0.14)',
      },
    },
  },
  plugins: [],
}
