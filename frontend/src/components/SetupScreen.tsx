import { Briefcase, Loader2, Mic, ShieldAlert, Sparkles } from "lucide-react";
import type { Difficulty, InterviewSetup, Language } from "../types";

interface SetupScreenProps {
  setup: InterviewSetup;
  onChange: (next: InterviewSetup) => void;
  onStart: () => void;
  isStarting: boolean;
  error: string | null;
}

const SAMPLE_JOB_POSTINGS: Record<Language, string> = {
  en: `Senior Full-Stack Engineer (React / Python)
We are looking for a Senior Full-Stack Engineer to build real-time AI web applications.

Key Responsibilities:
- Design and ship resilient React + TypeScript frontends and FastAPI microservices.
- Build low-latency streaming APIs, WebRTC/WebSocket integrations, and clean data models.
- Own reliability, automated testing, observability, and architecture reviews.

Requirements:
- 4+ years of production experience with TypeScript/React and Python.
- Strong track record debugging distributed systems and API performance bottlenecks.
- Clear communication with product, design, and engineering peers.`,
  de: `Senior Full-Stack Engineer (React / Python)
Wir suchen eine/n erfahrene/n Full-Stack Engineer für den Aufbau von Echtzeit-KI-Webanwendungen.

Deine Aufgaben:
- Entwicklung moderner React-/TypeScript-Frontends sowie skalierbarer FastAPI-Backends.
- Konzeption und Betrieb latenzarmer Streaming- und Echtzeit-Schnittstellen (WebRTC/WebSockets).
- Verantwortung für Code-Qualität, automatisierte Tests, Monitoring und Architekturentscheidungen.

Dein Profil:
- Mindestens 4 Jahre Praxiserfahrung mit TypeScript/React und Python im Produktivbetrieb.
- Sicherer Umgang mit Cloud-Infrastruktur, API-Design und Performance-Optimierung.
- Strukturierte, klare Kommunikation im cross-funktionalen Team.`,
};

