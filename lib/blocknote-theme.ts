// BlockNote's built-in palettes don't match Outpost's neutral stone/slate surfaces — override
// both light and dark themes so the doc editor matches the surrounding workspace.
export const outpostLightTheme = {
  colors: {
    editor: { text: "#18181b", background: "#fcfcfb" },
    menu: { text: "#18181b", background: "#ffffff" },
    tooltip: { text: "#18181b", background: "#ffffff" },
    hovered: { text: "#09090b", background: "#f4f4f5" },
    selected: { text: "#09090b", background: "#e4e4e7" },
    disabled: { text: "#a1a1aa", background: "#f4f4f5" },
    shadow: "0 12px 32px -8px rgba(15, 23, 42, 0.14)",
    border: "rgba(15, 23, 42, 0.1)",
    sideMenu: "#71717a",
    highlights: {},
  },
  borderRadius: 8,
  fontFamily: "var(--font-geist-sans), -apple-system, BlinkMacSystemFont, sans-serif",
};

export const outpostDarkTheme = {
  colors: {
    editor: { text: "#f4f4f5", background: "#0c0d12" },
    menu: { text: "#f4f4f5", background: "#16171e" },
    tooltip: { text: "#f4f4f5", background: "#16171e" },
    hovered: { text: "#ffffff", background: "#22242e" },
    selected: { text: "#ffffff", background: "#2c2f3c" },
    disabled: { text: "#71717a", background: "#1c1d25" },
    shadow: "0 12px 32px -8px rgba(0, 0, 0, 0.7)",
    border: "rgba(255, 255, 255, 0.08)",
    sideMenu: "#a1a1aa",
    highlights: {},
  },
  borderRadius: 8,
  fontFamily: "var(--font-geist-sans), -apple-system, BlinkMacSystemFont, sans-serif",
};
