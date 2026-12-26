import { defineCollection, type SchemaContext } from "astro:content";
import { glob } from "astro/loaders";
import { z } from "astro/zod";

/** Left, top, width, and height, in the picture's own pixels. */
const box = z.tuple([z.number(), z.number(), z.number(), z.number()]);

const picture = ({ image }: SchemaContext) =>
  z.object({
    src: image(),
    alt: z.string(),
    /** What the line goes around. */
    mark: box.optional(),
    /** How far across the line leaves for the note, along something empty. */
    exit: z.number().optional(),
    /** The part phones show larger, when the picture is too small to read there. */
    near: box.optional(),
  });

const projects = defineCollection({
  loader: glob({
    pattern: "**/*.md",
    base: "./src/content/projects",
  }),

  schema: (context) =>
    z.object({
      title: z.string(),
      summary: z.string(),
      priority: z.number().int().positive(),
      technologies: z.array(z.string()).default([]),
      /** On my own, in a team, or at work. */
      role: z.string(),
      dates: z.string().optional(),
      cover: z.object({ src: context.image(), alt: z.string() }),
      /** The first one is the main button. */
      links: z
        .array(z.object({ label: z.string(), href: z.url() }))
        .default([]),
      screens: z
        .array(
          picture(context).extend({
            title: z.string().optional(),
            note: z.string().optional(),
            /** Shown on phones instead. */
            phone: picture(context).optional(),
          }),
        )
        .default([]),
      /** What it was and what it is, with the line from one to the next. */
      versions: z
        .array(
          z.object({
            title: z.string(),
            text: z.string(),
            src: context.image(),
            alt: z.string(),
          }),
        )
        .default([]),
      strengths: z
        .array(z.object({ title: z.string(), text: z.string() }))
        .default([]),
      limits: z.array(z.string()).default([]),
      publication: z.object({
        published: z.boolean().default(false),
      }),
    }),
});

export const collections = {
  projects,
};
