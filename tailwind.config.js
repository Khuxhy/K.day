/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        bg: 'var(--k-bg)',
        surface: 'var(--k-surface)',
        'surface-2': 'var(--k-surface-2)',
        border: 'var(--k-border)',
        text: 'var(--k-text)',
        muted: 'var(--k-muted)',
        accent: 'var(--k-accent)',
        'accent-soft': 'var(--k-accent-soft)',
        'accent-fg': 'var(--k-accent-fg)',
        done: 'var(--k-done)',
        carry: 'var(--k-carry)',
        danger: 'var(--k-danger)',
      },
      fontFamily: {
        sans: ['var(--k-font)', 'Inter', '-apple-system', 'BlinkMacSystemFont', 'sans-serif'],
      },
      borderRadius: {
        card: 'var(--k-radius)',
      },
      boxShadow: {
        popover: '0 20px 50px rgba(0, 0, 0, 0.35), 0 0 0 1px var(--k-border)',
      },
    },
  },
  plugins: [],
};
