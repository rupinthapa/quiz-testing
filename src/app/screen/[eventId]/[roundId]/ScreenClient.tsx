"use client";

import { useEffect, useMemo, useState } from "react";

const API_BASE = process.env.NEXT_PUBLIC_API_BASE || "http://localhost:3001";

type Question = {
  id: number;
  text: string;
  optionA: string | null;
  optionB: string | null;
  optionC: string | null;
  optionD: string | null;
  correctOption: string | null;
  timeLimitSec: number;
  points: number;
  orderInRound: number;
};

type Props = {
  eventId: number;
  roundId: number;
  eventName: string;
  schoolName: string;
  roundName: string;
  questions: Question[];
};

type RoundState = {
  currentQuestionId: number | null;
  isAnswerRevealed: boolean;
  isTimerRunning: boolean;
  timeLeft: number;
  hiddenOptions?: string[];
};

export default function ScreenClient({
  eventId,
  roundId,
  eventName,
  schoolName,
  roundName,
  questions,
}: Props) {
  const [currentQuestionId, setCurrentQuestionId] = useState<number | null>(null);
  const [answerRevealed, setAnswerRevealed] = useState(false);
  const [hiddenOptions, setHiddenOptions] = useState<string[]>([]);
  const [timeLeft, setTimeLeft] = useState<number>(0);
  const [timerRunning, setTimerRunning] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [flashEffect, setFlashEffect] = useState<"reveal" | null>(null);

  useEffect(() => {
    let mounted = true;
    let lastRevealed = false;

    const fetchState = async () => {
      try {
        const res = await fetch(`${API_BASE}/round/${roundId}/state`, { cache: "no-store" });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const json = await res.json();
        if (!mounted) return;
        if (!json.success || !json.data) {
          setError("Invalid server response");
          setIsLoading(false);
          return;
        }
        const state = json.data as RoundState;
        setCurrentQuestionId(state.currentQuestionId);
        setAnswerRevealed(state.isAnswerRevealed);
        setHiddenOptions(state.hiddenOptions || []);
        setError(null);
        setIsLoading(false);

        if (state.isAnswerRevealed && !lastRevealed) {
          setFlashEffect("reveal");
          setTimeout(() => setFlashEffect(null), 2000);
        }
        lastRevealed = state.isAnswerRevealed;

        if (state.isTimerRunning) {
          if (!timerRunning) {
            setTimerRunning(true);
            setTimeLeft(state.timeLeft);
          }
          if (Math.abs(timeLeft - state.timeLeft) > 2) {
            setTimeLeft(state.timeLeft);
          }
        } else if (timerRunning) {
          setTimerRunning(false);
          setTimeLeft(0);
        }
      } catch (err) {
        console.error("poll error", err);
        if (mounted) {
          setError("Connection failed");
          setIsLoading(false);
        }
      }
    };

    fetchState();
    const id = setInterval(fetchState, 500);

    return () => { mounted = false; clearInterval(id); };
  }, [roundId]);

  useEffect(() => {
    if (!timerRunning || timeLeft <= 0) {
      if (timeLeft <= 0 && timerRunning) setTimerRunning(false);
      return;
    }
    const id = setInterval(() => {
      setTimeLeft(t => {
        const newT = t - 1;
        if (newT <= 0) {
          setTimerRunning(false);
          return 0;
        }
        return newT;
      });
    }, 1000);
    return () => clearInterval(id);
  }, [timerRunning, timeLeft]);

  const currentQuestion = useMemo(() => {
    if (!currentQuestionId || !questions) return null;
    return questions.find(q => q.id === currentQuestionId) ?? null;
  }, [questions, currentQuestionId]);

  if (isLoading) {
    return (
      <div style={styles.loadingContainer}>
        <div style={styles.stars}></div>
        <h2 style={styles.loadingText}>🌌 Connecting to quiz…</h2>
      </div>
    );
  }

  if (!currentQuestion) {
    return (
      <div style={styles.waitingContainer}>
        <div style={styles.stars}></div>
        <h1 style={styles.waitingTitle}>⭐ Waiting for next question…</h1>
        <p style={styles.waitingSubtitle}>{eventName} • {roundName}</p>
        {error && <div style={styles.errorText}>{error}</div>}
      </div>
    );
  }

  const options = [
    { key: "A", label: "A", value: currentQuestion.optionA },
    { key: "B", label: "B", value: currentQuestion.optionB },
    { key: "C", label: "C", value: currentQuestion.optionC },
    { key: "D", label: "D", value: currentQuestion.optionD },
  ].filter(o => o.value !== null);

  return (
    <div style={styles.container}>
      <div style={styles.stars}></div>
      
      {flashEffect && (
        <div style={styles.flashOverlay}>
          <div style={styles.flashText}>✨ ANSWER REVEALED ✨</div>
        </div>
      )}

      <header style={styles.header}>
        <div>
          <h2 style={styles.eventName}>{eventName}</h2>
          <div style={styles.eventDetails}>{schoolName} • {roundName}</div>
        </div>
        {timerRunning && (
          <div style={{
            ...styles.timer,
            color: timeLeft <= 5 ? "#ff4757" : timeLeft <= 10 ? "#ffa502" : "#2ed573"
          }}>
            ⏳ {timeLeft}s
          </div>
        )}
      </header>

      <main style={styles.main}>
        <section style={styles.questionSection}>
          <div style={styles.questionMeta}>
            <div style={styles.questionNumber}>Question {currentQuestion.orderInRound}</div>
            <div style={styles.questionPoints}>🏆 {currentQuestion.points} pts</div>
          </div>
          <h1 style={styles.questionText}>{currentQuestion.text}</h1>
        </section>

        <section style={styles.optionsSection}>
          {options.map((opt) => {
            const isCorrect = answerRevealed && currentQuestion.correctOption === opt.key;
            const isHidden = hiddenOptions.includes(opt.key);

            return (
              <div
                key={opt.key}
                style={{
                  ...styles.optionCard,
                  ...(isCorrect && styles.optionCorrect),
                  ...(isHidden && styles.optionHidden),
                }}
              >
                <div style={styles.optionContent}>
                  <div style={styles.optionLabel}>{opt.label}</div>
                  <div style={styles.optionValue}>{opt.value}</div>
                </div>
                {isCorrect && <div style={styles.correctBadge}>✓ CORRECT</div>}
                {isHidden && <div style={styles.hiddenOverlay}>🚫</div>}
              </div>
            );
          })}
        </section>
      </main>
    </div>
  );
}

