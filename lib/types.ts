export type CourseKind = "course" | "tutorial";

export interface RawItem {
  id: string;
  title: string;
  url: string;
  source: string;
  kind: CourseKind;
  summary?: string;
  level?: string;
  duration?: string;
  popularity?: number;
  publishedAt?: number;
}

export interface Pick extends RawItem {
  score: number;
  why: string;
  whyBy: "llm" | "template";
}
