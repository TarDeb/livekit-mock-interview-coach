import {
  AlertTriangle,
  Award,
  CheckCircle2,
  Download,
  Lightbulb,
  MessageSquareText,
  RotateCcw,
} from "lucide-react";
import { downloadMarkdownFile } from "../lib/markdown";
import type { InterviewResult, InterviewSetup } from "../types";

interface SummaryScreenProps {
  setup: InterviewSetup;
  result: InterviewResult;
  onRestart: () => void;
}

function getScoreTone(score: number): {
  ring: string;
  text: string;
  badge: string;
} {
  if (score >= 7.5) {
    return {
      ring: "border-emerald-500/50 bg-emerald-500/10",
      text: "text-emerald-300",
      badge: "border-emerald-500/30 bg-emerald-500/15 text-emerald-200",
    };
  }
  if (score >= 5.0) {
    return {
      ring: "border-amber-500/50 bg-amber-500/10",
      text: "text-amber-300",
      badge: "border-amber-500/30 bg-amber-500/15 text-amber-200",
    };
  }
  return {
    ring: "border-rose-500/50 bg-rose-500/10",
    text: "text-rose-300",
    badge: "border-rose-500/30 bg-rose-500/15 text-rose-200",
  };
}

function formatDuration(totalSeconds: number): string {
  const mins = Math.floor(totalSeconds / 60);
  const secs = totalSeconds % 60;
  return `${mins}m ${String(secs).padStart(2, "0")}s`;
}

