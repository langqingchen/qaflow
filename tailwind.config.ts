import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./app/**/*.{js,ts,jsx,tsx,mdx}",
    "./components/**/*.{js,ts,jsx,tsx,mdx}",
    "./lib/**/*.{js,ts,jsx,tsx,mdx}"
  ],
  theme: {
    extend: {
      colors: {
        paper: "#f4f2ed",
        canvas: "#f8f7f3",
        surface: "#fffefa",
        ink: "#17231f",
        muted: "#66736e",
        line: "#dedbd2",
        brand: {
          DEFAULT: "#0d6b60",
          dark: "#084c45",
          soft: "#dff1ed",
          pale: "#edf7f4"
        },
        coral: {
          DEFAULT: "#e86f51",
          soft: "#fbe9e4"
        },
        amber: {
          DEFAULT: "#c98722",
          soft: "#fbf1da"
        },
        danger: {
          DEFAULT: "#c34f4f",
          soft: "#fbe8e7"
        },
        info: {
          DEFAULT: "#3f6fa5",
          soft: "#e8f0fa"
        }
      },
      boxShadow: {
        soft: "0 1px 2px rgba(23,35,31,.04), 0 10px 30px rgba(23,35,31,.05)",
        lift: "0 18px 50px rgba(23,35,31,.10)",
        insetLine: "inset 0 0 0 1px rgba(23,35,31,.08)"
      },
      borderRadius: {
        "2xl": "1.25rem",
        "3xl": "1.75rem"
      },
      fontFamily: {
        sans: ["Aptos", "Segoe UI", "PingFang SC", "Microsoft YaHei", "sans-serif"],
        mono: ["Cascadia Code", "JetBrains Mono", "Consolas", "monospace"]
      },
      keyframes: {
        "flow-pulse": {
          "0%, 100%": { opacity: "0.35", transform: "scale(.85)" },
          "50%": { opacity: "1", transform: "scale(1)" }
        },
        "flow-dash": {
          to: { strokeDashoffset: "-32" }
        },
        "float-soft": {
          "0%, 100%": { transform: "translateY(0)" },
          "50%": { transform: "translateY(-6px)" }
        },
        "fade-up": {
          from: { opacity: "0", transform: "translateY(10px)" },
          to: { opacity: "1", transform: "translateY(0)" }
        },
        "pulse-ring": {
          "0%": { transform: "scale(.75)", opacity: "0.7" },
          "100%": { transform: "scale(1.8)", opacity: "0" }
        }
      },
      animation: {
        "flow-pulse": "flow-pulse 2.4s ease-in-out infinite",
        "flow-dash": "flow-dash 1.2s linear infinite",
        "float-soft": "float-soft 5s ease-in-out infinite",
        "fade-up": "fade-up .45s ease-out both",
        "pulse-ring": "pulse-ring 1.8s ease-out infinite"
      }
    }
  },
  plugins: []
};

export default config;
