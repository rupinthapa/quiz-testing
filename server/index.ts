import { Hono } from "hono";
import { cors } from "hono/cors";
import { serve } from "@hono/node-server";

const app = new Hono();

// CORS for Next.js
app.use(
  "*",
  cors({
    origin: ["http://localhost:3001", "http://localhost:3000"],
    allowHeaders: ["Content-Type"],
    allowMethods: ["POST", "GET", "OPTIONS"],
    maxAge: 600,
    credentials: true,
  })
);

// In-memory round state
type RoundState = {
  currentQuestionId: number | null;
  isAnswerRevealed: boolean;
  isTimerRunning: boolean;
  timeLeft: number;
  timerStartTime?: number;
  hiddenOptions?: string[];
};

const roundStates = new Map<string, RoundState>();

const getRoundKey = (roundId: string | number) => `round-${roundId}`;

// time left
const getActualTimeLeft = (state: RoundState): number => {
  if (!state.isTimerRunning || !state.timerStartTime) {
    return state.timeLeft;
  }
  
  const elapsed = Math.floor((Date.now() - state.timerStartTime) / 1000);
  const remaining = Math.max(0, state.timeLeft - elapsed);
  
  if (remaining === 0) {
    state.isTimerRunning = false;
  }
  
  return remaining;
};

//  HEALTH 
app.get("/health", (c) => {
  return c.json({
    status: "ok",
    timestamp: new Date().toISOString(),
    environment: "development",
  });
});

//  SHOW QUESTION 
app.post("/show-question", async (c) => {
  try {
    const body = await c.req.json();
    const { roundId, questionId } = body as {
      roundId?: number | string;
      questionId?: number;
    };

    console.log("📺 [SHOW QUESTION] Received:", { roundId, questionId });

    if (!roundId || !questionId) {
      console.error("❌ Missing roundId or questionId");
      return c.json(
        { success: false, error: "Missing roundId or questionId" },
        400
      );
    }

    const key = getRoundKey(roundId);
    const prev = roundStates.get(key);

    const next: RoundState = {
      currentQuestionId: questionId,
      isAnswerRevealed: false,
      isTimerRunning: false,
      timeLeft: prev?.timeLeft ?? 30,
      hiddenOptions: [],
    };

    roundStates.set(key, next);

    console.log(`✅ [SHOW QUESTION] Success - Round ${roundId}, Question ${questionId}`);

    return c.json({
      success: true,
      data: next,
    });
  } catch (err) {
    console.error("❌ [SHOW QUESTION] Error:", err);
    return c.json({ success: false, error: "Internal server error" }, 500);
  }
});

// REVEAL ANSWER 
app.post("/reveal-answer", async (c) => {
  try {
    const body = await c.req.json();
    const { roundId, questionId } = body as {
      roundId?: number | string;
      questionId?: number;
    };

    console.log("🔍 [REVEAL ANSWER] Received:", { roundId, questionId });

    if (!roundId || !questionId) {
      console.error("❌ Missing roundId or questionId");
      return c.json(
        { success: false, error: "Missing roundId or questionId" },
        400
      );
    }

    const key = getRoundKey(roundId);
    const prev = roundStates.get(key);

    if (!prev) {
      console.error("❌ No active question");
      return c.json(
        { success: false, error: "No active question" },
        400
      );
    }

    const next: RoundState = {
      ...prev,
      isAnswerRevealed: true,
      isTimerRunning: false,
      timeLeft: prev.timeLeft,
    };

    roundStates.set(key, next);

    console.log(`✅ [REVEAL ANSWER] Success - Round ${roundId}, Question ${questionId}`);

    return c.json({ success: true, data: next });
  } catch (err) {
    console.error("❌ [REVEAL ANSWER] Error:", err);
    return c.json({ success: false, error: "Internal server error" }, 500);
  }
});

//  START TIMER 
app.post("/start-timer", async (c) => {
  try {
    const body = await c.req.json();
    const { roundId, duration } = body as {
      roundId?: number | string;
      duration?: number;
    };

    console.log("⏰ [START TIMER] Received:", { roundId, duration });

    if (!roundId) {
      console.error("❌ Missing roundId");
      return c.json({ success: false, error: "Missing roundId" }, 400);
    }

    const key = getRoundKey(roundId);
    const prev = roundStates.get(key);

    const seconds = duration && duration > 0 ? duration : 30;

    const next: RoundState = {
      currentQuestionId: prev?.currentQuestionId ?? null,
      isAnswerRevealed: prev?.isAnswerRevealed ?? false,
      isTimerRunning: true,
      timeLeft: seconds,
      timerStartTime: Date.now(),
      hiddenOptions: prev?.hiddenOptions ?? [],
    };

    roundStates.set(key, next);

    console.log(`✅ [START TIMER] Success - Round ${roundId}, Duration ${seconds}s`);

    return c.json({ success: true, data: next });
  } catch (err) {
    console.error("❌ [START TIMER] Error:", err);
    return c.json({ success: false, error: "Internal server error" }, 500);
  }
});

