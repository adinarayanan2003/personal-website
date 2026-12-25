import type { Focus } from "@/components/pixel/PixelScene";
import type { GameName } from "@/lib/games";
import type { SceneName } from "@/lib/scenes";

/** One step of a project's deep dive: a short heading, a sentence, and the part of the diagram to light. */
export type DiveStep = { title: string; text: string; focus: Focus | null };

export type Project = {
  slug: string;
  title: string;
  /** Short context label, shown in mono caps. */
  label: string;
  summary: string;
  /** A measured result, if there is one. */
  outcome?: string;
  tech: string[];
  /** The live pixel diagram that illustrates the project. */
  scene: SceneName;
  /** What the diagram shows, for screen readers. */
  sceneLabel: string;
  /** What the pointer does in the diagram. */
  hint?: string;
  href?: string;
  /** Deep dive at /work/[slug]: the diagram plays step by step as these scroll past. */
  dive?: DiveStep[];
  /** Optional longer write-up shown after the steps, one paragraph per entry. */
  story?: string[];
  /** A playable version of the diagram (see lib/games). */
  game?: GameName;
};

export type Era = {
  id: string;
  title: string;
  /** Label for narrow screens. */
  short: string;
  kicker: string;
  years: string;
  /** Start and end as decimal years, for the era map. `to: null` means it's still going. */
  from: number;
  to: number | null;
  /** Row on the era map: 0 for places, 1 for things built alongside them. */
  lane: 0 | 1;
  tone: "neutral" | "teal-dim" | "teal" | "warm";
  body: string;
  href?: string;
  /** Show the body (and the band's name on the map) as redacted text. */
  redacted?: boolean;
};

export type OffClock = {
  id: string;
  title: string;
  status: string;
  scene: SceneName;
  sceneLabel: string;
  hint?: string;
};

