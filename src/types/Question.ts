export interface Question {
  id: number;
  topic: string;
  question: string;
  options: string[];
  correctAnswer: number; // Index of correct option
  explanation: string;
  difficulty: 'easy' | 'medium' | 'hard';
}

export interface UserAnswer {
  questionId: number;
  selectedAnswer: number;
  isCorrect: boolean;
  isBookmarked: boolean;
}

export interface ExamState {
  currentQuestionIndex: number;
  userAnswers: UserAnswer[];
  score: number;
  totalQuestions: number;
  startTime: Date | null;
  endTime: Date | null;
  mode: 'study' | 'exam';
  selectedTopics: string[];
}
