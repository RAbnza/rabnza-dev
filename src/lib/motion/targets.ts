// Shared by pre-paint CSS and the runtime: a reveal cannot be registered without
// also having an initial state while the animation chunk is loading.
export const textTargets = {
  title: ".page-heading h1",
  support:
    "main h3:not(.scene h3, dialog h3), #contact-title, .prose h2, .resume-section h2, .case-chapter h2",
  label: "main .eyebrow",
  body: ".section-intro, .project-card > p, .page-heading .lead, .prose > p, .contact-lead",
  metadata: ".tags",
  action:
    "main section:not(.scene) .text-link, main header .text-link, main section:not(.scene) .button, main header .button, .email-link",
} as const;

export const entranceSelector = Object.values(textTargets).join(", ");
