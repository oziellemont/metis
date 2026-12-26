import type { Config } from "tailwindcss";

/**
 * Colores que cambian con el modo nocturno de la plataforma: salen de las variables de globals.css.
 * De día valen exactamente lo mismo que la paleta de siempre. `cv` = color; `ca` = color con su propia transparencia.
 */
const cv = (v: string) => `rgb(var(--${v}) / <alpha-value>)`;
const ca = (v: string) => `rgb(var(--${v}) / calc(<alpha-value> * var(--${v}-a)))`;

const config: Config = {
  content: ["./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      fontFamily: {
        sans: ["Poppins", "ui-sans-serif", "system-ui", "sans-serif"],
      },
      colors: {
        ink: "#171A3A",
        indigo: { DEFAULT: "#4F3FE0", light: "#6D5DF6", soft: "#EEEBFD" },
        mint: { DEFAULT: "#14C98E", light: "#2EE6A8", soft: "#E4FAF2" },
        amber: { DEFAULT: "#F5A524", soft: "#FEF3DF" },
        coral: { DEFAULT: "#F2545B", soft: "#FDE7E8" },
        sky: { DEFAULT: "#2FA7F5", soft: "#E5F4FE" },
        canvas: "#F6F7FC",
        // semáforo
        sob: "#0FA36F",
        sat: "#14C98E",
        min: "#F5A524",
        bajo: "#F2545B",
      },
      textColor: {
        ink: cv("t-ink"),
        slate: { 300: cv("t-300"), 400: cv("t-400"), 500: cv("t-500"), 600: cv("t-600"), 700: cv("t-700") },
        indigo: { DEFAULT: cv("t-indigo") }, mint: { DEFAULT: cv("t-mint") }, coral: { DEFAULT: cv("t-coral") }, sky: { DEFAULT: cv("t-sky") },
        amber: { DEFAULT: cv("t-amber"), 800: cv("t-ambar8"), 900: cv("t-ambar9") },
        sob: cv("t-sob"), ambar: cv("t-ambar"), menta: cv("t-menta"),
      },
      backgroundColor: {
        white: ca("sup"), canvas: ca("b-canvas"), ink: cv("b-ink"),
        slate: { 50: ca("b-50"), 100: ca("b-100"), 200: ca("b-200"), 300: ca("b-300") },
        indigo: { DEFAULT: cv("b-indigo"), light: cv("b-indigo-l"), soft: ca("b-indigo-s") },
        mint: { soft: ca("b-mint-s") }, amber: { soft: ca("b-amber-s") }, coral: { soft: ca("b-coral-s") }, sky: { soft: ca("b-sky-s") },
      },
      borderColor: {
        ink: cv("t-ink"), indigo: { DEFAULT: cv("l-indigo") },
        slate: { 50: ca("l-50"), 100: ca("l-100"), 200: ca("l-200"), 300: ca("l-300") },
      },
      ringColor: { slate: { 100: ca("l-100"), 200: ca("l-200"), 300: ca("l-300") } },
      boxShadow: {
        card: "0 1px 2px rgba(23,26,58,.06), 0 8px 24px -12px rgba(23,26,58,.12)",
      },
    },
  },
  plugins: [],
};
export default config;
