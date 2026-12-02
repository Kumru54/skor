import express, { Request, Response } from 'express';
import http from 'http';
import cors from 'cors';
import os from 'os';
import path from 'path';
import { fileURLToPath } from 'url';
import dotenv from 'dotenv';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = process.env.PORT ? parseInt(process.env.PORT, 10) : 3000;

app.use(cors());
app.use((req, res, next) => {
  res.setHeader('Access-Control-Allow-Private-Network', 'true');
  if (req.method === 'OPTIONS') {
    res.sendStatus(204);
    return;
  }
  next();
});
app.use(express.json());

// In-memory Authoritative Match State
interface Player {
  id: string;
  name: string;
  ballColor: 'white' | 'yellow';
  hasDots: boolean;
  score: number;
  currentRun: number;
  highRun: number;
  timeoutsLeft: number;
  innings: number[];
}

interface MatchSettings {
  title: string;
  targetPoints: number;
  hasInningLimit: boolean;
  maxInnings: number;
  shotClockSeconds: number;
  timeoutsAllowed: number;
  timeoutSeconds: number;
  equalizingInning: boolean;
  soundEnabled: boolean;
  voiceAnnouncements: boolean;
}

interface MatchState {
  id: string;
  date: string;
  status: 'warmup' | 'playing' | 'equalizing_turn' | 'shootout' | 'finished';
  settings: MatchSettings;
  players: [Player, Player];
  activePlayerIndex: 0 | 1;
  currentInning: number;
  starterPlayerIndex: 0 | 1;
  winnerIndex: 0 | 1 | null;
  isDraw: boolean;
  shootoutRounds: Array<{ roundNumber: number; playerScores: [number, number] }>;
  shootoutActivePlayerIndex: 0 | 1;
  inningsHistory: unknown[];
  lastUpdated: number;
}

interface TableRoom {
  id: string;
  state: MatchState;
  clients: Set<Response>;
  lastUpdated: number;
}

function createDefaultMatchState(): MatchState {
  return {
    id: `match_${Date.now()}`,
    date: new Date().toISOString(),
    status: 'playing',
    settings: {
      title: '3 Bant Karşılaşması',
      targetPoints: 40,
      hasInningLimit: false,
      maxInnings: 40,
      shotClockSeconds: 40,
      timeoutsAllowed: 2,
      timeoutSeconds: 40,
      equalizingInning: true,
      soundEnabled: true,
      voiceAnnouncements: false,
    },
    players: [
      {
        id: 'player_1',
        name: 'Oyuncu 1',
        ballColor: 'white',
        hasDots: true,
        score: 0,
        currentRun: 0,
        highRun: 0,
        timeoutsLeft: 2,
        innings: [],
      },
      {
        id: 'player_2',
        name: 'Oyuncu 2',
        ballColor: 'yellow',
        hasDots: true,
        score: 0,
        currentRun: 0,
        highRun: 0,
        timeoutsLeft: 2,
        innings: [],
      },
    ],
    activePlayerIndex: 0,
    currentInning: 1,
    starterPlayerIndex: 0,
    winnerIndex: null,
    isDraw: false,
    shootoutRounds: [],
    shootoutActivePlayerIndex: 0,
    inningsHistory: [],
    lastUpdated: Date.now(),
  };
}

const tableRooms = new Map<string, TableRoom>();

function normalizeTableId(raw: unknown): string {
  if (typeof raw !== 'string') return 'default';
  const cleaned = raw.trim().toLowerCase().replace(/[^a-z0-9._-]/g, '-');
  return cleaned || 'default';
}

function getTableRoom(rawTableId?: unknown): TableRoom {
  const tableId = normalizeTableId(rawTableId);
  let room = tableRooms.get(tableId);
  if (!room) {
    room = {
      id: tableId,
      state: createDefaultMatchState(),
      clients: new Set<Response>(),
      lastUpdated: Date.now(),
    };
    tableRooms.set(tableId, room);
  }
  return room;
}

function broadcastMatchUpdate(room: TableRoom, actionType: string = 'update') {
  room.state.lastUpdated = Date.now();
  room.lastUpdated = room.state.lastUpdated;
  const payload = JSON.stringify({ action: actionType, table: room.id, match: room.state });
  for (const client of room.clients) {
    try {
      client.write(`event: match_update\ndata: ${payload}\n\n`);
    } catch {
      room.clients.delete(client);
    }
  }
}

// Keep-alive heartbeat across all rooms
setInterval(() => {
  for (const room of tableRooms.values()) {
    for (const client of room.clients) {
      try {
        client.write(': heartbeat\n\n');
      } catch {
        room.clients.delete(client);
      }
    }
  }
}, 15000);

