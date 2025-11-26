"use client";

import { useEffect, useMemo, useState } from "react";
import "@/styles/round-host.css";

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

type Team = {
  id: number;
  name: string;
  score: number;
};

type RoundScore = {
  id: number;
  teamId: number;
  roundId: number;
  quizEventId: number;
  score: number;
};

type Props = {
  eventId: number;
  roundId: number;
  eventName: string;
  schoolName: string;
  roundName: string;
  questions: Question[];
  teams: Team[];
  initialRoundScores?: RoundScore[];
};

type OptionKey = "A" | "B" | "C" | "D";

export default function RoundHostClient({
  eventId,
  roundId,
  eventName,
  schoolName,
  roundName,
  questions,
  teams: initialTeams,
  initialRoundScores = [],
}: Props) {
  const [currentIndex, setCurrentIndex] = useState(0);
  const currentQuestion = questions?.[currentIndex];

  const [timeLeft, setTimeLeft] = useState(currentQuestion?.timeLimitSec ?? 30);
  const [timerRunning, setTimerRunning] = useState(false);
  const [selectedOption, setSelectedOption] = useState<OptionKey | null>(null);
  const [revealed, setRevealed] = useState(false);
  const [used5050, setUsed5050] = useState(false);
  const [hiddenOptions, setHiddenOptions] = useState<OptionKey[]>([]);
  const [loadingAction, setLoadingAction] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [questionShown, setQuestionShown] = useState(false);
  const [flashEffect, setFlashEffect] = useState<"correct" | "wrong" | null>(null);

  const [teams, setTeams] = useState<Team[]>(initialTeams || []);
  const [roundScores, setRoundScores] = useState<RoundScore[]>(initialRoundScores || []);

  useEffect(() => {
    if (!currentQuestion) return;
    setTimeLeft(currentQuestion.timeLimitSec || 30);
    setTimerRunning(false);
    setSelectedOption(null);
    setRevealed(false);
    setUsed5050(false);
    setHiddenOptions([]);
    setError(null);
    setQuestionShown(false);
    setFlashEffect(null);
  }, [currentQuestion?.id]);

  useEffect(() => {
    if (!timerRunning || timeLeft <= 0) return;
    const id = setInterval(() => {
      setTimeLeft((t) => {
        if (t <= 1) {
          setTimerRunning(false);
          return 0;
        }
        return t - 1;
      });
    }, 1000);
    return () => clearInterval(id);
  }, [timerRunning, timeLeft]);

  useEffect(() => {
    if (flashEffect) {
      const timer = setTimeout(() => setFlashEffect(null), 2000);
      return () => clearTimeout(timer);
    }
  }, [flashEffect]);

  const options = useMemo(() => {
    if (!currentQuestion) return [];
    return [
      { key: "A" as OptionKey, label: "A", value: currentQuestion.optionA },
      { key: "B" as OptionKey, label: "B", value: currentQuestion.optionB },
      { key: "C" as OptionKey, label: "C", value: currentQuestion.optionC },
      { key: "D" as OptionKey, label: "D", value: currentQuestion.optionD },
    ].filter(o => o.value !== null);
  }, [currentQuestion]);

  const callApi = async (endpoint: string, data: any) => {
    setLoadingAction(true);
    setError(null);

    try {
      console.log("🔄 Calling:", `${API_BASE}${endpoint}`, data);

      const res = await fetch(`${API_BASE}${endpoint}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
      });

      if (!res.ok) {
        const text = await res.text();
        throw new Error(`API ${endpoint} failed: ${res.status} ${text}`);
      }

      const json = await res.json();
      console.log("✅ Response:", json);
      return json;
    } catch (err: any) {
      console.error("❌ API error:", err);
      setError(err.message);
      throw err;
    } finally {
      setLoadingAction(false);
    }
  };

  const showQuestion = async () => {
    if (!currentQuestion) return;
    try {
      await callApi("/show-question", { 
        roundId, 
        questionId: currentQuestion.id 
      });
      setQuestionShown(true);
    } catch (err) {
      console.error("Failed to show question:", err);
    }
  };

  const revealAnswer = async () => {
    if (!currentQuestion) return;
    try {
      await callApi("/reveal-answer", { 
        roundId, 
        questionId: currentQuestion.id 
      });
      setRevealed(true);
      if (selectedOption) {
        setFlashEffect(selectedOption === currentQuestion.correctOption ? "correct" : "wrong");
      }
    } catch (err) {
      console.error("Failed to reveal answer:", err);
    }
  };

  const startTimer = async () => {
    if (!currentQuestion) return;
    try {
      await callApi("/start-timer", { 
        roundId, 
        duration: currentQuestion.timeLimitSec || 30 
      });
      setTimerRunning(true);
      setTimeLeft(currentQuestion.timeLimitSec || 30);
    } catch (err) {
      console.error("Failed to start timer:", err);
    }
  };

  const handle5050 = async () => {
    if (!currentQuestion || used5050) return;
    const wrong = options.map(o => o.key).filter(k => k !== currentQuestion.correctOption);
    if (wrong.length < 2) return setError("Not enough wrong options");
    const toHide = wrong.slice(0, 2);
    try {
      await callApi("/use-5050", { 
        roundId, 
        questionId: currentQuestion.id, 
        hiddenOptions: toHide 
      });
      setHiddenOptions(toHide);
      setUsed5050(true);
    } catch (err) {
      console.error("Failed to use 50:50:", err);
    }
  };

  const updateScore = async (teamId: number, delta: number) => {
    //  UI update
    setTeams(prev => prev.map(t => t.id === teamId ? { ...t, score: t.score + delta } : t));
    
    try {
      // FIXED
      const res = await fetch("/api/score/update", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ eventId, roundId, teamId, delta }),
      });
      
      if (!res.ok) {
        throw new Error(`HTTP error! status: ${res.status}`);
      }
      
      const data = await res.json();
      if (data.teams) setTeams(data.teams);
      if (data.roundScores) setRoundScores(data.roundScores);
    } catch (err) {
      console.error("Failed to update score:", err);
      setError("Failed to update score. Please refresh and try again.");
      //  update on error
      setTeams(prev => prev.map(t => t.id === teamId ? { ...t, score: t.score - delta } : t));
    }
  };

  const canGoNext = currentIndex < (questions?.length || 0) - 1;
  const canGoPrev = currentIndex > 0;

  if (!questions || !currentQuestion) {
    return (
      <div className="empty-state">
        <h1>Host Panel — {roundName}</h1>
        <p>No questions available</p>
      </div>
    );
  }

  return (
    <div className="host-container">
      {flashEffect && (
        <div className={`flash-overlay ${flashEffect}`}>
          <div className="flash-text">
            {flashEffect === "correct" ? "✓ CORRECT!" : "✗ WRONG!"}
          </div>
        </div>
      )}

      <div className="host-header">
        <h1 className="host-title">🎯 Host Panel — {roundName}</h1>
        <h2 className="host-subtitle">{eventName} • {schoolName}</h2>
      </div>

      {error && (
        <div className="error-banner">
          <span>⚠️</span>
          <span>{error}</span>
          <button className="error-close" onClick={() => setError(null)}>×</button>
        </div>
      )}

      <div className="action-buttons">
        <button 
          className={`btn-action ${questionShown ? "btn-shown" : "btn-show"}`}
          onClick={showQuestion} 
          disabled={loadingAction}
        >
          {questionShown ? "✓ Question Shown" : "🛰 Show Question"}
        </button>
        <button 
          className={`btn-action ${revealed ? "btn-revealed" : "btn-reveal"}`}
          onClick={revealAnswer} 
          disabled={loadingAction || !selectedOption}
        >
          {revealed ? "✅ Answer Revealed" : "Reveal Answer"}
        </button>
        <button 
          className={`btn-action ${timerRunning ? "btn-timer-running" : "btn-timer"}`}
          onClick={startTimer} 
          disabled={loadingAction}
        >
          {timerRunning ? `⏳ ${timeLeft}s` : "⏳ Start Timer"}
        </button>
      </div>

      <div className="question-card">
        <div className="timer-section">
          <div className="timer-controls">
            <span className="timer-label">Timer:</span>
            <span className={`timer-display ${timeLeft <= 5 ? "red" : timeLeft <= 10 ? "yellow" : "green"}`}>
              {timeLeft}s
            </span>
            <button 
              className="btn-timer-control" 
              onClick={() => setTimerRunning(v => !v)}
              disabled={!timerRunning && timeLeft === 0}
            >
              {timerRunning ? "⏸ Pause" : "▶ Start"}
            </button>
            <button 
              className="btn-timer-control" 
              onClick={() => { setTimeLeft(currentQuestion.timeLimitSec || 30); setTimerRunning(false); }}
            >
              🔄 Reset
            </button>
          </div>
          <button 
            className="btn-5050" 
            onClick={handle5050} 
            disabled={used5050 || loadingAction}
          >
            🎲 50:50 {used5050 ? "(Used)" : ""}
          </button>
        </div>

        <div className="question-header">
          <span className="question-number">
            📝 Question {currentQuestion.orderInRound} of {questions.length}
          </span>
          <span className="question-points">🏆 {currentQuestion.points} points</span>
        </div>

        <p className="question-text">{currentQuestion.text}</p>

        {selectedOption && !revealed && (
          <div className="selected-indicator">
            📌 Selected Answer: Option {selectedOption}
          </div>
        )}

        <div className="options-grid">
          {options.map(opt => {
            const isCorrect = revealed && currentQuestion.correctOption === opt.key;
            const isWrong = revealed && selectedOption === opt.key && currentQuestion.correctOption !== opt.key;
            const hidden = hiddenOptions.includes(opt.key);
            const isSelected = selectedOption === opt.key && !revealed;

            const classes = [
              "option-button",
              isCorrect && "correct",
              isWrong && "wrong",
              isSelected && "selected",
              hidden && "hidden"
            ].filter(Boolean).join(" ");

            return (
              <button
                key={opt.key}
                className={classes}
                disabled={hidden || revealed}
                onClick={() => !revealed && setSelectedOption(opt.key)}
              >
                <span className="option-label">{opt.label}.</span>
                <span className="option-text">{opt.value}</span>
                {isCorrect && <span className="option-icon">✓</span>}
                {isWrong && <span className="option-icon">✗</span>}
              </button>
            );
          })}
        </div>

        <div className="teams-section">
          <h3 className="teams-title">Teams & Scores</h3>
          <div className="teams-grid">
            {teams.map(t => (
              <div key={t.id} className="team-card">
                <div className="team-name">{t.name}</div>
                <div className="team-score">{t.score} pts</div>
                <div className="team-buttons">
                  <button 
                    className="btn-score-add" 
                    onClick={() => updateScore(t.id, currentQuestion.points)}
                  >
                    +{currentQuestion.points}
                  </button>
                  <button 
                    className="btn-score-sub" 
                    onClick={() => updateScore(t.id, -currentQuestion.points)}
                  >
                    -{currentQuestion.points}
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="navigation">
          <button 
            className="btn-nav" 
            disabled={!canGoPrev} 
            onClick={() => setCurrentIndex(i => i - 1)}
          >
            ← Previous Question
          </button>
          <button 
            className="btn-nav" 
            disabled={!canGoNext} 
            onClick={() => setCurrentIndex(i => i + 1)}
          >
            Next Question →
          </button>
        </div>
      </div>

      <div className="footer-tip">
        💡 <strong>Tip:</strong> Select an option then Reveal to show correct/wrong states.
      </div>
    </div>
  );
}