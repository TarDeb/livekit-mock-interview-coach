import type { InterviewSetup, StartInterviewResponse } from "../types";

const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL as string | undefined)?.replace(/\/$/, "") ?? "";

export async function startInterviewSession(
  setup: InterviewSetup
): Promise<StartInterviewResponse> {
  const endpoint = `${API_BASE_URL}/api/start-interview`;
  const response = await fetch(endpoint, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      job_description: setup.jobDescription.trim(),
      language: setup.language,
      difficulty: setup.difficulty,
    }),
  });

  if (!response.ok) {
    let message = `Backend error (${response.status})`;
    try {
      const data = (await response.json()) as { detail?: string | Array<{ msg?: string }> };
      if (typeof data.detail === "string") {
        message = data.detail;
      } else if (Array.isArray(data.detail) && data.detail[0]?.msg) {
        message = data.detail[0].msg;
      }
    } catch {
      // Ignore JSON parsing failure and keep HTTP status fallback.
    }
    throw new Error(message);
  }

  return (await response.json()) as StartInterviewResponse;
}