export const site = {
  name: "Adi Narayanan",
  fullName: "Adi Narayanan Koroth",
  /** One entry per line on the hero and the OG image. */
  headline: ["Adi Narayanan.", "Founder and engineer."],
  intro:
    "I'm working on a new startup, still in stealth. Before this I founded Owly and spent two years at Oracle on database internals and AI agents.",
  description:
    "Founder and engineer in Bengaluru, now building a startup in stealth. Previously founded Owly (AI video for ad campaigns) and spent two years at Oracle on database internals and AI agents.",
  location: "Bengaluru, India",
  timeZone: "Asia/Kolkata",
  email: "adinarayanan2003@gmail.com",
  url:
    process.env.NEXT_PUBLIC_SITE_URL ??
    (process.env.VERCEL_PROJECT_PRODUCTION_URL
      ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`
      : "https://personal-website-adi-narayanans-projects.vercel.app"),
  social: {
    github: { label: "GitHub", handle: "adinarayanan2003", href: "https://github.com/adinarayanan2003" },
    linkedin: {
      label: "LinkedIn",
      handle: "adi-narayanan-koroth",
      href: "https://www.linkedin.com/in/adi-narayanan-koroth-512401160/",
    },
    x: { label: "X", handle: "@adi_naraynan", href: "https://x.com/adi_naraynan" },
  },
} as const;

const OWLY_HREF = "https://www.owly.studio/";
const OWLY_TECH = ["LangGraph", "ComfyUI", "LoRA", "React", "FFmpeg"];
const OWLY_LABEL =
  "Animated diagram: a one-line brief turns into four storyboard frames, which render into a video and get published.";
const SUBCOMPIQ_LABEL =
  "Animated diagram: a new bug enters a graph of past bugs and components, and a query walks the graph to the predicted sub-component.";
const DIAG_LABEL =
  "Animated diagram: log lines stream past a scanner, errors are pulled out by the first layer and routed to components by the second.";
const VIDEO_LABEL =
  "Animated diagram: an agent issues edit commands and a video timeline trims, cuts, adds a title, changes color and exports.";
const EXPOS_LABEL =
  "Animated diagram: a page table maps virtual pages to physical memory frames, with page faults filling free frames.";

/** Slugs of the projects shown in the hero carousel, in order. */
const FEATURED = ["subcompiq", "agentic-video-editor", "diag-ai", "owly"];

export const projects: Project[] = [
  {
    slug: "owly",
    dive: [
      { title: "Ideation", text: "Research the audience and reverse engineer ads that already work.", focus: [0.04, 0, 0.92, 0.3] },
      { title: "Creation", text: "Storyboards, moodboards, videos and static posts from one brief.", focus: [0, 0.18, 1, 0.66] },
      {
        title: "AI editor",
        text: "Ask for motion graphics, trims, color grading or B-roll in plain words.",
        focus: [0.22, 0.18, 0.56, 0.66],
      },
      {
        title: "Publish and learn",
        text: "Ship the ads, see what worked, feed it into the next campaign.",
        focus: [0, 0.74, 1, 0.26],
      },
    ],
    title: "Owly",
    label: "Founder · 2025 – 2026",
    summary:
      "AI workflows that take an ad campaign from a single brief to storyboards, video ads and social posts.",
    tech: OWLY_TECH,
    scene: "owly",
    sceneLabel: OWLY_LABEL,
    hint: "Hover a frame",
    href: OWLY_HREF,
  },
  {
    slug: "agentic-video-editor",
    dive: [
      { title: "A service", text: "The editor runs as an MCP service over HTTP.", focus: [0, 0, 0.62, 0.6] },
      {
        title: "Commands",
        text: "An agent sends commands like trim, cut, add a title or change the color.",
        focus: [0.6, 0, 0.4, 0.62],
      },
      { title: "The cut", text: "Each command lands on the timeline, then the cut exports.", focus: [0, 0.6, 1, 0.4] },
    ],
    title: "Agentic Video Editor",
    label: "AI video · MCP",
    summary: "An open-source video editor turned into an agent service, so video can be edited with plain-language commands.",
    tech: ["MCP", "HTTP", "Python"],
    scene: "video",
    sceneLabel: VIDEO_LABEL,
    hint: "Move across to scrub",
  },
  {
    slug: "subcompiq",
    dive: [
      { title: "A bug arrives", text: "A new bug comes in and the agents read it.", focus: [0, 0.28, 0.3, 0.5] },
      {
        title: "Walking the graph",
        text: "They walk a graph of past bugs and components to find related cases.",
        focus: [0.2, 0.08, 0.78, 0.86],
      },
      { title: "Routed", text: "The bug lands on the sub-component most likely to own it.", focus: [0.54, 0.1, 0.44, 0.82] },
    ],
    title: "SubcompIQ",
    label: "Oracle · AI agents",
    summary: "A multi-agent system with Graph RAG that predicts a bug's problem type and the sub-component it belongs to.",
    outcome: "30% less triage time",
    tech: ["LangChain", "Graph RAG", "Python"],
    scene: "subcompiq",
    sceneLabel: SUBCOMPIQ_LABEL,
    hint: "Hover a node",
  },
  {
    slug: "diag-ai",
    dive: [
      { title: "Logs in", text: "Logs from a failing run stream through the first layer.", focus: [0, 0.04, 0.5, 0.96] },
      { title: "Errors out", text: "It pulls out the key errors and drops the noise.", focus: [0.5, 0, 0.26, 0.8] },
      { title: "Components found", text: "The second layer works out which components are involved.", focus: [0.76, 0, 0.24, 0.78] },
    ],
    title: "DIAG AI",
    label: "Oracle · AI agents",
    summary: "Layered agents that automate bug analysis, so an engineer starts from the errors that matter.",
    tech: ["LangGraph", "Python", "Oracle DB"],
    scene: "diag",
    sceneLabel: DIAG_LABEL,
    hint: "Hover the logs to pause",
  },
  {
    slug: "expos",
    game: "expos",
    dive: [
      { title: "From scratch", text: "A kernel, a BIOS and user programs for the XSM machine.", focus: null },
      { title: "Virtual memory", text: "Every process runs in virtual memory with its own page table.", focus: [0, 0, 0.38, 1] },
      {
        title: "Page faults",
        text: "A miss raises a page fault, a free frame is found and the table updated.",
        focus: [0.36, 0, 0.64, 1],
      },
    ],
    title: "Project eXPOS",
    label: "Systems · NIT Calicut",
    summary: "An experimental operating system written from scratch for the XSM machine.",
    tech: ["SPL", "ExpL", "XSM"],
    scene: "expos",
    sceneLabel: EXPOS_LABEL,
    hint: "Hover a memory frame",
  },
];

export const featured: Project[] = FEATURED.flatMap((slug) => projects.find((p) => p.slug === slug) ?? []);

export const moreProjects: Project[] = [
  {
    slug: "genparse-ai",
    title: "GenParse AI",
    label: "Oracle",
    summary: "An LLM coding agent for my team at Oracle.",
    outcome: "80% productivity gain",
    tech: ["LLMs", "Python"],
    scene: "genparse",
    sceneLabel: "Animated diagram: an agent reads code line by line, builds a syntax tree and writes a patch.",
  },
  {
    slug: "dns-resolver",
    game: "dns",
    title: "Recursive DNS Resolver",
    label: "Systems",
    summary: "A DNS server that walks the full resolution chain, with caching, CNAME chaining and TCP fallback.",
    tech: ["Python", "UDP/TCP"],
    scene: "dns",
    sceneLabel: "Animated diagram: a resolver queries the root, TLD and authoritative servers in turn, with cache hits and a TCP retry.",
  },
  {
    slug: "sarcophagus",
    game: "sarcophagus",
    title: "Sarcophagus",
    label: "Protocol",
    summary: "Core developer on a decentralized dead man's switch.",
    tech: ["Ethereum", "Arweave"],
    scene: "sarcophagus",
    sceneLabel: "Animated diagram: heartbeats keep a vault sealed; when they stop, a timer runs out and the vault releases its contents.",
    hint: "Keep moving to stay alive",
  },
];

/** The big chapters, in order. Overlaps are real: the DAO ran through college, Owly started during Oracle. */
export const eras: Era[] = [
  {
    id: "nitc",
    title: "NIT Calicut",
    short: "NITC",
    kicker: "College",
    years: "2020 – 2024",
    from: 2020.92,
    to: 2024.37,
    lane: 0,
    tone: "neutral",
    body: "Computer science. Wrote an operating system from scratch for the XSM machine.",
  },
  {
    id: "dao",
    title: "Sarcophagus DAO",
    short: "DAO",
    kicker: "Web3",
    years: "2021 – 2023",
    from: 2021.92,
    to: 2023.2,
    lane: 1,
    tone: "teal-dim",
    body: "Core developer on a decentralized dead man's switch, on Ethereum and Arweave, while still in college.",
  },
  {
    id: "oracle",
    title: "Oracle",
    short: "ORACLE",
    kicker: "Big tech",
    years: "2024 – 2026",
    from: 2024.42,
    to: 2026.8,
    lane: 0,
    tone: "teal",
    body: "Database internals and AI agents that triage database bugs. Promoted from MTS-1 to MTS-2.",
  },
  {
    id: "owly",
    title: "Owly",
    short: "OWLY",
    kicker: "Founder",
    years: "2025 – 2026",
    from: 2025.0,
    to: 2026.85,
    lane: 1,
    tone: "warm",
    body: "My first startup. AI video for ad campaigns.",
    href: OWLY_HREF,
  },
  {
    id: "stealth",
    title: "Stealth startup",
    short: "STEALTH",
    kicker: "Founder",
    years: "2026 – Now",
    from: 2026.86,
    to: null,
    lane: 0,
    tone: "neutral",
    body: "Something new, still under wraps. More when it's ready.",
    redacted: true,
  },
];

export const offClock: OffClock[] = [
  {
    id: "trading",
    title: "Attention trading",
    status: "Past",
    scene: "trading",
    sceneLabel: "Animated pixel chart: candles scroll across an attention index, with a crosshair on hover.",
    hint: "Hover the chart",
  },
  {
    id: "fitness",
    title: "Gym and running",
    status: "Ongoing",
    scene: "fitness",
    sceneLabel: "Animated pixel figure that switches between running on a track and a barbell squat.",
    hint: "Hover to sprint",
  },
  {
    id: "dj",
    title: "DJing",
    status: "Sometimes",
    scene: "dj",
    sceneLabel: "Animated pixel DJ setup: two spinning records, a mixer with bouncing levels and a scrolling waveform.",
    hint: "Move to ride the crossfader",
  },
];

export const about =
  "I started in systems: an operating system in college, then database internals at Oracle. The agents came next, and Owly is where the agent work and the video work came together.";

export const stack: { group: string; items: string[] }[] = [
  { group: "Languages", items: ["Python", "C++", "C", "SQL", "TypeScript", "JavaScript"] },
  { group: "AI and ML", items: ["LangGraph", "LangChain", "ComfyUI", "LoRA", "FAISS", "YOLO", "U-Net"] },
  { group: "Systems", items: ["Oracle DB", "Docker", "Podman", "AWS", "RunPod"] },
  { group: "Web", items: ["React", "Next.js", "Node.js"] },
];

/** Sections of the page, for the rail on the right edge. */
export const sections = [
  { href: "#top", label: "Intro" },
  { href: "#work", label: "Work" },
  { href: "#eras", label: "Timeline" },
  { href: "#about", label: "About" },
  { href: "#contact", label: "Contact" },
];
