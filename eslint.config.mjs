import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTypescript from "eslint-config-next/typescript";

const boundaries = (layers) => [
  "error",
  {
    patterns: [
      {
        regex: `(^|/)(${layers.join("|")})(/|$)|^(next|react|react-dom|server-only)(/|$)`,
        message:
          "Layer bagian dalam tidak boleh bergantung pada framework atau layer bagian luar.",
      },
    ],
  },
];

export default defineConfig([
  ...nextVitals,
  ...nextTypescript,
  globalIgnores([
    ".next/**",
    "out/**",
    "coverage/**",
    "next-env.d.ts",
    ".agents/**",
  ]),
  {
    files: ["src/features/*/domain/**/*.ts"],
    rules: {
      "no-restricted-imports": boundaries([
        "app",
        "composition",
        "application",
        "infrastructure",
        "presentation",
      ]),
    },
  },
  {
    files: ["src/features/*/application/**/*.ts"],
    rules: {
      "no-restricted-imports": boundaries([
        "app",
        "composition",
        "infrastructure",
        "presentation",
      ]),
    },
  },
  {
    files: ["src/features/*/presentation/**/*.{ts,tsx}"],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          patterns: [
            {
              group: ["**/infrastructure/**", "**/composition/**"],
              message:
                "Terima data lewat props; wiring repository ada di composition root.",
            },
          ],
        },
      ],
    },
  },
]);
