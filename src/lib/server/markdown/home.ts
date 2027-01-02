import { AUTHOR_NAME, AUTHOR_TAGLINE, SITE_URL, SITE_WORKS, SOCIAL_LINKS } from '@/lib/siteMetadata'

const workItemsMarkdown = SITE_WORKS.map((work) => `- ${work.title} (${work.year})`).join('\n')

export const homeMarkdown = `# ${AUTHOR_NAME} — Portfolio

> ${AUTHOR_TAGLINE}

## About

Full-stack engineer focused on building high-performance web applications and AI-powered products with React, Astro, TypeScript, and Cloudflare. Previously in apparel retail; now building software in Tokyo.

Driving AI-agentic coding and workflow automation with Claude Code, Codex, GrokBot, T3 Code, Devin, and MCP — bridging fast product execution with automated workflows.

- **Location**: Tokyo, Japan
- **Specialisation**: Full-stack web development, AI apps & automated workflows
- **GitHub**: ${SOCIAL_LINKS.github}
- **LinkedIn**: ${SOCIAL_LINKS.linkedin}
- **Email**: ${SOCIAL_LINKS.email}
- **Contact**: [Contact form](${SITE_URL}/contact/)

## Work

Things I have worked on, most recent first:

${workItemsMarkdown}

## Skills

- React / Next.js / Astro
- TypeScript / JavaScript
- Tailwind CSS
- Cloudflare (Workers / Edge)
- AI agents & coding workflows (Claude Code, Codex, GrokBot, T3 Code, Devin, MCP)

## Articles

Blog articles written by ${AUTHOR_NAME} are published on this site and fetched from microCMS.
Browse all articles at [${SITE_URL.replace('https://', '')}/article/page/1/](${SITE_URL}/article/page/1/).

## API & Discovery

- API catalog: [/.well-known/api-catalog](${SITE_URL}/.well-known/api-catalog)
- Agent skills index: [/.well-known/agent-skills/index.json](${SITE_URL}/.well-known/agent-skills/index.json)
- Sitemap: [/sitemap.xml](${SITE_URL}/sitemap.xml)
`
