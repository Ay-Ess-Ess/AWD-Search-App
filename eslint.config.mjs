import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,

  // `src/core` is shared with the browser extension and the API, so it must
  // not depend on React, Next.js or any other layer of the website.
  {
    files: ["src/core/**/*.ts"],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          patterns: [
            {
              group: [
                "react",
                "react-dom",
                "react/*",
                "next",
                "next/*",
                "@tanstack/*",
                "@base-ui/*",
                "lucide-react",
              ],
              message: "src/core must stay framework-free.",
            },
            {
              group: [
                "@/app/*",
                "@/components/*",
                "@/data",
                "@/data/*",
                "@/features/*",
                "@/i18n",
                "@/i18n/*",
                "@/lib/*",
              ],
              message: "src/core may only import from src/core.",
            },
          ],
        },
      ],
    },
  },

  // Override default ignores of eslint-config-next.
  globalIgnores([
    // Default ignores of eslint-config-next:
    ".next/**",
    "out/**",
    "build/**",
    "next-env.d.ts",
    // Test output:
    "playwright-report/**",
    "test-results/**",
    // The Claude Design export: reference files, not code of this project.
    "design/**",
  ]),
]);

export default eslintConfig;
