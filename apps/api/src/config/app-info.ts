import packageInfo from "../../package.json" with { type: "json" };

export const applicationInfo = {
  name: "GlassChat API",
  version: packageInfo.version,
} as const;
