export type Language = "de" | "en";
export type Difficulty = "standard" | "strict";

export interface InterviewSetup {
  jobDescription: string;
  language: Language;
  difficulty: Difficulty;
}

export interface StartInterviewResponse {
  livekit_url: string;
  token: string;
  room_name: string;
  participant_identity: string;
  agent_name: string;
}

export interface TranscriptEntry {
  id: string;
  role: "candidate" | "interviewer";
  text: string;
  timestamp: string;
}

export interface FeedbackReport {
  score: number;
  verdict: string;
  summary: string;
  strengths: string[];
  gaps: string[];
  recommendations: string[];
  spoken_closing: string;
  language: Language;
  difficulty: Difficulty;
  evaluated_at: string;
}

export interface InterviewResult {
  feedback: FeedbackReport | null;
  transcript: TranscriptEntry[];
  durationSeconds: number;
}
