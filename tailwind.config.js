/** @type {import('tailwindcss').Config} */
module.exports = {
  content: [
    "./src/app/**/*.{js,jsx}",
    "./src/components/**/*.{js,jsx}",
  ],
  theme: {
    extend: {
      colors: {
        brand: {
          50: "#eef6f3",
          100: "#d7ebe3",
          200: "#b0d7c8",
          300: "#82bfa9",
          400: "#57a68c",
          500: "#358a72",
          600: "#276d5a",
          700: "#20574a",
          800: "#1b463d",
          900: "#173a32",
        },
        clay: {
          50: "#fdf3ee",
          100: "#fbe2d4",
          200: "#f6c1a4",
          300: "#f09a6f",
          400: "#ea7847",
          500: "#df5b28",
          600: "#c1451d",
          700: "#9c371a",
          800: "#7d2f1a",
          900: "#672a19",
        },
        paper: "#fbf7f0",
        ink: "#221f1a",
      },
      fontFamily: {
        sans: ["var(--font-sans)", "system-ui", "sans-serif"],
        serif: ["var(--font-serif)", "Georgia", "serif"],
      },
      boxShadow: {
        card: "0 1px 2px rgba(34, 31, 26, 0.06), 0 4px 16px rgba(34, 31, 26, 0.06)",
      },
    },
  },
  plugins: [],
};