// Helper to get prioritized local network IPv4 addresses
function getLocalIPAddresses(): string[] {
  const interfaces = os.networkInterfaces();
  const ips: string[] = [];

  for (const name of Object.keys(interfaces)) {
    const ifaceList = interfaces[name];
    if (!ifaceList) continue;
    for (const iface of ifaceList) {
      if (iface.family === 'IPv4' && !iface.internal && !iface.address.startsWith('169.254.')) {
        ips.push(iface.address);
      }
    }
  }

  const scoreIp = (ip: string): number => {
    if (ip.startsWith('192.168.')) return 3;
    if (ip.startsWith('10.')) return 2;
    if (/^172\.(1[6-9]|2\d|3[0-1])\./.test(ip)) return 1;
    return 0;
  };

  ips.sort((a, b) => scoreIp(b) - scoreIp(a));
  return ips;
}

// API Routes
app.get('/api/ip', (req: Request, res: Response) => {
  const localIps = getLocalIPAddresses();
  const hostHeader = req.headers.host || '';
  const isCloudEnv = Boolean(
    process.env.K_SERVICE ||
      process.env.CLOUD_RUN_JOB ||
      hostHeader.includes('run.app')
  );
  res.json({
    ips: localIps,
    port: PORT,
    detectedHost: hostHeader,
    isCloudEnv,
    appUrl:
      process.env.APP_URL ||
      (localIps[0] ? `http://${localIps[0]}:${PORT}` : `http://localhost:${PORT}`),
  });
});

app.get('/api/tables', (_req: Request, res: Response) => {
  const list = Array.from(tableRooms.values()).map((room) => ({
    id: room.id,
    player1: room.state.players[0].name,
    player2: room.state.players[1].name,
    score1: room.state.players[0].score,
    score2: room.state.players[1].score,
    currentInning: room.state.currentInning,
    lastUpdated: room.lastUpdated,
  }));
  res.json({ tables: list });
});

app.get('/api/match', (req: Request, res: Response) => {
  const room = getTableRoom(req.query.table);
  res.json(room.state);
});

app.post('/api/match', (req: Request, res: Response) => {
  const room = getTableRoom(req.query.table || req.body?.table);
  if (req.body && typeof req.body === 'object') {
    const { table: _ignoredTable, ...matchBody } = req.body;
    room.state = {
      ...room.state,
      ...matchBody,
      lastUpdated: Date.now(),
    };
    broadcastMatchUpdate(room, 'sync');
    res.json({ success: true, table: room.id, match: room.state });
  } else {
    res.status(400).json({ error: 'Invalid match state object' });
  }
});

// Update names directly from remote device
app.post('/api/match/names', (req: Request, res: Response) => {
  const room = getTableRoom(req.query.table || req.body?.table);
  const { player1Name, player2Name } = req.body;
  let changed = false;

  if (typeof player1Name === 'string' && player1Name.trim()) {
    room.state.players[0].name = player1Name.trim();
    changed = true;
  }
  if (typeof player2Name === 'string' && player2Name.trim()) {
    room.state.players[1].name = player2Name.trim();
    changed = true;
  }

  if (changed) {
    broadcastMatchUpdate(room, 'names_updated');
  }

  res.json({
    success: true,
    table: room.id,
    player1: room.state.players[0].name,
    player2: room.state.players[1].name,
  });
});

