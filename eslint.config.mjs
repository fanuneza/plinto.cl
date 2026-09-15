import eslintPluginAstro from "eslint-plugin-astro";
import tseslint from "@typescript-eslint/eslint-plugin";
import tsParser from "@typescript-eslint/parser";

export default [
  {
    ignores: ["dist/**", "node_modules/**", ".astro/**", ".cache/**", "playwright.config.ts", "tests/**"],
  },
  ...eslintPluginAstro.configs.recommended,
  {
    files: ["**/*.ts", "**/*.tsx"],
    languageOptions: {
      parser: tsParser,
      parserOptions: {
        project: "./tsconfig.json",
      },
    },
    plugins: {
      "@typescript-eslint": tseslint,
    },
    rules: {
      ...tseslint.configs.recommended.rules,
    },
  },
  {
    rules: {
      "no-console": ["warn", { allow: ["warn", "error"] }],
    },
  },
  {
    // Node CLI tooling under scripts/ (e.g. ping-indexnow.mjs) reports progress
    // to stdout by design; the no-console guard is meant for app/browser code.
    files: ["scripts/**/*.mjs"],
    rules: {
      "no-console": "off",
    },
  },
];
