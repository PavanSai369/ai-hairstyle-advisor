import type { Config } from "tailwindcss";

const config: Config = {
  darkMode: "class",
  content: ["./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        ink: {
          50: "#f6f7f9",
          100: "#eceef2",
          200: "#d6dae2",
          300: "#b1b8c7",
          400: "#8590a6",
          500: "#64718b",
          600: "#4e5972",
          700: "#3e475c",
          800: "#252c3b",
          900: "#171c28",
          950: "#0e121b",
        },
        accent: {
          50: "#eefaf6",
          100: "#d5f3e8",
          200: "#ade7d3",
          300: "#78d5b9",
          400: "#43bd9b",
          500: "#22a281",
          600: "#158269",
          700: "#126755",
          800: "#125246",
          900: "#10443b",
        },
      },
      fontFamily: {
        sans: ["var(--font-sans)", "system-ui", "-apple-system", "Segoe UI", "sans-serif"],
      },
      boxShadow: {
        card: "0 1px 2px rgba(15,23,42,.04), 0 12px 32px -12px rgba(15,23,42,.12)",
      },
    },
  },
  plugins: [],
};

export default config;
