/** @type {import('tailwindcss').Config} */
export default {
  darkMode: 'class',
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      fontFamily: {
        sans: ['Inter', 'ui-sans-serif', 'system-ui', 'sans-serif'],
        serif: ['PT Serif', 'Georgia', 'Times New Roman', 'serif'],
      },
      colors: {
        app: 'rgb(var(--color-bg) / <alpha-value>)',
        card: 'rgb(var(--color-card) / <alpha-value>)',
        line: 'rgb(var(--color-border) / <alpha-value>)',
        ink: 'rgb(var(--color-text) / <alpha-value>)',
        muted: 'rgb(var(--color-muted) / <alpha-value>)',
        subtle: 'rgb(var(--color-subtle) / <alpha-value>)',
        raised: 'rgb(var(--color-raised) / <alpha-value>)',
        overlay: 'rgb(var(--color-overlay) / <alpha-value>)',
        logo: 'rgb(var(--color-logo) / <alpha-value>)',
        brand: {
          DEFAULT: 'rgb(var(--color-brand) / <alpha-value>)',
          soft: 'rgb(var(--color-brand-soft) / <alpha-value>)',
          ink: 'rgb(var(--color-brand-ink) / <alpha-value>)',
        },
      },
      boxShadow: {
        card: 'var(--shadow-card)',
        raised: 'var(--shadow-raised)',
        modal: 'var(--shadow-modal)',
      },
      keyframes: {
        fadeIn: { from: { opacity: 0, transform: 'translateY(6px)' }, to: { opacity: 1, transform: 'none' } },
        popIn: { from: { opacity: 0, transform: 'translateY(8px) scale(.97)' }, to: { opacity: 1, transform: 'none' } },
        sheetUp: { from: { opacity: 0.6, transform: 'translateY(32px)' }, to: { opacity: 1, transform: 'none' } },
        backdrop: { from: { opacity: 0 }, to: { opacity: 1 } },
        toastIn: { from: { opacity: 0, transform: 'translateY(12px) scale(.97)' }, to: { opacity: 1, transform: 'none' } },
      },
      animation: {
        'fade-in': 'fadeIn .3s ease-out backwards',
        'pop-in': 'popIn .18s cubic-bezier(.2,.8,.2,1) backwards',
        'sheet-up': 'sheetUp .24s cubic-bezier(.2,.8,.2,1) backwards',
        backdrop: 'backdrop .18s ease-out both',
        'toast-in': 'toastIn .22s ease-out backwards',
      },
    },
  },
  plugins: [],
};
