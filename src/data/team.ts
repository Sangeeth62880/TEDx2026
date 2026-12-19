export type Department = {
  id: string; name: string; order: number;
  /** Desktop: twentieths of the row it takes, and its tiles per line. Neighbours that add up to twenty share a row. */
  span: number; across: number;
};

export type TeamMember = {
  id: string;
  name: string;
  /** Exactly as published on the source page. */
  role: string;
  departmentId: string;
  /** `base` has `-tile-480` and `-tile-800` AVIF and WebP files (scripts/team-photos.mjs). Width and height are the original's. */
  photo?: { base: `/team/${string}`; width: number; height: number; original: string };
  photoAlt: string;
  /** CSS object-position that keeps the face inside the 4:5 tile. */
  focus?: string;
  linkedin?: `https://${string}`;
  order: number;
};

/** Every tunable of the Team page, its route transition and its copy. */
export const teamPage = {
  heading: "People behind Anomaly",
  index: "Departments",
  title: "Team | TEDxCUSAT",
  description: "The people behind TEDxCUSAT 2027: Anomaly.",
  signOff: (date: string) => `See you on ${date}.`,
  /** Tiles per line below 1024 px, tablet from 768 px. Above that each department sets its own. */
  columns: { tablet: 4, mobile: 2 },
  gapPx: 12,
  defaultFocus: "50% 20%",
  /** Header: the heading rises, then the count. */
  header: { riseMs: 400, risePx: 8, staggerMs: 80, countMs: 600 },
  /** Tiles resolve once per group: the diagonal step, each tile's fade and its starting scale. */
  tiles: { staggerMs: 40, fadeMs: 300, scaleFrom: .98, opacityFrom: .6 },
  hover: { ms: 300, dim: .7 },
  nav: { markMs: 300, scrollS: 1, activeAt: .35 },
} as const;

/**
 * The source page lists roles but no departments. Assigning each role to one of these is an editorial grouping:
 * change a member's `departmentId` to move them. Counts and group order follow from this file.
 */
export const departments: Department[] = [
  { id: "faculty", name: "Faculty Coordinators", order: 1, span: 4, across: 1 },
  { id: "organizers", name: "Organizers", order: 2, span: 8, across: 2 },
  { id: "curation", name: "Curation", order: 3, span: 8, across: 2 },
  { id: "tech", name: "Tech", order: 4, span: 20, across: 4 },
  { id: "design", name: "Design", order: 5, span: 5, across: 1 },
  { id: "marketing", name: "Marketing", order: 6, span: 15, across: 3 },
  { id: "operations", name: "Operations", order: 7, span: 15, across: 3 },
  { id: "sponsorship", name: "Sponsorship", order: 8, span: 5, across: 1 },
];