// Remote referee actions
app.post('/api/match/action', (req: Request, res: Response) => {
  const room = getTableRoom(req.query.table || req.body?.table);
  const currentMatchState = room.state;
  const { action, playerIndex, delta, matchSettings } = req.body;

  if (action === 'add_point') {
    const targetIdx = playerIndex !== undefined ? playerIndex : currentMatchState.activePlayerIndex;
    const player = currentMatchState.players[targetIdx];
    const d = delta !== undefined ? delta : 1;
    player.currentRun = Math.max(0, player.currentRun + d);

    broadcastMatchUpdate(room, 'point_added');
    return res.json({ success: true, table: room.id, match: currentMatchState });
  }

  if (action === 'end_turn') {
    const currentActive = currentMatchState.activePlayerIndex;
    const activePlayer = currentMatchState.players[currentActive];
    const run = activePlayer.currentRun;

    activePlayer.score += run;
    if (run > activePlayer.highRun) {
      activePlayer.highRun = run;
    }

    activePlayer.innings.push(run);
    activePlayer.currentRun = 0;

    if (currentMatchState.status === 'equalizing_turn') {
      const p1 = currentMatchState.players[0];
      const p2 = currentMatchState.players[1];
      currentMatchState.status = 'finished';
      if (p1.score === p2.score) {
        currentMatchState.isDraw = true;
        currentMatchState.winnerIndex = null;
      } else {
        currentMatchState.winnerIndex = p1.score > p2.score ? 0 : 1;
      }
      broadcastMatchUpdate(room, 'turn_ended');
      return res.json({ success: true, table: room.id, match: currentMatchState });
    }

    if (activePlayer.score >= currentMatchState.settings.targetPoints) {
      if (
        currentActive === currentMatchState.starterPlayerIndex &&
        currentMatchState.settings.equalizingInning
      ) {
        currentMatchState.status = 'equalizing_turn';
        currentMatchState.activePlayerIndex = currentMatchState.starterPlayerIndex === 0 ? 1 : 0;
        broadcastMatchUpdate(room, 'turn_ended');
        return res.json({ success: true, table: room.id, match: currentMatchState });
      } else {
        currentMatchState.status = 'finished';
        currentMatchState.winnerIndex = currentActive;
        broadcastMatchUpdate(room, 'turn_ended');
        return res.json({ success: true, table: room.id, match: currentMatchState });
      }
    }

    const isSecondPlayer = currentActive !== currentMatchState.starterPlayerIndex;
    if (isSecondPlayer) {
      currentMatchState.currentInning += 1;

      if (
        currentMatchState.settings.hasInningLimit &&
        currentMatchState.currentInning > currentMatchState.settings.maxInnings
      ) {
        const p1 = currentMatchState.players[0];
        const p2 = currentMatchState.players[1];
        currentMatchState.status = 'finished';
        if (p1.score === p2.score) {
          currentMatchState.isDraw = true;
          currentMatchState.winnerIndex = null;
        } else {
          currentMatchState.winnerIndex = p1.score > p2.score ? 0 : 1;
        }
        broadcastMatchUpdate(room, 'turn_ended');
        return res.json({ success: true, table: room.id, match: currentMatchState });
      }
    }

    currentMatchState.activePlayerIndex = currentActive === 0 ? 1 : 0;
    broadcastMatchUpdate(room, 'turn_ended');
    return res.json({ success: true, table: room.id, match: currentMatchState });
  }

  if (action === 'timeout') {
    const targetIdx = playerIndex !== undefined ? playerIndex : currentMatchState.activePlayerIndex;
    const player = currentMatchState.players[targetIdx];
    if (player.timeoutsLeft > 0) {
      player.timeoutsLeft -= 1;
      broadcastMatchUpdate(room, 'timeout_used');
    }
    return res.json({ success: true, table: room.id, match: currentMatchState });
  }

  if (action === 'switch_balls') {
    const p1Ball = currentMatchState.players[0].ballColor;
    currentMatchState.players[0].ballColor = p1Ball === 'white' ? 'yellow' : 'white';
    currentMatchState.players[1].ballColor = p1Ball === 'white' ? 'white' : 'yellow';
    broadcastMatchUpdate(room, 'balls_switched');
    return res.json({ success: true, table: room.id, match: currentMatchState });
  }

  if (action === 'reset_match') {
    const s = matchSettings || currentMatchState.settings;
    room.state = {
      ...currentMatchState,
      id: `match_${Date.now()}`,
      date: new Date().toISOString(),
      status: 'playing',
      settings: s,
      players: [
        {
          ...currentMatchState.players[0],
          score: 0,
          currentRun: 0,
          highRun: 0,
          timeoutsLeft: s.timeoutsAllowed,
          innings: [],
        },
        {
          ...currentMatchState.players[1],
          score: 0,
          currentRun: 0,
          highRun: 0,
          timeoutsLeft: s.timeoutsAllowed,
          innings: [],
        },
      ],
      currentInning: 1,
      activePlayerIndex: 0,
      starterPlayerIndex: 0,
      winnerIndex: null,
      isDraw: false,
    };
    broadcastMatchUpdate(room, 'match_reset');
    return res.json({ success: true, table: room.id, match: room.state });
  }

  res.status(400).json({ error: 'Unknown action' });
});

// SSE endpoint for live sync
app.get('/api/events', (req: Request, res: Response) => {
  const room = getTableRoom(req.query.table);
  res.setHeader('Content-Type', 'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache');
  res.setHeader('Connection', 'keep-alive');
  res.flushHeaders();

  // Send initial state immediately
  res.write(
    `event: match_update\ndata: ${JSON.stringify({ action: 'init', table: room.id, match: room.state })}\n\n`
  );

  room.clients.add(res);

  req.on('close', () => {
    room.clients.delete(res);
  });
});

// Vite Middleware integration for dev / static for prod
async function startServer() {
  const httpServer = http.createServer(app);

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        allowedHosts: true,
        ws: {
          server: httpServer,
        },
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (req: Request, res: Response) => {
      res.sendFile(path.resolve(distPath, 'index.html'));
    });
  }

  httpServer.listen(PORT, '0.0.0.0', () => {
    const localIps = getLocalIPAddresses();
    console.log(`[Scoreboard Server] Running at http://localhost:${PORT}`);
    localIps.forEach((ip) => {
      console.log(`[Scoreboard Server] Network accessible at http://${ip}:${PORT}`);
    });
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
});
