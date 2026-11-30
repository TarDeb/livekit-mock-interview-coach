import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  BarVisualizer,
  LiveKitRoom,
  RoomAudioRenderer,
  useConnectionState,
  useDataChannel,
  useLocalParticipant,
  useTranscriptions,
  useVoiceAssistant,
  type AgentState,
} from "@livekit/components-react";
import { ConnectionState } from "livekit-client";
import {
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  Flag,
  Loader2,
  LogOut,
  Mic,
  MicOff,
  Radio,
  Sparkles,
} from "lucide-react";
import type {
  FeedbackReport,
  InterviewResult,
  InterviewSetup,
  StartInterviewResponse,
  TranscriptEntry,
} from "../types";

interface InterviewScreenProps {
  setup: InterviewSetup;
  session: StartInterviewResponse;
  onComplete: (result: InterviewResult) => void;
  onAbort: () => void;
}

type EvaluationPhase = "active" | "evaluating" | "spoken_closing" | "timeout";

interface ControlFeedbackPayload {
  type?: string;
  feedback?: FeedbackReport;
  transcript?: TranscriptEntry[];
}

interface TranscriptEventPayload {
  type?: string;
  entry?: TranscriptEntry;
}

const DATA_TOPIC_CONTROL = "interview.control";
const DATA_TOPIC_FEEDBACK = "interview.feedback";
const DATA_TOPIC_TRANSCRIPT = "interview.transcript";

const decoder = new TextDecoder();
const encoder = new TextEncoder();

function formatTimer(seconds: number): string {
  const mins = Math.floor(seconds / 60);
  const secs = seconds % 60;
  return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
}

function getAgentStateBadge(state: AgentState, isGerman: boolean): {
  label: string;
  dotClass: string;
  pillClass: string;
} {
  switch (state) {
    case "listening":
      return {
        label: isGerman ? "Hört zu" : "Listening",
        dotClass: "bg-emerald-400 animate-pulse",
        pillClass: "border-emerald-500/30 bg-emerald-500/10 text-emerald-300",
      };
    case "thinking":
      return {
        label: isGerman ? "Denkt nach..." : "Thinking...",
        dotClass: "bg-amber-400 animate-bounce",
        pillClass: "border-amber-500/30 bg-amber-500/10 text-amber-300",
      };
    case "speaking":
      return {
        label: isGerman ? "Spricht" : "Speaking",
        dotClass: "bg-indigo-400 animate-pulse",
        pillClass: "border-indigo-500/30 bg-indigo-500/10 text-indigo-300",
      };
    case "initializing":
    case "connecting":
    case "pre-connect-buffering":
      return {
        label: isGerman ? "Verbindet Coach..." : "Connecting coach...",
        dotClass: "bg-slate-400 animate-pulse",
        pillClass: "border-slate-700 bg-slate-800/80 text-slate-300",
      };
    default:
      return {
        label: isGerman ? "Bereit" : "Ready",
        dotClass: "bg-slate-400",
        pillClass: "border-slate-700 bg-slate-800/80 text-slate-300",
      };
  }
}

export function InterviewScreen({
  setup,
  session,
  onComplete,
  onAbort,
}: InterviewScreenProps) {
  const [roomError, setRoomError] = useState<string | null>(null);

  return (
    <LiveKitRoom
      serverUrl={session.livekit_url}
      token={session.token}
      connect={true}
      audio={true}
      video={false}
      onError={(err) => setRoomError(err.message)}
      className="min-h-screen bg-slate-950"
    >
      <RoomAudioRenderer />
      <InterviewStage
        setup={setup}
        participantIdentity={session.participant_identity}
        roomError={roomError}
        onComplete={onComplete}
        onAbort={onAbort}
      />
    </LiveKitRoom>
  );
}

interface InterviewStageProps {
  setup: InterviewSetup;
  participantIdentity: string;
  roomError: string | null;
  onComplete: (result: InterviewResult) => void;
  onAbort: () => void;
}

