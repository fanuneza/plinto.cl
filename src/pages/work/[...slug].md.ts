import { getCollection } from "astro:content";
import { createMarkdownEndpoint } from "@jdevalk/astro-seo-graph";

export const getStaticPaths = async () => {
  const works = await getCollection("work");
  return works.flatMap((work) => {
    const slug = work.id.replace(/\.mdx$/, "");
    const slugs = [slug, ...work.data.legacySlugs];
    return slugs.map((pathSlug) => ({
      params: { slug: pathSlug },
    }));
  });
};

export const GET = createMarkdownEndpoint({
  entries: () => getCollection("work"),
  mapper: (work, slug) => {
    const canonicalSlug = work.id.replace(/\.mdx$/, "");
    const match = canonicalSlug === slug || work.data.legacySlugs.includes(slug);
    if (!match) return null;

    const { title, client, service, year, summary, seoDescription, brief, solution, deliverables } = work.data;

    // The MDX sources carry their content in frontmatter, not a prose body, so
    // compose a meaningful Markdown document from the structured fields. Only
    // title/canonical/description survive as YAML frontmatter (the renderer's
    // supported keys); everything else belongs in the body.
    const sections: string[] = [summary];
    if (brief) sections.push(`## El encargo\n\n${brief}`);
    if (solution) sections.push(`## La solución\n\n${solution}`);
    if (deliverables.length > 0) {
      sections.push(`## Entregables\n\n${deliverables.map((item) => `- ${item}`).join("\n")}`);
    }
    sections.push(`## Ficha\n\n- Cliente: ${client}\n- Servicio: ${service}\n- Año: ${year}`);

    return {
      frontmatter: {
        title,
        canonical: `https://plinto.cl/work/${canonicalSlug}/`,
        description: seoDescription,
      },
      body: sections.join("\n\n"),
    };
  },
});