export function SetupScreen({
  setup,
  onChange,
  onStart,
  isStarting,
  error,
}: SetupScreenProps) {
  const isGerman = setup.language === "de";
  const charCount = setup.jobDescription.trim().length;
  const canStart = charCount >= 20 && !isStarting;

  const setLanguage = (language: Language) => {
    onChange({ ...setup, language });
  };

  const setDifficulty = (difficulty: Difficulty) => {
    onChange({ ...setup, difficulty });
  };

  return (
    <div className="mx-auto flex min-h-screen w-full max-w-3xl flex-col justify-center px-4 py-10 sm:px-6">
      <div className="mb-8 text-center">
        <div className="mb-4 inline-flex items-center gap-2 rounded-full border border-indigo-500/30 bg-indigo-500/10 px-3.5 py-1 text-xs font-medium text-indigo-300">
          <Mic className="h-3.5 w-3.5" />
          LiveKit Agents • Voice Mock Interview Coach
        </div>
        <h1 className="text-3xl font-semibold tracking-tight text-white sm:text-4xl">
          {isGerman ? "Übe dein Vorstellungsgespräch per Stimme" : "Practice Your Next Interview Live"}
        </h1>
        <p className="mx-auto mt-3 max-w-xl text-sm text-slate-400 sm:text-base">
          {isGerman
            ? "Füge eine Stellenanzeige ein, führe ein realistisches Live-Gespräch mit einem KI-Hiring-Manager und erhalte eine strukturierte Auswertung."
            : "Paste any job posting, talk live with a voice-optimized hiring manager, and get structured feedback scored against the role."}
        </p>
      </div>

      <div className="rounded-2xl border border-slate-800 bg-slate-900/75 p-6 shadow-2xl shadow-black/40 backdrop-blur sm:p-8">
        <div className="mb-6">
          <div className="mb-2 flex items-center justify-between gap-3">
            <label
              htmlFor="job-description"
              className="flex items-center gap-2 text-sm font-medium text-slate-200"
            >
              <Briefcase className="h-4 w-4 text-indigo-400" />
              {isGerman ? "Stellenanzeige / Job Description" : "Job Posting / Description"}
            </label>
            <button
              type="button"
              onClick={() =>
                onChange({ ...setup, jobDescription: SAMPLE_JOB_POSTINGS[setup.language] })
              }
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700/80 bg-slate-800/70 px-2.5 py-1 text-xs font-medium text-slate-300 transition hover:border-indigo-500/50 hover:text-white"
            >
              <Sparkles className="h-3.5 w-3.5 text-indigo-400" />
              {isGerman ? "Beispiel einfügen" : "Load Sample"}
            </button>
          </div>

          <textarea
            id="job-description"
            rows={8}
            maxLength={8000}
            value={setup.jobDescription}
            onChange={(e) => onChange({ ...setup, jobDescription: e.target.value })}
            placeholder={
              isGerman
                ? "Füge hier die vollständige Stellenanzeige (Aufgaben, Anforderungen, Tech-Stack) ein..."
                : "Paste the target job posting (responsibilities, requirements, stack)..."
            }
            className="w-full resize-y rounded-xl border border-slate-700/80 bg-slate-950/90 px-4 py-3 text-sm leading-relaxed text-slate-100 placeholder-slate-500 outline-none transition focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20"
          />
          <div className="mt-1.5 flex items-center justify-between text-xs text-slate-500">
            <span>
              {charCount < 20
                ? isGerman
                  ? "Mindestens 20 Zeichen erforderlich"
                  : "Minimum 20 characters required"
                : isGerman
                  ? "Bereit für zugeschnittene Fragen"
                  : "Ready for tailored role questions"}
            </span>
            <span>{charCount} / 8000</span>
          </div>
        </div>

        <div className="mb-6 grid gap-5 sm:grid-cols-2">
          <div>
            <span className="mb-2 block text-sm font-medium text-slate-200">
              {isGerman ? "Gesprächssprache" : "Interview Language"}
            </span>
            <div className="grid grid-cols-2 gap-2 rounded-xl border border-slate-800 bg-slate-950/70 p-1">
              {(
                [
                  { value: "en", label: "English (EN)" },
                  { value: "de", label: "Deutsch (DE)" },
                ] as const
              ).map((option) => {
                const active = setup.language === option.value;
                return (
                  <button
                    key={option.value}
                    type="button"
                    onClick={() => setLanguage(option.value)}
                    className={`rounded-lg px-3 py-2 text-sm font-medium transition ${
                      active
                        ? "bg-indigo-600 text-white shadow-sm"
                        : "text-slate-400 hover:text-slate-200"
                    }`}
                  >
                    {option.label}
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <span className="mb-2 block text-sm font-medium text-slate-200">
              {isGerman ? "Schwierigkeitsgrad" : "Interviewer Style"}
            </span>
            <div className="grid grid-cols-2 gap-2 rounded-xl border border-slate-800 bg-slate-950/70 p-1">
              {(
                [
                  { value: "standard", label: "Standard" },
                  { value: "strict", label: isGerman ? "Strict (Hart)" : "Strict" },
                ] as const
              ).map((option) => {
                const active = setup.difficulty === option.value;
                return (
                  <button
                    key={option.value}
                    type="button"
                    onClick={() => setDifficulty(option.value)}
                    className={`rounded-lg px-3 py-2 text-sm font-medium transition ${
                      active
                        ? option.value === "strict"
                          ? "bg-rose-600 text-white shadow-sm"
                          : "bg-indigo-600 text-white shadow-sm"
                        : "text-slate-400 hover:text-slate-200"
                    }`}
                  >
                    {option.label}
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        <p className="mb-6 rounded-xl border border-slate-800/80 bg-slate-950/60 px-4 py-3 text-xs leading-relaxed text-slate-400">
          {setup.difficulty === "strict"
            ? isGerman
              ? "Strict-Modus: Bar-Raiser Hiring Manager — hakt konsequent bei vagen Antworten nach und fragt nach Zahlen, Trade-offs und Eigenanteil."
              : "Strict mode: Bar-raiser hiring manager who pushes past vague answers and probes for metrics, trade-offs, and direct ownership."
            : isGerman
              ? "Standard-Modus: Strukturierter, realistischer Hiring Manager mit gezielten Nachfragen zu Fach- und Verhaltenskompetenzen."
              : "Standard mode: Structured, realistic hiring manager balancing behavioral and role-specific questions with constructive follow-ups."}
        </p>

        {error && (
          <div className="mb-5 flex items-start gap-2.5 rounded-xl border border-rose-500/40 bg-rose-500/10 px-4 py-3 text-sm text-rose-200">
            <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-rose-400" />
            <span>{error}</span>
          </div>
        )}

        <button
          type="button"
          disabled={!canStart}
          onClick={onStart}
          className="flex w-full items-center justify-center gap-2.5 rounded-xl bg-indigo-600 px-5 py-3.5 text-sm font-semibold text-white shadow-lg shadow-indigo-950/50 transition hover:bg-indigo-500 disabled:cursor-not-allowed disabled:bg-slate-800 disabled:text-slate-500"
        >
          {isStarting ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" />
              {isGerman ? "Session wird gestartet..." : "Starting Mock Interview..."}
            </>
          ) : (
            <>
              <Mic className="h-4 w-4" />
              {isGerman ? "Mock-Interview starten" : "Start Mock Interview"}
            </>
          )}
        </button>
      </div>
    </div>
  );
}
