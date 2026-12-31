/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        alabaster: '#FAF8F5',
        ink: '#141619',
        emeraldStudio: '#0F766E',
        emeraldStudioHover: '#0D635C',
        amberWarm: '#D97706',
        roseSoft: '#DC2626',
        stoneBorder: '#E7E4DD',
        stoneMuted: '#6B7280'
      },
      fontFamily: {
        heading: ['"Plus Jakarta Sans"', 'system-ui', 'sans-serif'],
        sans: ['Inter', 'system-ui', 'sans-serif'],
        mono: ['"JetBrains Mono"', 'monospace']
      },
      boxShadow: {
        editorial: '0 1px 2px rgba(20, 22, 25, 0.04), 0 4px 16px rgba(20, 22, 25, 0.04)',
        card: '0 1px 3px rgba(20, 22, 25, 0.05)'
      }
    }
  },
  plugins: []
};
