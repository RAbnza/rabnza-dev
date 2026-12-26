export interface ContactConfig {
  service: string;
  template: string;
  publicKey: string;
}
const config: ContactConfig = {
  service: import.meta.env.PUBLIC_EMAILJS_SERVICE_ID ?? "",
  template: import.meta.env.PUBLIC_EMAILJS_TEMPLATE_ID ?? "",
  publicKey: import.meta.env.PUBLIC_EMAILJS_PUBLIC_KEY ?? "",
};

/** The merge button opens the form as its message, in place of the rest of the box,
 *  and Cancel puts it away with what was typed. */
function setupMerge(form: HTMLFormElement) {
  const box = form.closest<HTMLElement>("[data-merge]")!;
  const start = box.querySelector<HTMLElement>("[data-merge-start]")!;
  const opens = start.querySelector<HTMLButtonElement>("[data-merge-open]")!;
  const message = box.querySelector<HTMLElement>("[data-merge-message]")!;
  const cancel = form.querySelector<HTMLButtonElement>("[data-merge-cancel]")!;
  const done = box.querySelector<HTMLElement>("[data-merge-done]")!;
  const rest = box.querySelectorAll<HTMLElement>("[data-merge-rest]");
  const set = (state: "ready" | "open" | "merged") => {
    const from = box.dataset.merge && box.offsetHeight;
    box.dataset.merge = state;
    start.hidden = state !== "ready";
    message.hidden = state !== "open";
    rest.forEach((part) => (part.hidden = state === "open"));
    if (!from || document.documentElement.dataset.motion === "reduced") return;
    // One box that changes size, not two.
    box.getAnimations().forEach((animation) => animation.cancel());
    return box.animate(
      [
        { height: `${from}px`, overflow: "clip" },
        { height: `${box.offsetHeight}px`, overflow: "clip" },
      ],
      { duration: 380, easing: "cubic-bezier(0.22, 1, 0.36, 1)" },
    ).finished;
  };
  const open = () => {
    const opened = set("open");
    form.querySelector("input")!.focus({ preventScroll: true });
    // Then it may need more room than there's left on the screen.
    void Promise.allSettled([opened]).then(() => {
      if (box.dataset.merge !== "open") return;
      const { top, bottom, height } = box.getBoundingClientRect();
      const { scrollPaddingTop } = getComputedStyle(document.documentElement);
      const header = parseFloat(scrollPaddingTop) || 0;
      if (bottom <= window.innerHeight && top >= header) return;
      // All of the box where that fits, or else from the title on.
      const fits = height + header <= window.innerHeight;
      (fits ? box : message).scrollIntoView({ block: "start" });
    });
  };
  const close = () => {
    void set("ready");
    opens.focus();
  };
  opens.addEventListener("click", open);
  cancel.addEventListener("click", close);
  cancel.hidden = false;
  void set("ready");
  return {
    merged: (text: string) => {
      void set("merged");
      done.textContent = text;
      done.focus({ preventScroll: true });
      // The box gets shorter, which could take it off a small screen.
      box.scrollIntoView({ block: "start" });
      markMerged();
    },
    stop: () => {
      opens.removeEventListener("click", open);
      cancel.removeEventListener("click", close);
      cancel.hidden = true;
      box.dataset.merge = "";
      start.hidden = true;
      message.hidden = false;
      rest.forEach((part) => (part.hidden = false));
    },
  };
}

/** Only for a message that was really sent. */
function markMerged() {
  document
    .querySelectorAll<HTMLElement>("[data-request-badge]")
    .forEach((badge) => {
      badge.dataset.requestBadge = "merged";
      badge.querySelector("[data-badge-text]")!.textContent = "Merged";
    });
}

export function setupContactForm(settings: ContactConfig = config) {
  const form = document.querySelector<HTMLFormElement>("[data-contact-form]");
  if (!form) return () => {};
  const button = form.querySelector<HTMLButtonElement>("[data-send-message]")!;
  const status = form.querySelector<HTMLElement>("[data-form-status]")!;
  if (!settings.service || !settings.template || !settings.publicKey)
    return () => {};
  button.disabled = false;
  status.textContent = "";
  form.noValidate = true;
  const merge = setupMerge(form);
  let sending = false;
  let nextAllowed = 0;
  let request: AbortController | undefined;
  const fields = ["from_name", "reply_to", "message"] as const;
  const field = (name: string) =>
    form.elements.namedItem(name) as HTMLInputElement | HTMLTextAreaElement;
  const showError = (name: string, message: string) => {
    const input = field(name);
    input.setAttribute("aria-invalid", String(Boolean(message)));
    const error = form.querySelector<HTMLElement>(`[data-error="${name}"]`);
    if (error) error.textContent = message;
  };
  const submit = async (event: SubmitEvent) => {
    event.preventDefault();
    if (sending) return;
    status.textContent = "";
    fields.forEach((name) => showError(name, ""));
    const name = field("from_name").value.trim();
    const email = field("reply_to").value.trim();
    const message = field("message").value.trim();
    if (name.length < 2 || name.length > 100)
      showError("from_name", "Please enter your name (2–100 characters).");
    if (!email || !field("reply_to").validity.valid)
      showError("reply_to", "Please enter a valid email address.");
    if (message.length < 10 || message.length > 5000)
      showError(
        "message",
        "Please write a message between 10 and 5,000 characters.",
      );
    const invalid = form.querySelector<HTMLElement>('[aria-invalid="true"]');
    if (invalid) {
      status.textContent = "Please check the highlighted fields.";
      invalid.focus();
      return;
    }
    if (field("website").value) {
      status.textContent =
        "Unable to send this message. Please use the email link instead.";
      return;
    }
    if (Date.now() < nextAllowed) {
      status.textContent =
        "Please wait a moment before sending another message.";
      return;
    }
    sending = true;
    button.disabled = true;
    form.setAttribute("aria-busy", "true");
    status.textContent = "Sending your message…";
    request = new AbortController();
    const timeout = window.setTimeout(() => request?.abort(), 15000);
    try {
      const response = await fetch(
        "https://api.emailjs.com/api/v1.0/email/send",
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          signal: request.signal,
          body: JSON.stringify({
            service_id: settings.service,
            template_id: settings.template,
            user_id: settings.publicKey,
            template_params: {
              from_name: name,
              reply_to: email,
              subject: `Message from ${name}`,
              message,
            },
          }),
        },
      );
      if (!response.ok)
        throw new Error(response.status === 429 ? "rate-limit" : "send-failed");
      form.reset();
      nextAllowed = Date.now() + 30000;
      status.textContent = "";
      merge.merged("Merged! Thanks for the message. I’ll reply by email.");
    } catch (error) {
      nextAllowed = Date.now() + 2000;
      status.textContent =
        error instanceof Error && error.message === "rate-limit"
          ? "The message service is busy. Please try again shortly, or use the email link."
          : "Your message could not be confirmed as sent. Your text is still here—please try again, or use the email link.";
    } finally {
      clearTimeout(timeout);
      sending = false;
      button.disabled = false;
      form.removeAttribute("aria-busy");
    }
  };
  form.addEventListener("submit", submit);
  return () => {
    request?.abort();
    merge.stop();
    form.removeEventListener("submit", submit);
  };
}
