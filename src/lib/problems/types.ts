export const CATEGORIES = {
  "web-and-storage": "Web & storage",
  "social-and-feeds": "Social & feeds",
  "messaging-and-realtime": "Messaging & real-time",
  "media-and-streaming": "Media & streaming",
  "geo-and-marketplace": "Geo & marketplace",
  infrastructure: "Infrastructure",
  "data-and-analytics": "Data & analytics",
  "booking-and-fintech": "Booking & fintech",
} as const;
export type Category = keyof typeof CATEGORIES;

export const DIFFICULTIES = ["easy", "medium", "hard"] as const;
export type Difficulty = (typeof DIFFICULTIES)[number];

export type Problem = {
  id: string;
  title: string;
  difficulty: Difficulty;
  category: Category;
  /** How the interviewer opens: 1–2 deliberately vague sentences. */
  prompt: string;
  functionalRequirements: string[];
  nonFunctionalRequirements: string[];
  scale: string[];
  outOfScope: string[];
  deepDives: string[];
  pitfalls: string[];
  resourceIds: string[];
};
