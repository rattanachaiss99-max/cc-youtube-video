import fs from "fs";
import path from "path";
import { parseMarkdownScript } from "./ttsEngine";
import type { GameProject, GameScript, GlossaryTerm } from "./types";

function titleCaseSlug(slug: string): string {
  return slug
    .split("-")
    .filter(Boolean)
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(" ");
}

export function loadStudioProjects(): GameProject[] {
  const gamesRoot = path.join(process.cwd(), "games");
  if (!fs.existsSync(gamesRoot)) {
    return [];
  }

  const dirs = fs
    .readdirSync(gamesRoot, { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .map((entry) => entry.name)
    .sort();

  const projects: GameProject[] = [];

  for (const slug of dirs) {
    const gameDir = path.join(gamesRoot, slug);
    const profilePath = path.join(gameDir, "game-profile.md");
    const factsPath = path.join(gameDir, "facts.md");
    const glossaryPath = path.join(gameDir, "glossary.json");
    const scriptsDir = path.join(gameDir, "scripts");

    const profileMarkdown = fs.existsSync(profilePath)
      ? fs.readFileSync(profilePath, "utf8")
      : "";
    const factsMarkdown = fs.existsSync(factsPath)
      ? fs.readFileSync(factsPath, "utf8")
      : "";

    let name = titleCaseSlug(slug);
    let subtitle = "Multi-Game Voiceover Project";
    const nameMatch = profileMarkdown.match(/\*\*Game Title:\*\*\s*(.+)$/m);
    if (nameMatch) name = nameMatch[1].trim();
    const genreMatch = profileMarkdown.match(/\*\*Genre:\*\*\s*(.+)$/m);
    if (genreMatch) subtitle = genreMatch[1].trim();

    let glossary: GlossaryTerm[] = [];
    if (fs.existsSync(glossaryPath)) {
      try {
        const parsed = JSON.parse(fs.readFileSync(glossaryPath, "utf8"));
        if (Array.isArray(parsed.terms)) {
          glossary = parsed.terms;
        }
      } catch {
        glossary = [];
      }
    }

    const scripts: GameScript[] = [];
    if (fs.existsSync(scriptsDir)) {
      const files = fs
        .readdirSync(scriptsDir)
        .filter((f) => f.endsWith(".md") && !f.includes("_draft"))
        .sort();

      for (const filename of files) {
        const md = fs.readFileSync(path.join(scriptsDir, filename), "utf8");
        const parsedScript = parseMarkdownScript(md, filename, slug);
        if (parsedScript.beats.length > 0) {
          scripts.push(parsedScript);
        }
      }
    }

    projects.push({
      slug,
      name,
      subtitle,
      profileMarkdown,
      factsMarkdown,
      glossary,
      scripts,
    });
  }

  return projects;
}
