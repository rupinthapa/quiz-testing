
## Overview

This project is a live Quiz engine used for Astropathshala Space Science Quiz (Antariksha Vigyaan Spardha)
It includes:

Host Panel → controls quiz, timer, 50:50, reveal answer

Screen Panel → students view questions and timer

Scoreboard → displays team rankings (live)

Admin Panel → create events, rounds, questions, teams

Hono Backend Server → manages quiz state (3001)

Next.js Frontend → UI and score updates (3000)


## Quiz Engine Works

### 1: Host Panel


/host/:eventId/round/:roundId

Host can:

Show question

Start timer

Trigger 50:50

Select + reveal answer

Update team scores

Go to next/prev question

### 2: Screen Panel

/screen/:eventId/:roundId

Screen page polls every 1 sec:

GET http://localhost:3001/round/:roundId/state


Shows:

Question

Options

Timer

Reveal Answer

50:50 result

### 3: Scoreboard
/scoreboard/:eventId

Automatically loads teams:

prisma.team.findMany({
  where: { quizEventId: eventId },
  orderBy: { score: "desc" }
})


Auto-refreshes every 2 seconds.

### 4: Score Update

POST /api/score/update

Updates:

Team total score

Round score table

Returns:

Updated teams

Updated roundScores

## Hono Backend API (3001)

/health  : Get Method
/round/:roundId/state : Current Quiz State : Get Method

## Project Testing Checklist

### Step 1 : Start Backend

  npm run server
  http://localhost:3001/health should return { "status": "ok" }

### Step 2 : Start Frontend

  npm run dev
  http://localhost:3000 should open the app

### Step 3 : Test Admin

  http://localhost:3000/admin/events

Create Event

Create Teams

Create Rounds

Add Questions

### Ste4 4 : Test Host Panel
http://localhost:3000/host/1/round/1

Test buttons:

Button	Expected
Show Question	200 OK
Start Timer	timer starts
Reveal	screen shows ✓ / ✗
50:50	hides two wrong options
+Score / -Score	updates immediately

### Step 5 : Test Screen Panel
http://localhost:3000/screen/1/1

Should automatically update based on host.
It only read states

### Step 6 : Test Scoreboard
http://localhost:3000/scoreboard/1

Should Show : 
Correct team names
live score updates
auto-refresh
