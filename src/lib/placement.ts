import type { Section } from "../api/types";
import type { IconName } from "../components/Icon";
import curriculum from "./curriculum.json";

export interface Module { title: string; topics: string[] }
interface CurriculumSection { id: string; title: string; description: string; modules: Module[] }
// curriculum.json ids → database section ids
const CURRICULUM_IDS: Record<string, Section> = {
  "web-development": "webdev", "frontend-development": "frontend", "backend-development": "backend",
  "system-design": "system_design", "artificial-intelligence": "ai", "machine-learning": "ml",
};
const CURRICULUM = new Map<Section, CurriculumSection>(
  (curriculum.sections as CurriculumSection[]).map((c) => [CURRICULUM_IDS[c.id], c]),
);

/** Every placement section the database accepts, with its suggested starter topics. */
export interface SectionDef {
  id: Section; name: string; icon: IconName; starter?: boolean;
  /** Suggested topics without modules (used where no curriculum exists). */
  topics: string[];
  /** Full module-by-module curriculum from curriculum.json, when there is one. */
  modules?: Module[];
  description?: string;
}

export const SECTIONS: SectionDef[] = [
  { id: "dsa", name: "DSA", icon: "code", starter: true,
    topics: ["Arrays", "Strings", "Linked Lists", "Stacks and Queues", "Binary Search", "Sorting", "Recursion", "Trees", "Graphs", "Dynamic Programming"] },
  { id: "core", name: "Core Subjects", icon: "monitor", starter: true,
    topics: ["DBMS", "Operating Systems", "Computer Networks", "OOP", "SQL"] },
  { id: "fullstack", name: "Full Stack", icon: "layers",
    topics: ["Build a full-stack project (e.g. MERN)", "Authentication and sessions", "Connecting frontend to an API", "Database design for an app", "Deploying a full-stack app"] },
  { id: "backend", name: "Backend", icon: "server",
    topics: ["Node.js and Express", "REST API design", "Authentication (JWT, sessions)", "SQL queries and indexes", "Caching (Redis)", "Error handling and logging"] },
  { id: "frontend", name: "Frontend", icon: "layout",
    topics: ["HTML and semantic markup", "CSS layouts (Flexbox, Grid)", "JavaScript fundamentals", "React basics and hooks", "Responsive design", "Accessibility basics"] },
  { id: "webdev", name: "Web Development", icon: "globe",
    topics: ["How the web works (HTTP, DNS)", "Browser rendering", "Web security basics (XSS, CSRF)", "Web performance", "Git and GitHub"] },
  { id: "devops", name: "DevOps", icon: "terminal",
    topics: ["Linux commands", "Docker", "CI/CD pipelines", "Cloud basics (AWS / GCP / Azure)", "Kubernetes basics", "Monitoring and logs"] },
  { id: "system_design", name: "System Design", icon: "network",
    topics: ["Scalability basics", "Load balancing", "Caching strategies", "Database replication and sharding", "Message queues", "Design a URL shortener"] },
  { id: "ai", name: "AI", icon: "sparkle",
    topics: ["How LLMs work (tokens, context, embeddings)", "Prompt engineering", "Using AI APIs", "Retrieval-augmented generation (RAG)", "AI agents and tool use", "Responsible AI and safety"] },
  { id: "ml", name: "Machine Learning", icon: "scatter",
    topics: ["Python, NumPy and Pandas", "Linear and logistic regression", "Decision trees and random forests", "Model evaluation (precision, recall, F1)", "Overfitting and regularisation", "Clustering (k-means)", "Neural network basics"] },
  { id: "aptitude", name: "Aptitude", icon: "calculator", starter: true,
    topics: ["Quantitative Aptitude", "Logical Reasoning", "Verbal Ability"] },
  { id: "interview", name: "Interview Preparation", icon: "users", starter: true,
    topics: ["Technical Interview Questions", "HR Questions", "Resume Preparation", "Project Explanation", "Mock Interviews"] },
];

// Attach the curriculum: its modules replace the short suggestion list for those sections.
for (const s of SECTIONS) {
  const c = CURRICULUM.get(s.id);
  if (c) { s.modules = c.modules; s.description = c.description; s.topics = c.modules.flatMap((m) => m.topics); }
}

/** Curriculum rows the user doesn't have yet (same module + same name, case-insensitive). */
export function missingCurriculum(def: SectionDef, have: { module: string; name: string }[]) {
  const key = (m: string, n: string) => `${m.trim().toLowerCase()}|${n.trim().toLowerCase()}`;
  const owned = new Set(have.map((t) => key(t.module, t.name)));
  const rows: { module: string; name: string; sort_order: number }[] = [];
  let order = 0;
  for (const m of def.modules ?? [{ title: "", topics: def.topics }])
    for (const name of m.topics) {
      if (!owned.has(key(m.title, name))) rows.push({ module: m.title, name, sort_order: order });
      order++;
    }
  return rows;
}

export const sectionById = (id: Section) => SECTIONS.find((s) => s.id === id)!;

/** A block is one card on the Placement page, holding one or more sections. */
export interface Block { id: string; name: string; icon: IconName; sections: Section[] }
export interface Group { id: string; name: string; blurb: string; blocks: Block[] }

const single = (id: Section): Block => {
  const s = sectionById(id);
  return { id, name: s.name, icon: s.icon, sections: [id] };
};

export const PLACEMENT_GROUPS: Group[] = [
  {
    id: "cse", name: "CSE", blurb: "Computer science and engineering",
    blocks: [
      single("dsa"),
      { id: "basics", name: "Software Basics", icon: "monitor", sections: ["core"] },
      ...(["fullstack", "backend", "frontend", "webdev", "devops", "system_design", "ai", "ml"] as Section[]).map(single),
    ],
  },
  { id: "other", name: "Other", blurb: "Aptitude and interviews", blocks: [single("aptitude"), single("interview")] },
];
