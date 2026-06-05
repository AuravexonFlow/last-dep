import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

const eslintConfig = defineConfig([
  // Exclude build artifacts and script files from linting
  globalIgnores([
    ".next/**",
    "**/.next/**",
    "out/**",
    "build/**",
    "next-env.d.ts",
    "scripts/**",
    "**/scripts/**",
    "**/*.js",
  ]),
  ...nextVitals,
  ...nextTs,
]);

export default eslintConfig;