// USE 50:50
app.post("/use-5050", async (c) => {
  try {
    const body = await c.req.json();
    const { roundId, questionId, hiddenOptions } = body as {
      roundId?: number | string;
      questionId?: number;
      hiddenOptions?: string[];
    };

    console.log("🎲 [50:50] Received:", { roundId, questionId, hiddenOptions });

    if (!roundId || !questionId || !hiddenOptions) {
      console.error("❌ Missing parameters");
      return c.json(
        { success: false, error: "Missing roundId, questionId, or hiddenOptions" },
        400
      );
    }

    const key = getRoundKey(roundId);
    const prev = roundStates.get(key);

    if (!prev) {
      console.error("❌ No active question");
      return c.json(
        { success: false, error: "No active question" },
        400
      );
    }

    const next: RoundState = {
      ...prev,
      hiddenOptions,
    };

    roundStates.set(key, next);

    console.log(`✅ [50:50] Success - Round ${roundId}, Hidden: ${hiddenOptions.join(', ')}`);

    return c.json({ success: true, data: next });
  } catch (err) {
    console.error("❌ [50:50] Error:", err);
    return c.json({ success: false, error: "Internal server error" }, 500);
  }
});

//  GET ROUND STATE 
app.get("/round/:roundId/state", (c) => {
  try {
    const roundId = c.req.param("roundId");
    const key = getRoundKey(roundId);
    const state = roundStates.get(key);

    if (!state) {
      return c.json({
        success: true,
        data: {
          currentQuestionId: null,
          isAnswerRevealed: false,
          isTimerRunning: false,
          timeLeft: 30,
          hiddenOptions: [],
        } satisfies RoundState,
      });
    }

    const actualTimeLeft = getActualTimeLeft(state);
    
    const responseState: RoundState = {
      ...state,
      timeLeft: actualTimeLeft,
    };

    return c.json({ success: true, data: responseState });
  } catch (err) {
    console.error("❌ [GET STATE] Error:", err);
    return c.json({ success: false, error: "Internal server error" }, 500);
  }
});

//  UPDATE SCORE (NEW) 
app.post("/update-score", async (c) => {
  try {
    const body = await c.req.json();
    const { eventId, roundId, teamId, delta } = body as {
      eventId?: number;
      roundId?: number;
      teamId?: number;
      delta?: number;
    };

    console.log("📊 [UPDATE SCORE] Received:", { eventId, roundId, teamId, delta });

    if (eventId === undefined || roundId === undefined || teamId === undefined || delta === undefined) {
      console.error("❌ Missing parameters");
      return c.json(
        { success: false, error: "Missing required parameters" },
        400
      );
    }

    //  placeholder response
    // Your Next.js API route at /api/score/update should handle the actual database update
    console.log(`✅ [UPDATE SCORE] Acknowledged - Team ${teamId}, Delta: ${delta}`);

    return c.json({
      success: true,
      message: "Score update received. Use /api/score/update for database persistence."
    });
  } catch (err) {
    console.error("❌ [UPDATE SCORE] Error:", err);
    return c.json({ success: false, error: "Internal server error" }, 500);
  }
});

// DEBUG: List all states 
app.get("/debug/states", (c) => {
  const states: Record<string, any> = {};
  roundStates.forEach((value, key) => {
    states[key] = {
      ...value,
      actualTimeLeft: getActualTimeLeft(value),
    };
  });
  return c.json({ states });
});

//  START SERVER 
const port = 3001;
console.log(`🚀 Hono server running at http://localhost:${port}`);
console.log(`📡 Ready to receive quiz commands...`);
console.log(`\n📋 Available endpoints:`);
console.log(`   GET  /health`);
console.log(`   POST /show-question`);
console.log(`   POST /reveal-answer`);
console.log(`   POST /start-timer`);
console.log(`   POST /use-5050`);
console.log(`   POST /update-score`);
console.log(`   GET  /round/:roundId/state`);
console.log(`   GET  /debug/states\n`);

serve({
  fetch: app.fetch,
  port,
});