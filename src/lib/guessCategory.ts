/**
 * Guess a task's subject from its title, e.g. "Revision of DBMS" → Core CS Subjects.
 * Pure function: no network, no state. Returns null when nothing matches, so a task is
 * never silently filed under the wrong subject.
 */

interface Named { id: string; name: string }

// Keyed by the default category names (see DEFAULT_CATEGORIES). Order = tie-break priority:
// a concrete subject beats the generic "revision"/"mock" words.
const KEYWORDS: [string, string[]][] = [
  ["Core CS Subjects", [
    "core", "dbms", "database", "sql", "normalization", "normalisation", "transaction", "transactions", "acid",
    "os", "operating system", "operating systems", "process", "processes", "thread", "threads", "deadlock", "deadlocks",
    "scheduling", "paging", "memory management", "semaphore",
    "oop", "oops", "object oriented", "abstraction", "inheritance", "polymorphism", "encapsulation",
    "cn", "computer network", "computer networks", "networking", "osi", "tcp", "ip", "subnetting",
    "coa", "toc", "compiler", "compiler design", "digital logic",
  ]],
  ["Interview Preparation", [
    "interview", "interviews", "mock interview", "hr", "behavioural", "behavioral", "tell me about yourself",
    "system design", "star method",
  ]],
  ["Resume & Applications", [
    "resume", "cv", "linkedin", "apply", "applied", "application", "applications", "cover letter", "naukri", "referral", "referrals",
  ]],
  ["Aptitude & Logical Reasoning", [
    "aptitude", "quant", "quants", "quantitative", "reasoning", "logical", "puzzle", "puzzles", "percentage", "percentages",
    "probability", "permutation", "permutations", "time and work", "profit and loss", "ratio", "averages", "series",
  ]],
  ["Verbal Ability", [
    "verbal", "english", "grammar", "vocabulary", "reading comprehension", "rc", "synonyms", "antonyms", "sentence correction",
  ]],
  ["DSA / Problem Solving", [
    "dsa", "array", "arrays", "string", "strings", "linked list", "linked lists", "stack", "stacks", "queue", "queues",
    "tree", "trees", "bst", "graph", "graphs", "bfs", "dfs", "dp", "dynamic programming", "recursion", "backtracking",
    "binary search", "sorting", "heap", "heaps", "hashing", "hashmap", "greedy", "sliding window", "two pointer", "two pointers",
    "leetcode", "gfg", "codeforces", "codechef", "problem", "problems",
  ]],
  ["Programming / Development", [
    "project", "projects", "development", "web", "react", "node", "javascript", "js", "typescript", "python", "java",
    "c++", "api", "git", "github", "frontend", "backend", "html", "css", "django", "flask", "spring", "app",
  ]],
  ["Revision & Mock Tests", [
    "revision", "revise", "revising", "revison", "rivision", "mock", "mock test", "mock tests", "test", "tests", "practice test",
  ]],
];

const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const hasWord = (text: string, word: string) =>
  new RegExp(`(^|[^a-z0-9+])${escape(word)}(?=$|[^a-z0-9+])`).test(text);

export function guessCategory<T extends Named>(title: string, categories: T[]): T | null {
  const text = title.toLowerCase();
  if (!text.trim() || categories.length === 0) return null;

  // 1. The user's own category name written in the title wins (covers custom categories).
  const direct = categories.find((c) => c.name.trim().length > 2 && hasWord(text, c.name.trim().toLowerCase()));
  if (direct) return direct;

  // 2. Keyword score; ties go to the earlier (more specific) group.
  let best: T | null = null;
  let bestScore = 0;
  for (const [name, words] of KEYWORDS) {
    const cat = categories.find((c) => c.name.trim().toLowerCase() === name.toLowerCase());
    if (!cat) continue;
    const score = words.filter((w) => hasWord(text, w)).length;
    if (score > bestScore) { best = cat; bestScore = score; }
  }
  return best;
}
