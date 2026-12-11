/** @type {import('tailwindcss').Config} */

// Cada cor é um PAPEL e vem de uma variável CSS (--c-<papel>) trocada em tempo de execução pelo tema
// (src/theme/palette.ts, aplicado em src/theme/theme-context.tsx). Os valores abaixo, em "R G B", são só
// o padrão antes de o tema carregar: os mesmos do tema claro.
const role = (name) => `rgb(var(--c-${name}) / <alpha-value>)`;

module.exports = {
  content: ["./src/**/*.{js,jsx,ts,tsx}"],
  presets: [require("nativewind/preset")],
  theme: {
    extend: {
      borderWidth: { DEFAULT: "2px" },
      colors: {
        page: role("page"),
        surface: role("surface"),
        heading: role("heading"),
        primary: role("primary"),
        onPrimary: role("onPrimary"),
        ink: role("ink"),
        muted: role("muted"),
        hairline: role("hairline"),
        edge: role("edge"),
        terracotta: role("terracotta"),
        terracottaDark: role("terracottaDark"),
        danger: role("danger"),
        notice: role("notice"),
        faint: role("faint"),
      },
      fontFamily: {
        hanken: ["HankenGrotesk-Regular"],
        "hanken-medium": ["HankenGrotesk-SemiBold"],
        "hanken-bold": ["HankenGrotesk-Bold"],
        "hanken-extrabold": ["HankenGrotesk-ExtraBold"],
      },
    },
  },
  plugins: [],
};
