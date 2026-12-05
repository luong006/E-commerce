import nextVitals from "eslint-config-next/core-web-vitals";

const config = [
  ...nextVitals,
  {
    rules: {
      // The delivered Figma Make screens use refs and effect-driven state for
      // the in-page dialog/frame navigation. These React Compiler heuristics
      // are not actionable without redesigning the UI, so they stay off.
      "react-hooks/refs": "off",
      "react-hooks/set-state-in-effect": "off",
    },
  },
  {
    ignores: [".next/**", "node_modules/**", "next-env.d.ts"],
  },
];

export default config;
