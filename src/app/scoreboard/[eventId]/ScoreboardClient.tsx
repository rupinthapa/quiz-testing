"use client";

import { useEffect, useState } from "react";
import "@/styles/scoreboard.css";

type Team = { 
  id: number; 
  name: string; 
  score: number; 
};

export default function ScoreboardClient({ 
  eventId, 
  initialTeams 
}: { 
  eventId: number; 
  initialTeams: Team[]; 
}) {
  const [teams, setTeams] = useState<Team[]>(initialTeams || []);
  const [error, setError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);

  useEffect(() => {
    let mounted = true;

    const fetchBoard = async () => {
      try {
        const res = await fetch(`/api/scoreboard?eventId=${eventId}`, { 
          cache: "no-store" 
        });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const json = await res.json();
        if (mounted && json.teams) {
          setTeams(json.teams);
          setError(null);
        }
      } catch (err) {
        console.error("Scoreboard fetch error", err);
        if (mounted) setError("Failed to load scoreboard");
      }
    };

    fetchBoard();
    const id = setInterval(fetchBoard, 1500); // poll every 1.5s

    return () => { 
      mounted = false; 
      clearInterval(id); 
    };
  }, [eventId]);

  return (
    <div className="scoreboard-container">
      <div className="scoreboard-stars"></div>

      <div className="scoreboard-header">
        <h1 className="scoreboard-title">🏆 Live Scoreboard</h1>
        <p className="scoreboard-subtitle">Real-time team standings</p>
      </div>

      {error && (
        <div className="scoreboard-error">
          <span>⚠️ {error}</span>
        </div>
      )}

      {teams.length === 0 && !error ? (
        <div className="scoreboard-empty">
          <h2>No teams yet</h2>
          <p>Teams will appear here once scores are recorded</p>
        </div>
      ) : (
        <div className="scoreboard-board">
          {teams
            .sort((a, b) => b.score - a.score)
            .map((team, index) => (
              <div 
                key={team.id} 
                className="team-row"
                style={{ animationDelay: `${index * 0.1}s` }}
              >
                <div className="team-info">
                  <span className="team-rank">#{index + 1}</span>
                  <span className="team-name">{team.name}</span>
                </div>
                <div className="team-score">{team.score} pts</div>
              </div>
            ))}
        </div>
      )}
    </div>
  );
}