function InterviewStage({
  setup,
  participantIdentity,
  roomError,
  onComplete,
  onAbort,
}: InterviewStageProps) {
  const isGerman = setup.language === "de";
  const connectionState = useConnectionState();
  const { state: agentState, audioTrack } = useVoiceAssistant();
  const { isMicrophoneEnabled, localParticipant } = useLocalParticipant();
  const liveTranscriptions = useTranscriptions();

  const [committedTranscript, setCommittedTranscript] = useState<TranscriptEntry[]>([]);
  const [phase, setPhase] = useState<EvaluationPhase>("active");
  const [pendingFeedback, setPendingFeedback] = useState<FeedbackReport | null>(null);
  const [authoritativeTranscript, setAuthoritativeTranscript] = useState<TranscriptEntry[] | null>(
    null
  );
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [showJobPreview, setShowJobPreview] = useState(false);

  const elapsedRef = useRef(0);
  const completedRef = useRef(false);
  const timeoutRef = useRef<number | null>(null);
  const transcriptEndRef = useRef<HTMLDivElement | null>(null);
  const committedRef = useRef<TranscriptEntry[]>([]);
  const pendingFeedbackRef = useRef<FeedbackReport | null>(null);
  const authoritativeTranscriptRef = useRef<TranscriptEntry[] | null>(null);

  committedRef.current = committedTranscript;
  pendingFeedbackRef.current = pendingFeedback;
  authoritativeTranscriptRef.current = authoritativeTranscript;

  // Session duration clock
  useEffect(() => {
    const interval = window.setInterval(() => {
      setElapsedSeconds((prev) => {
        const next = prev + 1;
        elapsedRef.current = next;
        return next;
      });
    }, 1000);
    return () => window.clearInterval(interval);
  }, []);

  useEffect(() => {
    return () => {
      if (timeoutRef.current !== null) {
        window.clearTimeout(timeoutRef.current);
      }
    };
  }, []);

  const finalizeAndExit = useCallback(
    (feedback: FeedbackReport | null, transcriptOverride?: TranscriptEntry[] | null) => {
      if (completedRef.current) return;
      completedRef.current = true;
      if (timeoutRef.current !== null) {
        window.clearTimeout(timeoutRef.current);
        timeoutRef.current = null;
      }
      const finalTranscript =
        transcriptOverride && transcriptOverride.length > 0
          ? transcriptOverride
          : committedRef.current;

      onComplete({
        feedback,
        transcript: finalTranscript,
        durationSeconds: elapsedRef.current,
      });
    },
    [onComplete]
  );

  // Send control commands to the agent (e.g., End & Evaluate)
  const { send: sendControl } = useDataChannel(DATA_TOPIC_CONTROL);

  // Receive authoritative committed transcript entries from the agent
  useDataChannel(DATA_TOPIC_TRANSCRIPT, (msg) => {
    try {
      const parsed = JSON.parse(decoder.decode(msg.payload)) as TranscriptEventPayload;
      if (parsed.type === "transcript_item" && parsed.entry) {
        const entry = parsed.entry;
        setCommittedTranscript((prev) => {
          if (prev.some((existing) => existing.id === entry.id)) {
            return prev;
          }
          return [...prev, entry];
        });
      }
    } catch {
      // Ignore malformed packets
    }
  });

  // Receive evaluation status and final JSON feedback report from the agent
  useDataChannel(DATA_TOPIC_FEEDBACK, (msg) => {
    try {
      const parsed = JSON.parse(decoder.decode(msg.payload)) as ControlFeedbackPayload;
      if (parsed.type === "evaluating") {
        setPhase("evaluating");
      } else if (parsed.type === "feedback_ready" && parsed.feedback) {
        if (timeoutRef.current !== null) {
          window.clearTimeout(timeoutRef.current);
          timeoutRef.current = null;
        }
        setPendingFeedback(parsed.feedback);
        if (Array.isArray(parsed.transcript)) {
          setAuthoritativeTranscript(parsed.transcript);
        }
        setPhase("spoken_closing");
      } else if (parsed.type === "session_complete") {
        finalizeAndExit(pendingFeedbackRef.current, authoritativeTranscriptRef.current);
      }
    } catch {
      // Ignore malformed packets
    }
  });

  // Derive an optional in-progress streaming bubble from LiveKit text transcriptions
  // without duplicating already-committed turns.
  const activeStreamingBubble = useMemo(() => {
    if (liveTranscriptions.length === 0) return null;
    const latest = liveTranscriptions[liveTranscriptions.length - 1];
    const text = latest.text.trim();
    if (!text) return null;

    const normalized = text.toLowerCase();
    const recentCommitted = committedTranscript.slice(-3);
    const alreadyCommitted = recentCommitted.some(
      (entry) => entry.text.trim().toLowerCase() === normalized
    );
    if (alreadyCommitted) return null;

    const role: "candidate" | "interviewer" =
      latest.participantInfo.identity === participantIdentity ? "candidate" : "interviewer";

    return {
      id: `live-${latest.streamInfo.id}`,
      role,
      text,
    };
  }, [liveTranscriptions, committedTranscript, participantIdentity]);

  // Auto-scroll transcript to the newest message
  useEffect(() => {
    transcriptEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [committedTranscript.length, activeStreamingBubble?.text]);

  const handleToggleMute = async () => {
    await localParticipant.setMicrophoneEnabled(!isMicrophoneEnabled);
  };

  const handleEndAndEvaluate = async () => {
    if (phase === "evaluating" || phase === "spoken_closing") return;
    setPhase("evaluating");

    try {
      await localParticipant.setMicrophoneEnabled(false);
    } catch {
      // Safe to continue even if mic is already off
    }

    try {
      await sendControl(encoder.encode(JSON.stringify({ type: "end_and_evaluate" })), {
        reliable: true,
      });
    } catch {
      setPhase("timeout");
      return;
    }

    if (timeoutRef.current !== null) {
      window.clearTimeout(timeoutRef.current);
    }
    timeoutRef.current = window.setTimeout(() => {
      setPhase((current) => (current === "evaluating" ? "timeout" : current));
    }, 30000);
  };

  const badge = getAgentStateBadge(agentState, isGerman);
  const isConnected = connectionState === ConnectionState.Connected;

  return (
    <div className="mx-auto flex min-h-screen w-full max-w-6xl flex-col px-4 py-5 sm:px-6">
      {/* Top Status Bar */}
      <header className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-800/90 bg-slate-900/70 px-4 py-3 backdrop-blur">
        <div className="flex flex-wrap items-center gap-2.5">
          <span className="inline-flex items-center gap-1.5 text-sm font-semibold text-white">
            <Radio className={`h-4 w-4 ${isConnected ? "text-emerald-400" : "text-amber-400"}`} />
            Mock Interview Coach
          </span>
          <span className="rounded-md border border-slate-700 bg-slate-800 px-2 py-0.5 text-xs font-medium text-slate-300">
            {setup.language.toUpperCase()}
          </span>
          <span
            className={`rounded-md border px-2 py-0.5 text-xs font-medium capitalize ${
              setup.difficulty === "strict"
                ? "border-rose-500/30 bg-rose-500/10 text-rose-300"
                : "border-indigo-500/30 bg-indigo-500/10 text-indigo-300"
            }`}
          >
            {setup.difficulty}
          </span>
        </div>

        <div className="flex items-center gap-3">
          <div className="inline-flex items-center gap-1.5 rounded-lg border border-slate-800 bg-slate-950/80 px-2.5 py-1 font-mono text-xs text-slate-300">
            <Clock className="h-3.5 w-3.5 text-slate-400" />
            {formatTimer(elapsedSeconds)}
          </div>
          <button
            type="button"
            onClick={onAbort}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700/80 bg-slate-800/70 px-2.5 py-1 text-xs font-medium text-slate-300 transition hover:border-slate-600 hover:text-white"
            title={isGerman ? "Ohne Auswertung verlassen" : "Leave without evaluation"}
          >
            <LogOut className="h-3.5 w-3.5" />
            {isGerman ? "Verlassen" : "Leave"}
          </button>
        </div>
      </header>

      {roomError && (
        <div className="mb-4 rounded-xl border border-rose-500/40 bg-rose-500/10 px-4 py-3 text-sm text-rose-200">
          {roomError}
        </div>
      )}

      {/* Main Split Workspace */}
      <main className="grid flex-1 gap-5 lg:grid-cols-12">
        {/* Left: Voice Visualizer & Controls */}
        <section className="flex flex-col justify-between gap-5 rounded-2xl border border-slate-800/90 bg-slate-900/70 p-6 lg:col-span-5">
          <div className="flex flex-col items-center text-center">
            <div
              className={`mb-5 inline-flex items-center gap-2 rounded-full border px-3.5 py-1.5 text-xs font-medium ${badge.pillClass}`}
            >
              <span className={`h-2 w-2 rounded-full ${badge.dotClass}`} />
              {badge.label}
            </div>

            <div className="relative flex w-full flex-col items-center justify-center rounded-2xl border border-slate-800 bg-gradient-to-b from-slate-950 to-slate-900/90 px-6 py-10">
              <div className="pointer-events-none absolute inset-0 rounded-2xl bg-[radial-gradient(circle_at_center,rgba(99,102,241,0.12),transparent_65%)]" />
              <BarVisualizer
                state={agentState}
                trackRef={audioTrack}
                barCount={7}
                options={{ minHeight: 14, maxHeight: 96 }}
                className="coach-visualizer relative z-10"
              />
              <p className="relative z-10 mt-5 text-xs text-slate-400">
                {phase === "evaluating"
                  ? isGerman
                    ? "Antworten werden gegen die Stellenanzeige ausgewertet..."
                    : "Scoring your answers against the job description..."
                  : phase === "spoken_closing"
                    ? isGerman
                      ? "Dein Coach gibt dir gerade ein kurzes Abschlussfeedback..."
                      : "Your coach is sharing brief spoken closing feedback..."
                    : isMicrophoneEnabled
                      ? isGerman
                        ? "Mikrofon aktiv — sprich einfach natürlich los."
                        : "Microphone active — speak naturally when ready."
                      : isGerman
                        ? "Mikrofon stummgeschaltet."
                        : "Microphone muted."}
              </p>
            </div>

            {/* Collapsible Job Description Preview */}
            <div className="mt-4 w-full text-left">
              <button
                type="button"
                onClick={() => setShowJobPreview((v) => !v)}
                className="flex w-full items-center justify-between rounded-xl border border-slate-800 bg-slate-950/60 px-3.5 py-2.5 text-xs font-medium text-slate-300 transition hover:border-slate-700"
              >
                <span>{isGerman ? "Stellenanzeige anzeigen" : "View Target Job Posting"}</span>
                {showJobPreview ? (
                  <ChevronUp className="h-4 w-4 text-slate-400" />
                ) : (
                  <ChevronDown className="h-4 w-4 text-slate-400" />
                )}
              </button>
              {showJobPreview && (
                <div className="mt-2 max-h-40 overflow-y-auto rounded-xl border border-slate-800 bg-slate-950/80 p-3 text-xs leading-relaxed whitespace-pre-wrap text-slate-400">
                  {setup.jobDescription}
                </div>
              )}
            </div>
          </div>

          {/* Evaluation Status / Closing Banner */}
          <div className="space-y-3">
            {phase === "spoken_closing" && pendingFeedback && (
              <div className="rounded-xl border border-emerald-500/35 bg-emerald-500/10 p-4">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-start gap-2.5">
                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" />
                    <div>
                      <p className="text-sm font-medium text-emerald-200">
                        {isGerman ? "Auswertung fertig!" : "Evaluation Ready!"}
                      </p>
                      <p className="mt-0.5 text-xs text-emerald-300/80">
                        {isGerman
                          ? "Höre das kurze Feedback an oder springe direkt zum Bericht."
                          : "Listen to the closing feedback or open your report now."}
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => finalizeAndExit(pendingFeedback, authoritativeTranscript)}
                    className="shrink-0 rounded-lg bg-emerald-500 px-3 py-1.5 text-xs font-semibold text-slate-950 transition hover:bg-emerald-400"
                  >
                    {isGerman ? "Zum Bericht" : "View Report"}
                  </button>
                </div>
              </div>
            )}

            {phase === "timeout" && (
              <div className="rounded-xl border border-amber-500/40 bg-amber-500/10 p-4 text-xs text-amber-200">
                <p className="font-medium">
                  {isGerman
                    ? "Der Coach antwortet gerade nicht auf die Auswertung."
                    : "The coach did not return the evaluation in time."}
                </p>
                <div className="mt-3 flex gap-2">
                  <button
                    type="button"
                    onClick={handleEndAndEvaluate}
                    className="rounded-lg bg-amber-500 px-3 py-1.5 font-semibold text-slate-950 hover:bg-amber-400"
                  >
                    {isGerman ? "Erneut versuchen" : "Retry"}
                  </button>
                  <button
                    type="button"
                    onClick={() => finalizeAndExit(null, committedTranscript)}
                    className="rounded-lg border border-amber-400/40 px-3 py-1.5 font-medium text-amber-100 hover:bg-amber-500/20"
                  >
                    {isGerman ? "Nur Transkript öffnen" : "Open Transcript Only"}
                  </button>
                </div>
              </div>
            )}

            {/* Primary Action Dock */}
            <div className="grid grid-cols-2 gap-3">
              <button
                type="button"
                disabled={phase === "evaluating" || phase === "spoken_closing"}
                onClick={handleToggleMute}
                className={`flex items-center justify-center gap-2 rounded-xl border px-4 py-3 text-sm font-medium transition disabled:cursor-not-allowed disabled:opacity-50 ${
                  isMicrophoneEnabled
                    ? "border-slate-700 bg-slate-800 text-slate-100 hover:bg-slate-700"
                    : "border-rose-500/40 bg-rose-500/15 text-rose-200 hover:bg-rose-500/25"
                }`}
              >
                {isMicrophoneEnabled ? (
                  <>
                    <Mic className="h-4 w-4 text-emerald-400" />
                    {isGerman ? "Stummschalten" : "Mute"}
                  </>
                ) : (
                  <>
                    <MicOff className="h-4 w-4 text-rose-400" />
                    {isGerman ? "Stumm (Aktivieren)" : "Unmute"}
                  </>
                )}
              </button>

              <button
                type="button"
                disabled={phase === "evaluating" || phase === "spoken_closing"}
                onClick={handleEndAndEvaluate}
                className="flex items-center justify-center gap-2 rounded-xl bg-indigo-600 px-4 py-3 text-sm font-semibold text-white shadow-lg shadow-indigo-950/50 transition hover:bg-indigo-500 disabled:cursor-not-allowed disabled:bg-indigo-900/50 disabled:text-indigo-200/70"
              >
                {phase === "evaluating" ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    {isGerman ? "Bewerte..." : "Evaluating..."}
                  </>
                ) : (
                  <>
                    <Flag className="h-4 w-4" />
                    {isGerman ? "Beenden & Feedback" : "End & Get Feedback"}
                  </>
                )}
              </button>
            </div>
          </div>
        </section>

        {/* Right: Live Scrolling Transcript */}
        <section className="flex h-[540px] flex-col rounded-2xl border border-slate-800/90 bg-slate-900/70 lg:col-span-7 lg:h-[calc(100vh-8.5rem)]">
          <div className="flex items-center justify-between border-b border-slate-800 px-5 py-3.5">
            <div className="flex items-center gap-2">
              <Sparkles className="h-4 w-4 text-indigo-400" />
              <h2 className="text-sm font-semibold text-white">
                {isGerman ? "Live-Transkript" : "Live Transcript"}
              </h2>
            </div>
            <span className="text-xs text-slate-400">
              {committedTranscript.length} {isGerman ? "Beiträge" : "turns"}
            </span>
          </div>

          <div className="flex-1 space-y-3.5 overflow-y-auto px-5 py-4">
            {committedTranscript.length === 0 && !activeStreamingBubble ? (
              <div className="flex h-full flex-col items-center justify-center text-center text-sm text-slate-500">
                <p>
                  {isGerman
                    ? "Warte auf die Begrüßung des Hiring Managers..."
                    : "Waiting for the hiring manager to begin..."}
                </p>
                <p className="mt-1 text-xs text-slate-600">
                  {isGerman
                    ? "Stelle sicher, dass der Python-Agent läuft und dein Mikrofon freigegeben ist."
                    : "Make sure the Python agent is running and browser microphone access is allowed."}
                </p>
              </div>
            ) : (
              <>
                {committedTranscript.map((entry) => {
                  const isCandidate = entry.role === "candidate";
                  return (
                    <div
                      key={entry.id}
                      className={`flex flex-col ${isCandidate ? "items-end" : "items-start"}`}
                    >
                      <span className="mb-1 px-1 text-[11px] font-medium text-slate-400">
                        {isCandidate
                          ? isGerman
                            ? "Du"
                            : "You"
                          : "Hiring Manager"}
                      </span>
                      <div
                        className={`max-w-[85%] rounded-2xl px-4 py-2.5 text-sm leading-relaxed ${
                          isCandidate
                            ? "rounded-br-sm bg-indigo-600 text-white"
                            : "rounded-bl-sm border border-slate-800 bg-slate-950/90 text-slate-100"
                        }`}
                      >
                        {entry.text}
                      </div>
                    </div>
                  );
                })}

                {activeStreamingBubble && (
                  <div
                    className={`flex flex-col ${
                      activeStreamingBubble.role === "candidate" ? "items-end" : "items-start"
                    }`}
                  >
                    <span className="mb-1 px-1 text-[11px] font-medium text-slate-500">
                      {activeStreamingBubble.role === "candidate"
                        ? isGerman
                          ? "Du (live)"
                          : "You (live)"
                        : isGerman
                          ? "Hiring Manager (live)"
                          : "Hiring Manager (live)"}
                    </span>
                    <div
                      className={`max-w-[85%] rounded-2xl px-4 py-2.5 text-sm leading-relaxed opacity-80 ${
                        activeStreamingBubble.role === "candidate"
                          ? "rounded-br-sm bg-indigo-600/80 text-white"
                          : "rounded-bl-sm border border-slate-800/80 bg-slate-950/60 text-slate-200"
                      }`}
                    >
                      {activeStreamingBubble.text}
                    </div>
                  </div>
                )}
              </>
            )}
            <div ref={transcriptEndRef} />
          </div>
        </section>
      </main>
    </div>
  );
}
