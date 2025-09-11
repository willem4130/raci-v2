import type { Config } from 'tailwindcss'

const config: Config = {
  content: [
    './pages/**/*.{js,ts,jsx,tsx,mdx}',
    './components/**/*.{js,ts,jsx,tsx,mdx}',
    './app/**/*.{js,ts,jsx,tsx,mdx}',
  ],
  theme: {
    extend: {
      colors: {
        'scex-cyan': '#0693e3',
        'scex-cyan-hover': '#0574c7',
        'scex-cyan-light': '#e6f7ff',
        'scex-cyan-dark': '#054a7a',
        'scex-purple': '#9b51e0',
        'scex-purple-hover': '#8a46ca',
        'scex-purple-light': '#f3ecff',
        'scex-purple-dark': '#6b2d99',
        // Additional SCEX theme colors for C and I roles
        'scex-orange': '#ff6b35',
        'scex-orange-light': '#fff0ec',
        'scex-orange-dark': '#cc4a20',
        'scex-green': '#00d4aa',
        'scex-green-light': '#e6faf7',
        'scex-green-dark': '#00a085',
      },
      backgroundImage: {
        'scex-gradient': 'linear-gradient(135deg, #0693e3 0%, #9b51e0 100%)',
        'scex-gradient-light': 'linear-gradient(135deg, #e6f7ff 0%, #f3ecff 100%)',
        'scex-gradient-reverse': 'linear-gradient(135deg, #9b51e0 0%, #0693e3 100%)',
      },
    },
  },
  plugins: [],
}

export default config