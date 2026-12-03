import { artwork, TODO } from "./content";

// Development-only QA roster. The site's existing portrait is a resolution target.
export function teamFixture(count: number) {
  return Array.from({ length: count }, (_, i) => ({
    name: "FIXTURE " + String(i + 1).padStart(2, "0"),
    role: TODO,
    photo: artwork.hero.portrait + "?cell=" + i,
  }));
}
