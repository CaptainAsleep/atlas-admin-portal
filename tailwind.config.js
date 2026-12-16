export default {
  content: ["./index.html", "./src/**/*.{js,jsx}"],
  theme: {
    extend: {
      colors: {
        // Graphite + soft white (2026-12-15 nav overhaul). Token names kept
        // from the old navy/cream palette so every existing class
        // (bg-navy, text-navy, bg-cream...) picks up the new look without
        // touching each page: "navy" is now graphite, "cream" soft white.
        navy: "#24282D",
        cream: "#F4F4F1",
        "cream-dim": "#EAEAE6",
        "cream-line": "#DCDCD6",
        "ink-soft": "#62666E",
        ink: "#3B4048",
        accent: "#3F5B73",
        positive: "#0F7A52",
        negative: "#BC3327",
      },
      // Layered "depth" shadow for every card that uses shadow-md.
      boxShadow: {
        md: "0 0 0 1px rgba(20,22,26,.05), 0 1px 2px rgba(20,22,26,.06), 0 10px 24px -14px rgba(20,22,26,.24)",
      },
      fontFamily: {
        display: ["Inter", "system-ui", "sans-serif"],
        body: ["Inter", "system-ui", "sans-serif"],
      },
    },
  },
  plugins: [],
};
