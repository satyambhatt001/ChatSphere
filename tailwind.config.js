/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{js,ts,jsx,tsx}"],
  theme: {
    extend: {
      colors: {
        sky: { DEFAULT: "#E8EDF5", deep: "#DCE3EE" },   // app background
        paper: "#FFFFFF",
        ink: { DEFAULT: "#1A2140", 2: "#262E57", 3: "#151B36" },
        saffron: { DEFAULT: "#F2A93B", soft: "#FFF3DF", deep: "#C9821A" },
        mist: "#7C86A3",
        line: "#D5DCE8",
      },
      fontFamily: {
        display: ['"Bricolage Grotesque"', "system-ui", "sans-serif"],
        sans: ['"Figtree"', "system-ui", "sans-serif"],
        mono: ['"JetBrains Mono"', "ui-monospace", "monospace"],
      },
      backdropBlur: {
        xs: "2px",
      },
    },
  },
  plugins: [],
};
