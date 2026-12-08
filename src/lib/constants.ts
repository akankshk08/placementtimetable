import type { Priority, Section } from "../api/types";
import type { IconName } from "../components/Icon";

// Colors: dataviz reference categorical palette (light-mode steps), validated
// in this order for adjacent-pair colour-blind separation on light surfaces.
// Each dot is always shown next to its subject name, so identity never relies on colour alone.
export const DEFAULT_CATEGORIES = [
  { name: "DSA / Problem Solving", color: "#257de0" },
  { name: "Core CS Subjects", color: "#f47230" },
  { name: "Programming / Development", color: "#00b894" },
  { name: "Aptitude & Logical Reasoning", color: "#f2a600" },
  { name: "Verbal Ability", color: "#ee7fac" },
  { name: "Interview Preparation", color: "#008a17" },
  { name: "Resume & Applications", color: "#6a4ce2" },
  { name: "Revision & Mock Tests", color: "#ec4647" },
];

export const SECTIONS: { id: Section; name: string; icon: IconName; topics: string[] }[] = [
  {
    id: "dsa",
    name: "DSA",
    icon: "code",
    topics: ["Arrays", "Strings", "Linked Lists", "Stacks and Queues", "Binary Search", "Sorting", "Recursion", "Trees", "Graphs", "Dynamic Programming"],
  },
  { id: "core", name: "Core Subjects", icon: "monitor", topics: ["DBMS", "Operating Systems", "Computer Networks", "OOP", "SQL"] },
  { id: "aptitude", name: "Aptitude", icon: "calculator", topics: ["Quantitative Aptitude", "Logical Reasoning", "Verbal Ability"] },
  {
    id: "interview",
    name: "Interview Preparation",
    icon: "users",
    topics: ["Technical Interview Questions", "HR Questions", "Resume Preparation", "Project Explanation", "Mock Interviews"],
  },
];

export const PRIORITIES: { id: Priority; label: string }[] = [
  { id: "high", label: "High" },
  { id: "medium", label: "Medium" },
  { id: "low", label: "Low" },
];

export const QUOTES = [
  "You don't have to be perfect. You just have to show up.",
  "Your competition is preparing. Are you?",
  "One focused hour is better than five distracted hours.",
  "You have 30 days. Make them count.",
  "Discipline is choosing what you want most over what you want now.",
  "Small progress every day adds up to big results.",
  "The offer letter is earned in the hours nobody sees.",
  "Don't count the days. Make the days count.",
  "Start before you feel ready.",
  "Your future self is watching. Make them proud.",
  "Consistency beats intensity.",
  "Every problem you solve today is one less surprise in the interview.",
  "Hard days build strong candidates.",
  "Progress, not perfection.",
  "Comebacks are built one focused session at a time.",
  "The best time to start was yesterday. The next best is right now.",
  "Plan less. Execute more.",
  "You are one good month away from a different future.",
  "Done is better than perfect.",
  "Motivation gets you started. Habit keeps you going.",
  "Focus on the next task, not the whole mountain.",
  "Push yourself, because no one else is going to do it for you.",
  "Be stronger than your excuses.",
  "Success is the sum of small efforts repeated daily.",
  "Today's effort is tomorrow's confidence.",
  "Show up even when it's hard. Especially when it's hard.",
  "Recruiters don't see your plans. They see your skills.",
  "Win the morning, win the day.",
  "The pain of discipline weighs ounces; regret weighs tons.",
  "30 days ago, you decided to change. Finish strong.",
];

export const FIRM_MESSAGES = [
  "You planned this. You missed this. Tomorrow is your chance to fix it.",
  "Stop planning. Start executing.",
  "Your placement season won't wait for you.",
];

export const FINAL_MESSAGE =
  "30 days ago, you decided to change. Today, look at what you have achieved.";

export function quoteForDay(n: number): string {
  return QUOTES[((Math.max(1, n) - 1) % QUOTES.length + QUOTES.length) % QUOTES.length];
}
