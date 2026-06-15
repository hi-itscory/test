export type Suggestion = {
  trigger: (answer: string) => boolean;
  message: string;
};

export type PlanQuestion = {
  id: string;
  section: string;
  title: string;
  prompt: string;
  placeholder?: string;
  multiline?: boolean;
  suggestions?: Suggestion[];
};

export type Answers = Record<string, string>;

export type DismissedSuggestions = Record<string, string[]>;
