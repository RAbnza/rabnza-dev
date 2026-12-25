// Shared by pre-paint CSS and the runtime: a reveal cannot be registered without
// also having an initial state while the animation chunk is loading.
export const textTargets = {
  title: ".page-heading h1",
  support:
    "main h3:not(.note > h3, dialog h3), .prose h2, .resume-section h2, .case-chapter h2",
  label: "main .eyebrow",
  body: ".section-intro, .story-chapter > div > p:not(.eyebrow), .flagship-intro > p, .flagship-header > div > p:not(.eyebrow), .project-card > p, .contact-copy > p:not(.eyebrow), .page-heading .lead, .prose > p, .form-intro",
  metadata: ".tags, .story-detail",
  action:
    "main section:not(.scene) .text-link, main header .text-link, main section:not(.scene) .button, main header .button, .email-link",
} as const;

export const entranceSelector = `${Object.values(textTargets).join(", ")}, [data-arrival], .story-inline-media, #more-work .project-image-link`;
