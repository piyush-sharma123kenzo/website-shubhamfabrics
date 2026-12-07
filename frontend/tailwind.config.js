/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{js,jsx}"],
  theme: {
    extend: {
      colors: {
        brand: {
          ivory: "rgb(250 247 242 / <alpha-value>)",
          cream: "rgb(244 239 230 / <alpha-value>)",
          sand: "rgb(233 226 213 / <alpha-value>)",
          charcoal: "rgb(31 30 29 / <alpha-value>)",
          dark: "rgb(20 19 18 / <alpha-value>)",
          gold: "rgb(197 168 128 / <alpha-value>)",
          "gold-light": "rgb(223 200 168 / <alpha-value>)",
          "gold-dark": "rgb(154 125 86 / <alpha-value>)",
          terracotta: "rgb(166 93 78 / <alpha-value>)",
          muted: "rgb(140 133 123 / <alpha-value>)",
        },
      },
      fontFamily: {
        serif: ["Playfair Display", "Georgia", "serif"],
        display: ["Cormorant Garamond", "Georgia", "serif"],
        sans: ["Plus Jakarta Sans", "sans-serif"],
      },
      keyframes: {
        fadeIn: {
          "0%": { opacity: "0" },
          "100%": { opacity: "1" },
        },
        scaleIn: {
          "0%": { opacity: "0", transform: "scale(0.97)" },
          "100%": { opacity: "1", transform: "scale(1)" },
        },
      },
      animation: {
        "fade-in": "fadeIn 0.7s cubic-bezier(0.16,1,0.3,1) forwards",
        "scale-in": "scaleIn 0.6s cubic-bezier(0.16,1,0.3,1) forwards",
      },
    },
  },
  plugins: [],
};
