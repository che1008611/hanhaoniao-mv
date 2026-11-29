import { config } from "@remotion/eslint-config-flat";

export default [
  ...config,
  {
    languageOptions: {
      globals: {
        document: "readonly",
        window: "readonly",
        Image: "readonly",
        FontFace: "readonly",
        require: "readonly",
      },
    },
    rules: {
      "@typescript-eslint/no-unused-vars": [
        "error",
        { args: "none", argsIgnorePattern: "^(_|lt|dur|g|t)$", varsIgnorePattern: "^_" },
      ],
    },
  },
];
