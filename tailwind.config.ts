import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./src/pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/components/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/app/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        // Impeccable Warm Tactile Editorial Studio Palette (WCAG 2.2 AA Compliant)
        canvas: "#F7F4EB",        // Base Surface (--bg-canvas)
        card: "#EFECE2",          // Elevated Container Surface (--bg-card)
        elevated: "#FFFFFF",      // Interactive White Pill / Input (--bg-elevated)
        ink: {
          primary: "#1E242B",     // Primary Slate Ink (--text-primary)
          secondary: "#4A5562",   // Secondary Slate Ink (--text-secondary)
        },
        terracotta: {
          DEFAULT: "#C85A32",     // Primary Accent (--accent-terracotta)
          dark: "#A84420",
        },
        sage: {
          DEFAULT: "#2E6F5E",     // Progress & Mastery Accent (--accent-sage)
          light: "#E8F0EC",
        },
        ochre: {
          DEFAULT: "#D99B26",     // Streak & Highlight Accent (--accent-ochre)
          light: "#FEF7EA",
        },
        subtle: "#D8D2C5",        // Hairline Stone Border (--border-subtle)

        // Legacy & Backward Compatible Tokens
        alabaster: "#F7F4EB",
        cotton: "#FFFFFF",
        pebble: "#EFECE2",
        stone: "#D8D2C5",
        charcoal: {
          DEFAULT: "#1E242B",
          muted: "#4A5562",
        },
        pewter: "#D8D2C5",

        // 3D AI Robot Face Palette
        robot: {
          shell: "#F9F8F6",
          cobalt: "#4A7C9B",
          slate: "#1B2028",
          mint: "#64C5B1",
          blush: "#E88D7D",
          ochre: "#D99B26",
        },

        // 3D Open Books Palette
        book: {
          harbor: "#3B5B76",
          sage: "#2E6F5E",
          clay: "#C85A32",
          amber: "#D99B26",
          plum: "#7A495A",
          teal: "#2E6F5E",
          vellum: "#FAF6EE",
        },
      },
      fontFamily: {
        sans: ["var(--font-sans)", "ui-sans-serif", "system-ui", "-apple-system", "sans-serif"],
        display: ["var(--font-display)", "var(--font-sans)", "sans-serif"],
        mono: ["var(--font-mono)", "ui-monospace", "monospace"],
      },
      borderWidth: {
        1.5: "1.5px",
        3: "3px",
      },
      boxShadow: {
        tactile: "0 3px 0 0 #1E242B",
        "tactile-sm": "0 2px 0 0 #1E242B",
        "tactile-lg": "0 5px 0 0 #1E242B",
        "tactile-card": "0 4px 0 0 #D8D2C5",
      },
    },
  },
  plugins: [],
};

export default config;
