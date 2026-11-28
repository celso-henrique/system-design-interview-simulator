export type ResourceType = "book" | "course" | "article" | "paper" | "repo";

export type Resource = {
  id: string;
  title: string;
  url: string;
  type: ResourceType;
  topics: string[];
};