const styles: Record<string, React.CSSProperties> = {
  container: {
    minHeight: "100vh",
    padding: "2rem",
    background: "linear-gradient(135deg, #0f0c29, #302b63, #24243e)",
    fontFamily: "system-ui, -apple-system, sans-serif",
    position: "relative",
    overflow: "hidden",
  },
  stars: {
    position: "absolute",
    top: 0,
    left: 0,
    width: "100%",
    height: "100%",
    background: "transparent url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='400' height='400'%3E%3Ccircle cx='50' cy='50' r='1' fill='white' opacity='0.8'/%3E%3Ccircle cx='150' cy='100' r='1' fill='white' opacity='0.6'/%3E%3Ccircle cx='250' cy='80' r='1.5' fill='white' opacity='0.9'/%3E%3Ccircle cx='350' cy='150' r='1' fill='white' opacity='0.7'/%3E%3Ccircle cx='100' cy='200' r='1' fill='white' opacity='0.5'/%3E%3Ccircle cx='300' cy='250' r='1' fill='white' opacity='0.8'/%3E%3Ccircle cx='200' cy='300' r='1.5' fill='white' opacity='0.6'/%3E%3Ccircle cx='80' cy='350' r='1' fill='white' opacity='0.9'/%3E%3C/svg%3E\") repeat",
    pointerEvents: "none",
    opacity: 0.6,
  },
  flashOverlay: {
    position: "fixed",
    inset: 0,
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    zIndex: 999,
    background: "rgba(102, 126, 234, 0.4)",
    backdropFilter: "blur(10px)",
    animation: "fadeInOut 2s ease-out",
  },
  flashText: {
    fontSize: "4rem",
    color: "#fff",
    fontWeight: 900,
    textShadow: "0 0 30px rgba(255,255,255,0.8), 0 0 60px rgba(102, 126, 234, 0.6)",
  },
  header: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: "2rem",
    color: "#fff",
    position: "relative",
    zIndex: 1,
  },
  eventName: {
    margin: 0,
    fontSize: "2rem",
    fontWeight: 700,
    color: "#fff",
    textShadow: "0 2px 10px rgba(0,0,0,0.3)",
  },
  eventDetails: {
    opacity: 0.9,
    marginTop: "0.5rem",
    fontSize: "1.2rem",
    color: "#b8b8ff",
  },
  timer: {
    fontSize: "3rem",
    fontWeight: 700,
    textShadow: "0 0 20px currentColor",
  },
  main: {
    maxWidth: "1400px",
    margin: "0 auto",
    color: "#fff",
    position: "relative",
    zIndex: 1,
  },
  questionSection: {
    background: "rgba(255,255,255,0.1)",
    backdropFilter: "blur(20px)",
    color: "#fff",
    padding: "2.5rem",
    borderRadius: "20px",
    marginBottom: "2rem",
    border: "2px solid rgba(255,255,255,0.2)",
    boxShadow: "0 8px 32px rgba(0,0,0,0.3), inset 0 1px 0 rgba(255,255,255,0.1)",
  },
  questionMeta: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: "1.5rem",
    fontSize: "1.1rem",
    fontWeight: 600,
  },
  questionNumber: {
    color: "#b8b8ff",
  },
  questionPoints: {
    color: "#ffd700",
  },
  questionText: {
    margin: 0,
    fontSize: "2.5rem",
    fontWeight: 600,
    lineHeight: 1.4,
    color: "#fff",
    textShadow: "0 2px 10px rgba(0,0,0,0.3)",
  },
  optionsSection: {
    display: "grid",
    gridTemplateColumns: "repeat(auto-fit, minmax(400px, 1fr))",
    gap: "1.5rem",
  },
  optionCard: {
    padding: "2rem",
    borderRadius: "16px",
    background: "rgba(255,255,255,0.1)",
    backdropFilter: "blur(20px)",
    color: "#fff",
    position: "relative",
    border: "2px solid rgba(255,255,255,0.2)",
    boxShadow: "0 8px 32px rgba(0,0,0,0.3)",
    transition: "all 0.3s ease",
  },
  optionCorrect: {
    background: "linear-gradient(135deg, rgba(46, 213, 115, 0.3), rgba(40, 180, 99, 0.3))",
    border: "3px solid #2ed573",
    boxShadow: "0 0 30px rgba(46, 213, 115, 0.5), 0 8px 32px rgba(0,0,0,0.3)",
    transform: "scale(1.05)",
  },
  optionHidden: {
    opacity: 0.3,
  },
  optionContent: {
    display: "flex",
    gap: "1.5rem",
    alignItems: "center",
  },
  optionLabel: {
    fontSize: "2.5rem",
    fontWeight: 700,
    minWidth: "60px",
    textAlign: "center",
    color: "#fff",
    textShadow: "0 2px 10px rgba(0,0,0,0.3)",
  },
  optionValue: {
    fontSize: "1.5rem",
    lineHeight: 1.4,
    flex: 1,
  },
  correctBadge: {
    position: "absolute",
    top: "1rem",
    right: "1rem",
    background: "#2ed573",
    color: "#fff",
    padding: "0.5rem 1rem",
    borderRadius: "8px",
    fontWeight: 700,
    fontSize: "1rem",
    boxShadow: "0 4px 15px rgba(46, 213, 115, 0.4)",
  },
  hiddenOverlay: {
    position: "absolute",
    inset: 0,
    background: "rgba(0,0,0,0.7)",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    borderRadius: "16px",
    fontSize: "4rem",
  },
  loadingContainer: {
    minHeight: "100vh",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    fontFamily: "system-ui",
    background: "linear-gradient(135deg, #0f0c29, #302b63, #24243e)",
    position: "relative",
    overflow: "hidden",
  },
  loadingText: {
    color: "#fff",
    fontSize: "2rem",
    position: "relative",
    zIndex: 1,
    textShadow: "0 2px 20px rgba(0,0,0,0.5)",
  },
  waitingContainer: {
    minHeight: "100vh",
    display: "flex",
    flexDirection: "column",
    alignItems: "center",
    justifyContent: "center",
    fontFamily: "system-ui",
    background: "linear-gradient(135deg, #0f0c29, #302b63, #24243e)",
    position: "relative",
    overflow: "hidden",
  },
  waitingTitle: {
    color: "#fff",
    fontSize: "3rem",
    marginBottom: "1rem",
    position: "relative",
    zIndex: 1,
    textShadow: "0 2px 20px rgba(0,0,0,0.5)",
  },
  waitingSubtitle: {
    color: "#b8b8ff",
    fontSize: "1.5rem",
    position: "relative",
    zIndex: 1,
  },
  errorText: {
    color: "#ff6b6b",
    marginTop: "1rem",
    fontSize: "1.2rem",
    position: "relative",
    zIndex: 1,
  },
};