import js from "@eslint/js";
import { defineConfig } from "eslint/config";
import globals from "globals";

export default defineConfig([
  js.configs.recommended,
  {
    files: ["*.config.js", "{api,scripts,server,tests}/**/*.js"],
    languageOptions: { globals: globals.nodeBuiltin },
  },
  {
    files: ["{web/src,tests/e2e}/**/*.js"],
    languageOptions: { globals: globals.browser },
  },
  {
    files: ["web/public/_bloop-download/*.js"],
    languageOptions: { globals: globals.serviceworker },
  },
]);
