import type { Section } from "../api/types";
import type { IconName } from "../components/Icon";

/** Every placement section the database accepts, with its suggested starter topics. */
export interface SectionDef { id: Section; name: string; icon: IconName; topics: string[]; starter?: boolean }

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

export const sectionById = (id: Section) => SECTIONS.find((s) => s.id === id)!;

/** A block is one card on the Placement page; "Software Basics" holds two sections. */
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
      { id: "basics", name: "Software Basics", icon: "code", sections: ["dsa", "core"] },
      ...(["fullstack", "backend", "frontend", "webdev", "devops", "system_design", "ai", "ml"] as Section[]).map(single),
    ],
  },
  { id: "other", name: "Other", blurb: "Aptitude and interviews", blocks: [single("aptitude"), single("interview")] },
];
