export const siteConfig = {
  name: "Rendel Abainza",
  title: "Rendel Abainza — Developer Portfolio",
  description: "I build apps, from the screen you tap to the data behind it.",
} as const;

// Set the owner-confirmed origin at build time; previews remain unindexed.
const configuredOrigin = import.meta.env.PUBLIC_SITE_URL;
export const siteOrigin = configuredOrigin
  ? new URL(configuredOrigin).origin
  : undefined;
export const isIndexable =
  Boolean(siteOrigin) && import.meta.env.VERCEL_ENV !== "preview";