export function SummaryScreen({ setup, result, onRestart }: SummaryScreenProps) {
  const isGerman = setup.language === "de";
  const { feedback, transcript, durationSeconds } = result;
  const tone = getScoreTone(feedback?.score ?? 0);

  return (
    <div className="mx-auto flex min-h-screen w-full max-w-4xl flex-col px-4 py-8 sm:px-6">
      {/* Header Actions */}
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-xs font-medium tracking-wide text-indigo-400 uppercase">
            {isGerman ? "Interview abgeschlossen" : "Interview Complete"}
          </p>
          <h1 className="mt-1 text-2xl font-semibold text-white sm:text-3xl">
            {isGerman ? "Deine Interview-Auswertung" : "Your Interview Feedback"}
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => downloadMarkdownFile(setup, result)}
            className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white shadow-lg shadow-indigo-950/50 transition hover:bg-indigo-500"
          >
            <Download className="h-4 w-4" />
            {isGerman ? "Transkript (.md)" : "Download Transcript (.md)"}
          </button>
          <button
            type="button"
            onClick={onRestart}
            className="inline-flex items-center gap-2 rounded-xl border border-slate-700 bg-slate-900 px-4 py-2.5 text-sm font-medium text-slate-200 transition hover:border-slate-600 hover:bg-slate-800"
          >
            <RotateCcw className="h-4 w-4" />
            {isGerman ? "Neues Interview" : "New Interview"}
          </button>
        </div>
      </div>

      {/* Structured Feedback Card */}
      {feedback ? (
        <div className="space-y-5">
          <section className="rounded-2xl border border-slate-800 bg-slate-900/75 p-6 shadow-xl shadow-black/30">
            <div className="flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-center gap-4">
                <div
                  className={`flex h-20 w-20 shrink-0 flex-col items-center justify-center rounded-2xl border-2 ${tone.ring}`}
                >
                  <span className={`text-2xl font-bold leading-none ${tone.text}`}>
                    {feedback.score.toFixed(1)}
                  </span>
                  <span className="mt-1 text-[11px] font-medium text-slate-400">/ 10</span>
                </div>

                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span
                      className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-0.5 text-xs font-semibold ${tone.badge}`}
                    >
                      <Award className="h-3.5 w-3.5" />
                      {feedback.verdict}
                    </span>
                    <span className="rounded-full border border-slate-700 bg-slate-800 px-2.5 py-0.5 text-xs text-slate-300">
                      {setup.language.toUpperCase()} • {setup.difficulty} •{" "}
                      {formatDuration(durationSeconds)}
                    </span>
                  </div>
                  <p className="mt-2.5 text-sm leading-relaxed text-slate-200">
                    {feedback.summary}
                  </p>
                </div>
              </div>
            </div>
          </section>

          <div className="grid gap-5 md:grid-cols-2">
            {/* Strengths */}
            <section className="rounded-2xl border border-slate-800 bg-slate-900/70 p-6">
              <h2 className="mb-3.5 flex items-center gap-2 text-sm font-semibold text-emerald-300">
                <CheckCircle2 className="h-4 w-4" />
                {isGerman ? "Stärken" : "Strengths"}
              </h2>
              <ul className="space-y-2.5 text-sm leading-relaxed text-slate-200">
                {feedback.strengths.map((item, idx) => (
                  <li key={idx} className="flex items-start gap-2.5">
                    <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-emerald-400" />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </section>

            {/* Gaps vs. Job Description */}
            <section className="rounded-2xl border border-slate-800 bg-slate-900/70 p-6">
              <h2 className="mb-3.5 flex items-center gap-2 text-sm font-semibold text-amber-300">
                <AlertTriangle className="h-4 w-4" />
                {isGerman ? "Lücken ggü. Stellenanzeige" : "Gaps vs. Job Description"}
              </h2>
              <ul className="space-y-2.5 text-sm leading-relaxed text-slate-200">
                {feedback.gaps.map((item, idx) => (
                  <li key={idx} className="flex items-start gap-2.5">
                    <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-amber-400" />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </section>
          </div>

          {feedback.recommendations.length > 0 && (
            <section className="rounded-2xl border border-slate-800 bg-slate-900/70 p-6">
              <h2 className="mb-3.5 flex items-center gap-2 text-sm font-semibold text-indigo-300">
                <Lightbulb className="h-4 w-4" />
                {isGerman ? "Konkrete nächste Schritte" : "Actionable Next Steps"}
              </h2>
              <ul className="space-y-2.5 text-sm leading-relaxed text-slate-200">
                {feedback.recommendations.map((item, idx) => (
                  <li key={idx} className="flex items-start gap-2.5">
                    <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-indigo-500/20 text-xs font-semibold text-indigo-300">
                      {idx + 1}
                    </span>
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </div>
      ) : (
        <div className="rounded-2xl border border-amber-500/30 bg-amber-500/10 p-5 text-sm text-amber-200">
          {isGerman
            ? "Keine strukturierte KI-Bewertung empfangen — dein vollständiges Transkript steht unten und als Markdown-Download bereit."
            : "No structured AI evaluation was received — your captured transcript is available below and as a Markdown download."}
        </div>
      )}

      {/* Saved Transcript Review */}
      <section className="mt-5 rounded-2xl border border-slate-800 bg-slate-900/70 p-6">
        <div className="mb-4 flex items-center justify-between">
          <h2 className="flex items-center gap-2 text-sm font-semibold text-white">
            <MessageSquareText className="h-4 w-4 text-indigo-400" />
            {isGerman ? "Vollständiges Transkript" : "Full Transcript"}
          </h2>
          <span className="text-xs text-slate-400">
            {transcript.length} {isGerman ? "Beiträge" : "turns"}
          </span>
        </div>

        {transcript.length === 0 ? (
          <p className="text-sm text-slate-500">
            {isGerman
              ? "Es wurden keine Gesprächsbeiträge aufgezeichnet."
              : "No spoken turns were recorded during this session."}
          </p>
        ) : (
          <div className="max-h-96 space-y-3 overflow-y-auto pr-1">
            {transcript.map((entry) => {
              const isCandidate = entry.role === "candidate";
              return (
                <div
                  key={entry.id}
                  className="rounded-xl border border-slate-800/80 bg-slate-950/70 px-4 py-3"
                >
                  <div className="mb-1 flex items-center justify-between text-xs">
                    <span
                      className={`font-semibold ${
                        isCandidate ? "text-indigo-300" : "text-emerald-300"
                      }`}
                    >
                      {isCandidate
                        ? isGerman
                          ? "Du (Kandidat/in)"
                          : "You (Candidate)"
                        : "Hiring Manager"}
                    </span>
                    <span className="font-mono text-[11px] text-slate-500">
                      {new Date(entry.timestamp).toLocaleTimeString([], {
                        hour: "2-digit",
                        minute: "2-digit",
                        second: "2-digit",
                      })}
                    </span>
                  </div>
                  <p className="text-sm leading-relaxed text-slate-200">{entry.text}</p>
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
