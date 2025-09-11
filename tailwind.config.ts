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
      },
    },
  },
  plugins: [],
}

export default config