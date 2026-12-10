import js from "@eslint/js";
import { defineConfig } from "eslint/config";
import globals from "globals";

export default defineConfig([
  js.configs.recommended,
  {
    files: ["*.config.js", "{api,scripts,server,tests}/**/*.js"],
    languageOptions: { globals: globals.nodeBuiltin },
  },
]);
