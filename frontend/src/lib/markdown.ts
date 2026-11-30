import type { InterviewResult, InterviewSetup } from "../types";

function formatClockTime(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return date.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", second: "2-digit" });
}

function formatDuration(totalSeconds: number): string {
  const mins = Math.floor(totalSeconds / 60);
  const secs = totalSeconds % 60;
  return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
}

export function buildInterviewMarkdown(
  setup: InterviewSetup,
  result: InterviewResult
): string {
  const isGerman = setup.language === "de";
  const dateStr = new Date().toISOString().slice(0, 10);
  const lines: string[] = [];

  lines.push(isGerman ? "# Mock-Interview-Auswertung & Transkript" : "# Mock Interview Evaluation & Transcript");
  lines.push("");
  lines.push(`- **${isGerman ? "Datum" : "Date"}:** ${dateStr}`);
  lines.push(`- **${isGerman ? "Sprache" : "Language"}:** ${setup.language.toUpperCase()}`);
  lines.push(`- **${isGerman ? "Schwierigkeit" : "Difficulty"}:** ${setup.difficulty}`);
  lines.push(`- **${isGerman ? "Dauer" : "Duration"}:** ${formatDuration(result.durationSeconds)}`);
  if (result.feedback) {
    lines.push(`- **Score:** ${result.feedback.score.toFixed(1)} / 10 (${result.feedback.verdict})`);
  }
  lines.push("");

  if (result.feedback) {
    lines.push(isGerman ? "## Zusammenfassung" : "## Executive Summary");
    lines.push("");
    lines.push(result.feedback.summary);
    lines.push("");

    lines.push(isGerman ? "## Stärken" : "## Strengths");
    lines.push("");
    for (const item of result.feedback.strengths) {
      lines.push(`- ${item}`);
    }
    lines.push("");

    lines.push(isGerman ? "## Lücken ggü. Stellenanzeige" : "## Gaps vs. Job Description");
    lines.push("");
    for (const item of result.feedback.gaps) {
      lines.push(`- ${item}`);
    }
    lines.push("");

    if (result.feedback.recommendations.length > 0) {
      lines.push(isGerman ? "## Konkrete Empfehlungen" : "## Actionable Recommendations");
      lines.push("");
      for (const item of result.feedback.recommendations) {
        lines.push(`- ${item}`);
      }
      lines.push("");
    }
  }

  lines.push(isGerman ? "## Stellenanzeige" : "## Target Job Description");
  lines.push("");
  lines.push("```text");
  lines.push(setup.jobDescription.trim());
  lines.push("```");
  lines.push("");

  lines.push(isGerman ? "## Gesprächstranskript" : "## Interview Transcript");
  lines.push("");

  if (result.transcript.length === 0) {
    lines.push(isGerman ? "_Keine Gesprächsbeiträge aufgezeichnet._" : "_No transcript messages recorded._");
  } else {
    for (const entry of result.transcript) {
      const speaker =
        entry.role === "candidate"
          ? isGerman
            ? "Kandidat/in"
            : "Candidate"
          : isGerman
            ? "Hiring Manager"
            : "Hiring Manager";
      lines.push(`**[${formatClockTime(entry.timestamp)}] ${speaker}:** ${entry.text}`);
      lines.push("");
    }
  }

  return lines.join("\n");
}

export function downloadMarkdownFile(setup: InterviewSetup, result: InterviewResult): void {
  const markdown = buildInterviewMarkdown(setup, result);
  const blob = new Blob([markdown], { type: "text/markdown;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  const stamp = new Date().toISOString().slice(0, 10);
  link.href = url;
  link.download = `mock-interview-${setup.language}-${stamp}.md`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