/** Names, roles and photos: https://tedxcusat.in/team (docs/DATA-REPORT.md). */
export const members: TeamMember[] = [
  { id: "sheena-k-m", name: "Sheena K M", role: "Staff Coordinator", departmentId: "faculty", order: 1, photo: { base: "/team/sheena-k-m", width: 1248, height: 1280, original: "Sheena.jpeg" }, photoAlt: "Sheena K M, Staff Coordinator" },
  { id: "deva-nandan-s", name: "Deva Nandan S", role: "Organizer", departmentId: "organizers", order: 1, photo: { base: "/team/deva-nandan-s", width: 1080, height: 1567, original: "Devan.jpeg" }, photoAlt: "Deva Nandan S, Organizer" },
  { id: "adithyan-pramod", name: "Adithyan Pramod", role: "Organizer", departmentId: "organizers", order: 2, photo: { base: "/team/adithyan-pramod", width: 1837, height: 2755, original: "Pramod.jpeg" }, photoAlt: "Adithyan Pramod, Organizer" },
  { id: "shazia-nanakkal", name: "Shazia Nanakkal", role: "Curation Lead", departmentId: "curation", order: 1, photo: { base: "/team/shazia-nanakkal", width: 834, height: 1421, original: "Shazia.jpeg" }, photoAlt: "Shazia Nanakkal, Curation Lead", focus: "50% 30%" },
  { id: "anagha", name: "Anagha", role: "Curation Lead", departmentId: "curation", order: 2, photo: { base: "/team/anagha", width: 781, height: 1042, original: "Anagha.jpeg" }, photoAlt: "Anagha, Curation Lead" },
  { id: "abdul-rayif", name: "Abdul Rayif", role: "Tech Lead", departmentId: "tech", order: 1, photo: { base: "/team/abdul-rayif", width: 1494, height: 1992, original: "Rayif.jpeg" }, photoAlt: "Abdul Rayif, Tech Lead" },
  { id: "arun-mathew-ajay", name: "Arun Mathew Ajay", role: "Developer", departmentId: "tech", order: 2, photo: { base: "/team/arun-mathew-ajay", width: 2257, height: 3009, original: "ArunM.jpeg" }, photoAlt: "Arun Mathew Ajay, Developer" },
  { id: "shreya-nithin", name: "Shreya Nithin", role: "Developer", departmentId: "tech", order: 3, photo: { base: "/team/shreya-nithin", width: 1401, height: 2049, original: "Shreya.jpeg" }, photoAlt: "Shreya Nithin, Developer" },
  { id: "sebin-thomas", name: "Sebin Thomas", role: "Developer", departmentId: "tech", order: 4, photo: { base: "/team/sebin-thomas", width: 3072, height: 4096, original: "Sebin.jpeg" }, photoAlt: "Sebin Thomas, Developer" },
  { id: "shiva-sajay", name: "Shiva Sajay", role: "Developer", departmentId: "tech", order: 5, photo: { base: "/team/shiva-sajay", width: 2115, height: 2665, original: "Shiva.jpeg" }, photoAlt: "Shiva Sajay, Developer" },
  { id: "josh-joseph", name: "Josh Joseph", role: "Developer", departmentId: "tech", order: 6, photo: { base: "/team/josh-joseph", width: 1840, height: 4096, original: "Josh.jpeg" }, photoAlt: "Josh Joseph, Developer" },
  { id: "adithya-menon", name: "Adithya Menon", role: "Developer", departmentId: "tech", order: 7, photo: { base: "/team/adithya-menon", width: 4000, height: 6000, original: "Adithya.jpeg" }, photoAlt: "Adithya Menon, Developer" },
  { id: "akshay-sunil", name: "Akshay Sunil", role: "Developer", departmentId: "tech", order: 8, photo: { base: "/team/akshay-sunil", width: 1887, height: 2432, original: "Java.jpg" }, photoAlt: "Akshay Sunil, Developer" },
  { id: "akarsh-balachandran", name: "Akarsh Balachandran", role: "Designer", departmentId: "design", order: 1, photo: { base: "/team/akarsh-balachandran", width: 1600, height: 1202, original: "Akarsh.jpeg" }, photoAlt: "Akarsh Balachandran, Designer" },
  { id: "suraj-sunil", name: "Suraj Sunil", role: "Designer", departmentId: "design", order: 2, photo: { base: "/team/suraj-sunil", width: 965, height: 1292, original: "Suraj.png" }, photoAlt: "Suraj Sunil, Designer" },
  { id: "dhaliya-noushad", name: "Dhaliya Noushad", role: "Outreach Lead", departmentId: "marketing", order: 1, photo: { base: "/team/dhaliya-noushad", width: 1424, height: 1899, original: "Dhaliya.jpeg" }, photoAlt: "Dhaliya Noushad, Outreach Lead" },
  { id: "riya-fathima", name: "Riya Fathima", role: "Outreach Lead", departmentId: "marketing", order: 2, photo: { base: "/team/riya-fathima", width: 2550, height: 3368, original: "Riya.jpeg" }, photoAlt: "Riya Fathima, Outreach Lead" },
  { id: "theja-lakshmi", name: "Theja Lakshmi", role: "Media Lead", departmentId: "marketing", order: 3, photo: { base: "/team/theja-lakshmi", width: 2728, height: 3637, original: "Theja.jpeg" }, photoAlt: "Theja Lakshmi, Media Lead" },
  { id: "gopikrishnan-p-r", name: "Gopikrishnan P R", role: "Media Lead", departmentId: "marketing", order: 4, photo: { base: "/team/gopikrishnan-p-r", width: 2610, height: 2610, original: "Gopi.png" }, photoAlt: "Gopikrishnan P R, Media Lead" },
  { id: "arjun", name: "Arjun", role: "Content Lead", departmentId: "marketing", order: 5, photo: { base: "/team/arjun", width: 1201, height: 1148, original: "Arjun.jpg" }, photoAlt: "Arjun, Content Lead" },
  { id: "kevin-jose-edacheril", name: "Kevin Jose Edacheril", role: "Treasurer", departmentId: "operations", order: 1, photo: { base: "/team/kevin-jose-edacheril", width: 640, height: 641, original: "Kevin.jpeg" }, photoAlt: "Kevin Jose Edacheril, Treasurer", focus: "50% 10%" },
  { id: "jenoo-liju", name: "Jenoo Liju", role: "Production Lead", departmentId: "operations", order: 2, photo: { base: "/team/jenoo-liju", width: 1888, height: 2517, original: "Jenoo.jpeg" }, photoAlt: "Jenoo Liju, Production Lead" },
  { id: "akshay-s", name: "Akshay S", role: "Production Lead", departmentId: "operations", order: 3, photo: { base: "/team/akshay-s", width: 2997, height: 5328, original: "Akshay.jpeg" }, photoAlt: "Akshay S, Production Lead" },
  { id: "athira", name: "Athira", role: "Ambience Lead", departmentId: "operations", order: 4, photo: { base: "/team/athira", width: 1974, height: 2102, original: "Athira.jpeg" }, photoAlt: "Athira, Ambience Lead" },
  { id: "asiya-fyroos", name: "Asiya Fyroos", role: "Ambience Lead", departmentId: "operations", order: 5, photo: { base: "/team/asiya-fyroos", width: 1593, height: 2833, original: "Asiya.jpeg" }, photoAlt: "Asiya Fyroos, Ambience Lead" },
  { id: "shanif-k-v", name: "Shanif K V", role: "Ambience Lead", departmentId: "operations", order: 6, photo: { base: "/team/shanif-k-v", width: 2591, height: 3455, original: "Shanif.jpeg" }, photoAlt: "Shanif K V, Ambience Lead" },
  { id: "durga-sumesh", name: "Durga Sumesh", role: "Sponsorship Lead", departmentId: "sponsorship", order: 1, photo: { base: "/team/durga-sumesh", width: 3000, height: 3737, original: "Durga.jpeg" }, photoAlt: "Durga Sumesh, Sponsorship Lead" },
  { id: "sanjeev-shankar", name: "Sanjeev Shankar", role: "Sponsorship Lead", departmentId: "sponsorship", order: 2, photo: { base: "/team/sanjeev-shankar", width: 2591, height: 3455, original: "Sanjeev.jpg" }, photoAlt: "Sanjeev Shankar, Sponsorship Lead" },
];

function validate() {
  const known = new Set(departments.map(department => department.id));
  for (const { id, photo, role, departmentId } of members) {
    if (!photo) console.warn(`[team] ${id} has no photo`);
    if (!role.trim()) console.warn(`[team] ${id} has no role`);
    if (!known.has(departmentId)) console.warn(`[team] ${id} has an unknown departmentId: ${departmentId}`);
  }
}
validate();

const byOrder = (a: { order: number }, b: { order: number }) => a.order - b.order;

/** Departments with people in them, in order. Anyone with an unknown department still appears, in a last group. */
export const teamGroups = [
  ...[...departments].sort(byOrder).map(department => ({
    ...department, members: members.filter(member => member.departmentId === department.id).sort(byOrder),
  })),
  { id: "others", name: "Others", order: Infinity, span: 20, across: 5, members: members.filter(member => !departments.some(({ id }) => id === member.departmentId)) },
].filter(group => group.members.length > 0);
