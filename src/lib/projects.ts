import { getCollection, type CollectionEntry } from 'astro:content';

export type ProjectEntry = CollectionEntry<'projects'>;

const byOrder = (a: ProjectEntry, b: ProjectEntry) => a.data.order - b.data.order;

/** The six featured projects, in station order (order 1..6). */
export async function getFeatured(): Promise<ProjectEntry[]> {
  return (await getCollection('projects', (e) => e.data.featured)).sort(byOrder);
}

/** All twelve projects: featured first, then the compact entries, by `order`. */
export async function getAll(): Promise<ProjectEntry[]> {
  return (await getCollection('projects')).sort(byOrder);
}

/** Detail-page path for a featured entry (pass through withBase() before use). */
export function detailPath(entry: ProjectEntry): string {
  return `/projects/${entry.id}/`;
}
