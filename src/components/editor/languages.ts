export const CODE_LANGUAGES = [
  "javascript",
  "typescript",
  "python",
  "json",
  "css",
  "html",
  "bash",
  "sql",
  "markdown",
  "rust",
  "go",
  "java",
  "kotlin",
  "yaml",
  "ini",
  "php",
  "ruby",
  "csharp",
  "cpp",
  "c",
] as const;

export type CodeLanguage = (typeof CODE_LANGUAGES)[number];

export const TEXT_COLORS = [
  { name: "Default", value: "" },
  { name: "Grey", value: "#71717a" },
  { name: "Brown", value: "#a16207" },
  { name: "Red", value: "#dc2626" },
  { name: "Orange", value: "#ea580c" },
  { name: "Yellow", value: "#ca8a04" },
  { name: "Green", value: "#16a34a" },
  { name: "Blue", value: "#2563eb" },
  { name: "Purple", value: "#7c3aed" },
  { name: "Pink", value: "#db2777" },
] as const;

export const HIGHLIGHT_COLORS = [
  { name: "None", value: "" },
  { name: "Yellow", value: "#fef08a" },
  { name: "Green", value: "#bbf7d0" },
  { name: "Blue", value: "#bae6fd" },
  { name: "Pink", value: "#fecdd3" },
  { name: "Orange", value: "#fed7aa" },
  { name: "Purple", value: "#e9d5ff" },
  { name: "Red", value: "#fca5a5" },
] as const;
