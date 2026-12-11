/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        primary: {
          DEFAULT: '#0D9488',
          hover: '#0F766E',
          light: '#F0FDFA',
        },
        secondary: {
          DEFAULT: '#2563EB',
          light: '#EFF6FF',
        },
        surface: {
          bg: '#F8FAFC',
          card: '#FFFFFF',
          border: '#E2E8F0',
        },
        ink: {
          DEFAULT: '#0F172A',
          muted: '#64748B',
        },
        navy: {
          50: '#F0F4FF',
          100: '#E0E9FF',
          200: '#C7D7FE',
          300: '#A5BAFD',
          400: '#8193FB',
          500: '#6366F1',
          600: '#0F172A',
          700: '#1E293B',
          800: '#152949',
          900: '#0F1F38',
          950: '#0A1628',
        },
        medical: {
          blue: '#1E3A5F',
          teal: '#0D9488',
          lightblue: '#2563EB',
          cyan: '#06B6D4',
          green: '#16A34A',
          red: '#DC2626',
          orange: '#D97706',
          purple: '#8B5CF6',
        },
      },
      fontFamily: {
        sans: ['Inter', 'Plus Jakarta Sans', 'Noto Sans Devanagari', 'system-ui', 'sans-serif'],
        display: ['Plus Jakarta Sans', 'Inter', 'Noto Sans Devanagari', 'system-ui', 'sans-serif'],
      },
      animation: {
        'fade-in': 'fadeIn 0.35s ease-in-out',
        'slide-up': 'slideUp 0.35s ease-out',
        'slide-in': 'slideIn 0.25s ease-out',
      },
      keyframes: {
        fadeIn: {
          '0%': { opacity: '0' },
          '100%': { opacity: '1' },
        },
        slideUp: {
          '0%': { transform: 'translateY(12px)', opacity: '0' },
          '100%': { transform: 'translateY(0)', opacity: '1' },
        },
        slideIn: {
          '0%': { transform: 'translateX(-8px)', opacity: '0' },
          '100%': { transform: 'translateX(0)', opacity: '1' },
        },
      },
      boxShadow: {
        'medical': '0 4px 20px rgba(15, 23, 42, 0.08)',
        'card': '0 1px 4px rgba(15, 23, 42, 0.06)',
        'hover': '0 8px 24px rgba(15, 23, 42, 0.10)',
      },
    },
  },
  plugins: [],
}
