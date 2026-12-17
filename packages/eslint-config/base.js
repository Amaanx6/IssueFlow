import js from "@eslint/js";
import ts from "typescript-eslint";
import hooks from "eslint-plugin-react-hooks";

export const base = [
  { ignores: ["dist/**", ".next/**", "next-env.d.ts"] },
  js.configs.recommended,
  ...ts.configs.recommended,
];
export const react = [...base, { ...hooks.configs.flat.recommended, files: ["**/*.tsx"] }];
