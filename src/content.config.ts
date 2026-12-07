import { defineCollection, reference } from 'astro:content';
import { glob } from 'astro/loaders';
import { z } from 'astro/zod';

const link = z.object({ label: z.string().min(3), href: z.string().url(), primary: z.boolean().default(false) });
const still = (image: any) => z.object({
  src: image(), alt: z.string().min(25), caption: z.string().min(10),
  kind: z.enum(['screenshot', 'render', 'design-preview', 'diagram']),
});

const projects = defineCollection({
  loader: glob({ base: './src/content/projects', pattern: '*.md' }),
  schema: ({ image }) => z.object({
    title: z.string(),
    order: z.number().int().min(1),
    featured: z.boolean(),
    visibility: z.enum(['public', 'private']),
    status: z.string().min(4),                 // truthful, e.g. "Released · v0.25.8"
    summary: z.string().min(20).max(180).optional(), // required for every entry except Gym Companion (see superRefine)
    facts: z.array(z.object({ label: z.string(), value: z.string() })).max(4).default([]),
    links: z.array(link).default([]),
    preview: z.discriminatedUnion('type', [
      z.object({ type: z.literal('shader'), poster: still(image) }),
      z.object({ type: z.literal('still'), image: still(image) }),
      z.object({ type: z.literal('transcript'), caption: z.string(), user: z.string(), coach: z.string(), result: z.string() }),
      z.object({ type: z.literal('none') }),
    ]),
    gallery: z.array(still(image)).max(2).default([]),
    source: z.object({ repo: z.string().regex(/^dontcallmejames\/[\w.-]+$/), commit: z.string().length(40) }).optional(),
    evidence: z.array(z.string()).default([]), // repo-relative paths that back each fact (public repos only)
    related: z.array(reference('projects')).default([]),
    year: z.number().int().optional(),
  }).superRefine((p, ctx) => {
    if (p.visibility === 'private') {
      if (p.links.length) ctx.addIssue({ code: 'custom', message: 'private entries have no links' });
      if (p.source) ctx.addIssue({ code: 'custom', message: 'private entries have no source repo' });
      if (p.preview.type !== 'none') ctx.addIssue({ code: 'custom', message: 'private media not cleared for v1' });
      if (p.featured) ctx.addIssue({ code: 'custom', message: 'private entries are not featured' });
    }
    if (!p.summary && p.title !== 'Gym Companion') ctx.addIssue({ code: 'custom', message: 'summary required' });
    if (p.featured && (p.preview.type === 'none' || !p.source)) ctx.addIssue({ code: 'custom', message: 'featured needs preview + source' });
    if (p.links.some(l => /\/releases\/tag\//.test(l.href) && /atlas-1/.test(l.href))) ctx.addIssue({ code: 'custom', message: 'no Atlas release links' });
  }),
});
export const collections = { projects };
