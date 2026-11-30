import { useState } from "react";
import { InterviewScreen } from "./components/InterviewScreen";
import { SetupScreen } from "./components/SetupScreen";
import { SummaryScreen } from "./components/SummaryScreen";
import { startInterviewSession } from "./lib/api";
import type { InterviewResult, InterviewSetup, StartInterviewResponse } from "./types";

type AppView = "setup" | "interview" | "summary";

export default function App() {
  const [view, setView] = useState<AppView>("setup");
  const [setup, setSetup] = useState<InterviewSetup>({
    jobDescription: "",
    language: "en",
    difficulty: "standard",
  });
  const [session, setSession] = useState<StartInterviewResponse | null>(null);
  const [result, setResult] = useState<InterviewResult | null>(null);
  const [isStarting, setIsStarting] = useState(false);
  const [startError, setStartError] = useState<string | null>(null);

  const handleStart = async () => {
    setStartError(null);
    setIsStarting(true);
    try {
      const response = await startInterviewSession(setup);
      setSession(response);
      setResult(null);
      setView("interview");
    } catch (err) {
      const message =
        err instanceof Error ? err.message : "Unable to start interview session.";
      setStartError(message);
    } finally {
      setIsStarting(false);
    }
  };

  const handleComplete = (interviewResult: InterviewResult) => {
    setResult(interviewResult);
    setSession(null);
    setView("summary");
  };

  const handleAbort = () => {
    setSession(null);
    setView("setup");
  };

  const handleRestart = () => {
    setResult(null);
    setSession(null);
    setStartError(null);
    setView("setup");
  };

  if (view === "interview" && session) {
    return (
      <InterviewScreen
        setup={setup}
        session={session}
        onComplete={handleComplete}
        onAbort={handleAbort}
      />
    );
  }

  if (view === "summary" && result) {
    return <SummaryScreen setup={setup} result={result} onRestart={handleRestart} />;
  }

  return (
    <SetupScreen
      setup={setup}
      onChange={setSetup}
      onStart={handleStart}
      isStarting={isStarting}
      error={startError}
    />
  );
}
