import { artwork } from "./content";

const roles = ["Curation", "Production", "Design", "Outreach", "Partnerships", "Operations"];

// Development-only QA roster. The site's existing portrait is a resolution target.
export function teamFixture(count: number) {
  return Array.from({ length: count }, (_, i) => ({
    name: "FIXTURE " + String(i + 1).padStart(2, "0"),
    role: roles[i % roles.length],
    photo: artwork.hero.portrait + "?cell=" + i,
  }));
}
