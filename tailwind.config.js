/** @type {import('tailwindcss').Config} */
export default {
  // Only include CSS classes that are actually used in source files.
  // This keeps the final CSS bundle small.
  content: [
    './index.html',
    './src/**/*.{js,jsx,ts,tsx}',
  ],

  theme: {
    extend: {
      // ── ClearPort Brand Colours ──────────────────────────────────────
      // Design direction: authoritative, port/maritime, institutional.
      // Deep navy + warm amber accent. Feels like official documentation.
      colors: {
        port: {
          navy:    '#0B1929', // deepest background
          dark:    '#112240', // card backgrounds
          mid:     '#1D3461', // borders, secondary surfaces
          steel:   '#2E5090', // muted interactive elements
          blue:    '#3A7BD5', // primary interactive (links, buttons)
          sky:     '#64B5F6', // lighter accent
        },
        amber: {
          glow:    '#F59E0B', // primary accent — search highlights, badges
          light:   '#FCD34D', // hover states
          pale:    '#FEF3C7', // very light amber backgrounds
        },
        ink: {
          DEFAULT: '#E2E8F0', // primary text on dark
          muted:   '#94A3B8', // secondary text
          faint:   '#475569', // placeholder, disabled
        },
      },

      // ── Typography ───────────────────────────────────────────────────
      fontFamily: {
        // Serif for headings — gives a formal, document-like authority
        display: ['"Playfair Display"', 'Georgia', 'serif'],
        // Mono for container numbers — they are codes, they should look like codes
        mono:    ['"JetBrains Mono"', '"Fira Code"', 'monospace'],
        // Clean sans for body text
        sans:    ['"DM Sans"', 'system-ui', 'sans-serif'],
      },

      // ── Animations ───────────────────────────────────────────────────
      keyframes: {
        fadeUp: {
          '0%':   { opacity: '0', transform: 'translateY(12px)' },
          '100%': { opacity: '1', transform: 'translateY(0)' },
        },
        fadeIn: {
          '0%':   { opacity: '0' },
          '100%': { opacity: '1' },
        },
        shimmer: {
          '0%':   { backgroundPosition: '-400px 0' },
          '100%': { backgroundPosition: '400px 0' },
        },
        pulse_slow: {
          '0%, 100%': { opacity: '1' },
          '50%':      { opacity: '0.5' },
        },
      },
      animation: {
        'fade-up':    'fadeUp 0.4s ease-out forwards',
        'fade-in':    'fadeIn 0.3s ease-out forwards',
        'shimmer':    'shimmer 1.5s infinite linear',
        'pulse-slow': 'pulse_slow 2s ease-in-out infinite',
      },

      // ── Box Shadows ──────────────────────────────────────────────────
      boxShadow: {
        'port':    '0 4px 24px rgba(11, 25, 41, 0.6)',
        'card':    '0 2px 12px rgba(11, 25, 41, 0.4)',
        'glow':    '0 0 20px rgba(245, 158, 11, 0.3)',
        'glow-lg': '0 0 40px rgba(245, 158, 11, 0.2)',
      },
    },
  },

  plugins: [],
}
