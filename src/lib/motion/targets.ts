// Shared by pre-paint CSS and the runtime: a reveal cannot be registered without
// also having an initial state while the animation chunk is loading.
export const textTargets = {
  support:
    "main h3:not(.scene h3, dialog h3, .sheet h3, .projects h3), #contact-title",
  label: "main .eyebrow",
  body: ".contact-lead",
  action:
    "main section:not(.scene) .text-link, main header .text-link, main section:not(.scene) .button, main header .button, .email-link",
} as const;

export const entranceSelector = Object.values(textTargets).join(", ");
