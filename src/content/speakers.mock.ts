import type { Speaker } from "./content";

export const speakerMock: Speaker[] = Array.from({ length: 6 }, (_, index) => {
  const number = String(index + 1).padStart(2, "0");
  const image = `<svg xmlns="http://www.w3.org/2000/svg" width="320" height="400" viewBox="0 0 320 400"><rect width="320" height="400" fill="#242225"/><path d="M0 325 145 28h175v295L180 400H0z" fill="#676568"/><path d="M112 400 275 64h45v336z" fill="#99979a"/><text x="24" y="365" font-family="monospace" font-size="23" fill="#edece7">MOCK / ${number}</text></svg>`;
  return {
    name: `MOCK SPEAKER ${number}`,
    slug: `mock-${number}`,
    role: "MOCK ROLE",
    org: "MOCK ORGANISATION",
    talk: "MOCK TALK TITLE",
    bio: "MOCK biography for checking the subject view.",
    photo: "data:image/svg+xml," + encodeURIComponent(image),
  };
});
