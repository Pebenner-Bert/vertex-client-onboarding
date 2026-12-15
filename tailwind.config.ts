import type { Config } from "tailwindcss";

const config: Config = {
  content: ["./src/**/*.{js,ts,jsx,tsx,mdx}"],
  theme: {
    extend: {
      colors: {
        brand: {
          primary: "var(--brand-primary)",
          accent: "var(--brand-accent)",
          "dark-green": "var(--brand-dark-green)",
          clay: "var(--brand-clay)",
          beige: "var(--brand-beige)"
        }
      },
      fontFamily: {
        brand: ["var(--brand-font)"],
        heading: ["var(--brand-heading-font)"]
      }
    }
  },
  plugins: []
};
export default config;
