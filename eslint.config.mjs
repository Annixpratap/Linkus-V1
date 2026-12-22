import { defineConfig, globalIgnores } from "eslint/config";
import ts from "typescript-eslint";
import next from "@next/eslint-plugin-next";
export default defineConfig([
  ...ts.configs.recommended,
  {
    files: ["src/**/*.{ts,tsx}"],
    plugins: { "@next/next": next },
    rules: {
      ...next.configs.recommended.rules,
      ...next.configs["core-web-vitals"].rules,
    },
  },
  globalIgnores([
    ".next/**",
    ".next-e2e/**",
    ".local/**",
    "next-env.d.ts",
    "playwright-report/**",
    "test-results/**",
  ]),
]);
