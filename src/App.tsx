import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
  Volume2,
  VolumeX,
  Maximize2,
  Minimize2,
  Settings as SettingsIcon,
  FileText,
  History as HistoryIcon,
  RotateCcw,
  Undo2,
  Redo2,
  Keyboard,
  Clock,
  ArrowRight,
  Sparkles,
  Trophy,
  Wifi,
} from 'lucide-react';
import {
  MatchState,
  MatchSettings,
  Player,
  SavedMatchSummary,
} from './types/billiards';
import {
  createInitialMatch,
  loadCurrentMatch,
  saveCurrentMatch,
  saveCompletedMatch,
  loadMatchHistory,
  deleteMatchFromHistory,
  clearMatchHistory,
  saveSettings,
} from './utils/storage';
import { sounds } from './utils/sound';
import { PlayerCard } from './components/PlayerCard';
import { ShotClock } from './components/ShotClock';
import { BilliardBall } from './components/BilliardBall';
import { MatchSheetModal } from './components/MatchSheetModal';
import { SettingsModal } from './components/SettingsModal';
import { HistoryModal } from './components/HistoryModal';
import { WinnerModal } from './components/WinnerModal';
import { ShortcutsModal } from './components/ShortcutsModal';
import { ShootoutModal } from './components/ShootoutModal';
import { RemoteConnectModal } from './components/RemoteConnectModal';
import { RemoteAdminView } from './components/RemoteAdminView';
import { PWAInstallButton } from './components/PWAInstallButton';
import { OfflineIndicator } from './components/OfflineIndicator';
import {
  getCachedApiBaseUrl,
  getInitialTableId,
  persistTableId,
  resolveApiBaseUrl,
} from './utils/network';

declare global {
  interface Window {
    __handleTvRemoteKey?: (action: string) => void;
    AndroidRemote?: {
      setInterceptRemoteKeys?: (intercept: boolean) => void;
      setModalOpen?: (isOpen: boolean) => void;
    };
  }
}

export default function App() {
  // Load state or fallback
  const [match, setMatch] = useState<MatchState>(() => {
    return loadCurrentMatch() || createInitialMatch();
  });

  // Undo & Redo Stacks
  const [undoStack, setUndoStack] = useState<MatchState[]>([]);
  const [redoStack, setRedoStack] = useState<MatchState[]>([]);

  // Shot Clock State
  const [clockSeconds, setClockSeconds] = useState<number>(() => match.settings.shotClockSeconds);
  const [isClockRunning, setIsClockRunning] = useState<boolean>(false);
  const [isExtraTime, setIsExtraTime] = useState<boolean>(false);

  // Modals
  const [isSheetOpen, setIsSheetOpen] = useState(false);
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [isHistoryOpen, setIsHistoryOpen] = useState(false);
  const [isShortcutsOpen, setIsShortcutsOpen] = useState(false);
  const [isWinnerOpen, setIsWinnerOpen] = useState(false);
  const [isShootoutOpen, setIsShootoutOpen] = useState(false);
  const [isRemoteConnectOpen, setIsRemoteConnectOpen] = useState(false);

  // View Mode: 'scoreboard' (for TV/Table display) or 'remote_admin' (for phones connecting via URL)
  const [viewMode, setViewMode] = useState<'scoreboard' | 'remote_admin'>(() => {
    if (typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search);
      return params.get('mode') === 'remote' || params.get('admin') === 'true'
        ? 'remote_admin'
        : 'scoreboard';
    }
    return 'scoreboard';
  });

  // Fullscreen state
  const [isFullscreen, setIsFullscreen] = useState(false);

  // Table / Room ID for multi-table setups
  const [tableId, setTableId] = useState<string>(() => getInitialTableId());

  const handleUpdateTableId = useCallback((nextId: string) => {
    const saved = persistTableId(nextId);
    setTableId(saved);
  }, []);

  const [apiBase, setApiBase] = useState<string>(() => getCachedApiBaseUrl());

  useEffect(() => {
    resolveApiBaseUrl().then((resolved) => {
      setApiBase(resolved);
    });
  }, []);

  const isRemoteUpdateRef = useRef<boolean>(false);

  // Real-Time SSE Synchronization with Server (e.g. when names or scores entered from PC/phone)
  useEffect(() => {
    let es: EventSource | null = null;
    try {
      es = new EventSource(`${apiBase}/api/events?table=${encodeURIComponent(tableId)}`);
      es.addEventListener('match_update', (event) => {
        try {
          const payload = JSON.parse(event.data);
          if (payload.match) {
            const incoming = payload.match as MatchState;
            const action = payload.action as string | undefined;

            setMatch((prev) => {
              // On initial SSE connect, don't overwrite an active local match with an empty freshly-booted server state
              if (action === 'init') {
                const prevHasProgress =
                  prev.players[0].score > 0 ||
                  prev.players[1].score > 0 ||
                  prev.players[0].currentRun > 0 ||
                  prev.players[1].currentRun > 0 ||
                  prev.players[0].innings.length > 0 ||
                  prev.players[1].innings.length > 0;
                const incomingIsEmpty =
                  incoming.players[0].score === 0 &&
                  incoming.players[1].score === 0 &&
                  incoming.players[0].currentRun === 0 &&
                  incoming.players[1].currentRun === 0 &&
                  incoming.players[0].innings.length === 0 &&
                  incoming.players[1].innings.length === 0;
                if (prevHasProgress && incomingIsEmpty) {
                  return prev;
                }
              }

              // Update state if modified remotely
              const namesChanged =
                incoming.players[0].name !== prev.players[0].name ||
                incoming.players[1].name !== prev.players[1].name;
              const scoresChanged =
                incoming.players[0].score !== prev.players[0].score ||
                incoming.players[1].score !== prev.players[1].score ||
                incoming.players[0].currentRun !== prev.players[0].currentRun ||
                incoming.players[1].currentRun !== prev.players[1].currentRun ||
                incoming.players[0].ballColor !== prev.players[0].ballColor ||
                incoming.players[0].timeoutsLeft !== prev.players[0].timeoutsLeft ||
                incoming.players[1].timeoutsLeft !== prev.players[1].timeoutsLeft;
              const inningChanged =
                incoming.currentInning !== prev.currentInning ||
                incoming.activePlayerIndex !== prev.activePlayerIndex;

              if (namesChanged || scoresChanged || inningChanged || incoming.status !== prev.status) {
                isRemoteUpdateRef.current = true;
                return {
                  ...incoming,
                  settings: {
                    ...prev.settings,
                    ...incoming.settings,
                  },
                };
              }
              return prev;
            });
          }
        } catch {
          // ignore
        }
      });
    } catch {
      // ignore
    }

    return () => {
      if (es) es.close();
    };
  }, [tableId, apiBase]);

  // Debounced sync state to server so rapid V+/V- presses are never dropped
  useEffect(() => {
    if (isRemoteUpdateRef.current) {
      isRemoteUpdateRef.current = false;
      return;
    }
    const timer = setTimeout(() => {
      fetch(`${apiBase}/api/match?table=${encodeURIComponent(tableId)}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...match, table: tableId }),
      }).catch(() => {});
    }, 120);
    return () => clearTimeout(timer);
  }, [match, tableId, apiBase]);

  // Sound sync
  useEffect(() => {
    sounds.setSoundEnabled(match.settings.soundEnabled);
    sounds.setVoiceEnabled(match.settings.voiceAnnouncements);
  }, [match.settings.soundEnabled, match.settings.voiceAnnouncements]);

  // Save current match whenever state updates
  useEffect(() => {
    saveCurrentMatch(match);
  }, [match]);

  // Check if match won
  useEffect(() => {
    if (match.status === 'finished') {
      setIsClockRunning(false);
      setIsWinnerOpen(true);
      saveCompletedMatch(match);
    }
  }, [match.status]);

  // Shot Clock countdown timer tick
  useEffect(() => {
    if (!isClockRunning || match.settings.shotClockSeconds === 0) return;

    const timer = setInterval(() => {
      setClockSeconds((prev) => {
        if (prev <= 1) {
          setIsClockRunning(false);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    return () => clearInterval(timer);
  }, [isClockRunning, match.settings.shotClockSeconds]);

  // Reset clock helper
  const resetClock = useCallback(
    (autoStart = false) => {
      setClockSeconds(match.settings.shotClockSeconds);
      setIsExtraTime(false);
      setIsClockRunning(autoStart && match.settings.shotClockSeconds > 0);
    },
    [match.settings.shotClockSeconds]
  );

  // Push state to undo stack before mutations
  const pushUndo = useCallback(
    (currentState: MatchState) => {
      setUndoStack((prev) => [...prev.slice(-20), JSON.parse(JSON.stringify(currentState))]);
      setRedoStack([]); // clear redo on new action
    },
    []
  );

  // Handle Undo
  const handleUndo = useCallback(() => {
    if (undoStack.length === 0) return;
    const previous = undoStack[undoStack.length - 1];
    setUndoStack((prev) => prev.slice(0, -1));
    setRedoStack((prev) => [...prev, JSON.parse(JSON.stringify(match))]);
    setMatch(previous);
    sounds.playUndo();
  }, [undoStack, match]);

  // Handle Redo
  const handleRedo = useCallback(() => {
    if (redoStack.length === 0) return;
    const next = redoStack[redoStack.length - 1];
    setRedoStack((prev) => prev.slice(0, -1));
    setUndoStack((prev) => [...prev, JSON.parse(JSON.stringify(match))]);
    setMatch(next);
    sounds.playPoint();
  }, [redoStack, match]);

  // Add or subtract points for active player's current inning run (Seri)
  // Points are committed to total score when switching to the other player
  const handleAddPoint = useCallback(
    (delta: number) => {
      if (match.status === 'finished') return;

      pushUndo(match);

      setMatch((prev) => {
        const nextState = JSON.parse(JSON.stringify(prev)) as MatchState;
        const player = nextState.players[nextState.activePlayerIndex];
        const nextRun = Math.max(0, player.currentRun + delta);

        player.currentRun = nextRun;

        // Sound effect
        if (delta > 0) {
          sounds.playPoint();
        } else {
          sounds.playUndo();
        }

        return nextState;
      });
    },
    [match, pushUndo]
  );

  // End Inning / Pass Turn: Commit currentRun (Seri) to score and switch player
  const handleEndTurn = useCallback(() => {
    if (match.status === 'finished') return;

    pushUndo(match);

    setMatch((prev) => {
      const nextState = JSON.parse(JSON.stringify(prev)) as MatchState;
      const currentActive = nextState.activePlayerIndex;
      const activePlayer = nextState.players[currentActive];
      const run = activePlayer.currentRun;

      // Add current inning run (seri) to player's total score
      activePlayer.score += run;
      if (run > activePlayer.highRun) {
        activePlayer.highRun = run;
      }

      // Save this inning's run
      activePlayer.innings.push(run);
      activePlayer.currentRun = 0;

      // Check if equalizing turn was active and now finished
      if (nextState.status === 'equalizing_turn') {
        const p1 = nextState.players[0];
        const p2 = nextState.players[1];
        nextState.status = 'finished';
        if (p1.score === p2.score) {
          nextState.isDraw = true;
          nextState.winnerIndex = null;
        } else if (p1.score > p2.score) {
          nextState.winnerIndex = 0;
        } else {
          nextState.winnerIndex = 1;
        }
        return nextState;
      }

      // Check target point reached after committing the inning's run
      const target = nextState.settings.targetPoints;
      if (activePlayer.score >= target) {
        if (
          currentActive === nextState.starterPlayerIndex &&
          nextState.settings.equalizingInning
        ) {
          // Starter reached target first; opponent gets equalizing inning
          nextState.status = 'equalizing_turn';
          nextState.activePlayerIndex = nextState.starterPlayerIndex === 0 ? 1 : 0;
          sounds.playSwitchTurn();
          return nextState;
        } else {
          // Match won
          nextState.status = 'finished';
          nextState.winnerIndex = currentActive;
          return nextState;
        }
      }

      // Check inning counter
      // If the second player just finished, the round/inning increments!
      const isSecondPlayer = currentActive !== nextState.starterPlayerIndex;
      if (isSecondPlayer) {
        nextState.currentInning += 1;

        // Check if max innings limit reached
        if (
          nextState.settings.hasInningLimit &&
          nextState.currentInning > nextState.settings.maxInnings
        ) {
          const p1 = nextState.players[0];
          const p2 = nextState.players[1];
          nextState.status = 'finished';
          if (p1.score === p2.score) {
            nextState.isDraw = true;
            nextState.winnerIndex = null;
          } else {
            nextState.winnerIndex = p1.score > p2.score ? 0 : 1;
          }
          return nextState;
        }
      }

      // Switch active player
      nextState.activePlayerIndex = currentActive === 0 ? 1 : 0;
      sounds.playSwitchTurn();
      return nextState;
    });

    // Reset shot clock and restart for next player
    resetClock(true);
  }, [match, pushUndo, resetClock]);

  // Use Timeout
  const handleUseTimeout = useCallback(
    (playerIdx?: 0 | 1) => {
      const targetIdx = playerIdx !== undefined ? playerIdx : match.activePlayerIndex;
      const player = match.players[targetIdx];

      if (player.timeoutsLeft <= 0) return;

      pushUndo(match);

      setMatch((prev) => {
        const nextState = JSON.parse(JSON.stringify(prev)) as MatchState;
        nextState.players[targetIdx].timeoutsLeft = Math.max(
          0,
          nextState.players[targetIdx].timeoutsLeft - 1
        );
        return nextState;
      });

      // Add extra time to clock if shot clock is enabled
      if (match.settings.shotClockSeconds > 0) {
        setClockSeconds((prev) => prev + match.settings.timeoutSeconds);
        setIsExtraTime(true);
        setIsClockRunning(true);
      }
      sounds.playTimeoutChime();
    },
    [match, pushUndo]
  );

  // Switch ball colors between players
  const handleToggleBall = useCallback(() => {
    pushUndo(match);
    setMatch((prev) => {
      const nextState = JSON.parse(JSON.stringify(prev)) as MatchState;
      const p1Ball = nextState.players[0].ballColor;
      nextState.players[0].ballColor = p1Ball === 'white' ? 'yellow' : 'white';
      nextState.players[1].ballColor = p1Ball === 'white' ? 'white' : 'yellow';
      return nextState;
    });
  }, [match, pushUndo]);

  // Edit player name
  const handleUpdatePlayerName = useCallback(
    (playerIdx: 0 | 1, newName: string) => {
      setMatch((prev) => {
        const nextState = JSON.parse(JSON.stringify(prev)) as MatchState;
        nextState.players[playerIdx].name = newName;
        return nextState;
      });
    },
    []
  );

  // Fullscreen toggle
  const toggleFullscreen = useCallback(() => {
    if (!document.fullscreenElement) {
      document.documentElement.requestFullscreen().catch(() => {});
      setIsFullscreen(true);
    } else {
      if (document.exitFullscreen) {
        document.exitFullscreen().catch(() => {});
      }
      setIsFullscreen(false);
    }
  }, []);

  // Update Inning score from Scoresheet modal
  const handleUpdateInningScore = useCallback(
    (playerIdx: 0 | 1, inningIdx: number, newScore: number) => {
      pushUndo(match);
      setMatch((prev) => {
        const nextState = JSON.parse(JSON.stringify(prev)) as MatchState;
        const player = nextState.players[playerIdx];
        if (inningIdx < player.innings.length) {
          player.innings[inningIdx] = newScore;
          // Recalculate total score and high run from committed innings
          player.score = player.innings.reduce((acc, curr) => acc + curr, 0);
          player.highRun = Math.max(...player.innings, 0);
        }
        return nextState;
      });
    },
    [match, pushUndo]
  );

  // Save Settings from modal
  const handleSaveSettings = useCallback(
    (
      newSettings: MatchSettings,
      newPlayers: [Player, Player],
      newStarter: 0 | 1,
      shouldResetMatch: boolean
    ) => {
      saveSettings(newSettings);
      if (shouldResetMatch) {
        const newMatch = createInitialMatch(newSettings);
        newMatch.players[0].name = newPlayers[0].name;
        newMatch.players[1].name = newPlayers[1].name;
        newMatch.starterPlayerIndex = newStarter;
        newMatch.activePlayerIndex = newStarter;
        setMatch(newMatch);
        setUndoStack([]);
        setRedoStack([]);
        setClockSeconds(newSettings.shotClockSeconds);
        setIsClockRunning(false);
        setIsExtraTime(false);
      } else {
        if (newSettings.shotClockSeconds === 0) {
          setIsClockRunning(false);
          setClockSeconds(0);
          setIsExtraTime(false);
        } else if (newSettings.shotClockSeconds !== match.settings.shotClockSeconds) {
          setClockSeconds(newSettings.shotClockSeconds);
          setIsClockRunning(false);
          setIsExtraTime(false);
        }
        setMatch((prev) => {
          return {
            ...prev,
            settings: newSettings,
            starterPlayerIndex: newStarter,
            players: [
              { ...prev.players[0], name: newPlayers[0].name },
              { ...prev.players[1], name: newPlayers[1].name },
            ],
          };
        });
      }
    },
    [match.settings.shotClockSeconds]
  );

  // Start a rematch
  const handleStartRematch = useCallback(() => {
    const fresh = createInitialMatch(match.settings);
    fresh.players[0].name = match.players[0].name;
    fresh.players[1].name = match.players[1].name;
    // Alternate starter
    fresh.starterPlayerIndex = match.starterPlayerIndex === 0 ? 1 : 0;
    fresh.activePlayerIndex = fresh.starterPlayerIndex;
    setMatch(fresh);
    setUndoStack([]);
    setRedoStack([]);
    resetClock(false);
    setIsWinnerOpen(false);
  }, [match.settings, match.players, match.starterPlayerIndex, resetClock]);

  // Finish Shootout
  const handleFinishShootout = useCallback((winnerIdx: 0 | 1) => {
    setMatch((prev) => ({
      ...prev,
      status: 'finished',
      winnerIndex: winnerIdx,
      isDraw: false,
    }));
    setIsShootoutOpen(false);
    setIsWinnerOpen(true);
  }, []);

  const isAnyModalOpen =
    isSheetOpen ||
    isSettingsOpen ||
    isHistoryOpen ||
    isShortcutsOpen ||
    isWinnerOpen ||
    isShootoutOpen ||
    isRemoteConnectOpen;

  const closeAllModals = useCallback(() => {
    setIsSheetOpen(false);
    setIsSettingsOpen(false);
    setIsHistoryOpen(false);
    setIsShortcutsOpen(false);
    setIsWinnerOpen(false);
    setIsShootoutOpen(false);
    setIsRemoteConnectOpen(false);
  }, []);

  // Sync TV Stick native Android key interception state
  useEffect(() => {
    const syncAndroidRemoteBridge = () => {
      const activeEl = document.activeElement;
      const isEditingText = Boolean(
        activeEl &&
          (activeEl.tagName === 'INPUT' ||
            activeEl.tagName === 'TEXTAREA' ||
            activeEl.tagName === 'SELECT' ||
            (activeEl instanceof HTMLElement && activeEl.isContentEditable))
      );
      const shouldIntercept =
        viewMode === 'scoreboard' && !isAnyModalOpen && !isEditingText;

      window.AndroidRemote?.setModalOpen?.(isAnyModalOpen);
      window.AndroidRemote?.setInterceptRemoteKeys?.(shouldIntercept);
    };

    syncAndroidRemoteBridge();
    document.addEventListener('focusin', syncAndroidRemoteBridge);
    document.addEventListener('focusout', syncAndroidRemoteBridge);
    return () => {
      document.removeEventListener('focusin', syncAndroidRemoteBridge);
      document.removeEventListener('focusout', syncAndroidRemoteBridge);
    };
  }, [isAnyModalOpen, viewMode]);

  // Direct handler called by Android TV Stick native dispatchKeyEvent bridge
  useEffect(() => {
    window.__handleTvRemoteKey = (action: string) => {
      if (action === 'CLOSE_MODAL') {
        closeAllModals();
        return;
      }
      if (action === 'TOGGLE_SETTINGS') {
        if (viewMode === 'scoreboard') {
          setIsSettingsOpen((prev) => !prev);
        }
        return;
      }

      if (viewMode !== 'scoreboard' || isAnyModalOpen) {
        return;
      }

      switch (action) {
        case 'ADD_POINT':
          handleAddPoint(1);
          break;
        case 'SUB_POINT':
          handleAddPoint(-1);
          break;
        case 'OK':
          handleEndTurn();
          break;
        case 'UNDO':
          handleUndo();
          break;
        case 'REDO':
          handleRedo();
          break;
        case 'TOGGLE_CLOCK':
          if (match.settings.shotClockSeconds > 0) {
            setIsClockRunning((prev) => !prev);
          }
          break;
      }
    };

    return () => {
      delete window.__handleTvRemoteKey;
    };
  }, [
    viewMode,
    isAnyModalOpen,
    closeAllModals,
    handleAddPoint,
    handleEndTurn,
    handleUndo,
    handleRedo,
    match.settings.shotClockSeconds,
  ]);

  // Global Keyboard & Remote Control Shortcuts (PC, PWA, TV Browser & Older WebViews)
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      // Don't intercept when user is typing in an input
      const activeEl = document.activeElement;
      if (
        activeEl &&
        (activeEl.tagName === 'INPUT' ||
          activeEl.tagName === 'TEXTAREA' ||
          activeEl.tagName === 'SELECT' ||
          (activeEl instanceof HTMLElement && activeEl.isContentEditable))
      ) {
        return;
      }

      const key = e.key || '';
      const code = e.code || '';
      const keyCode = e.keyCode || e.which || 0;

      // ESC / GoBack -> Açık pencereyi kapat
      if (key === 'Escape' || key === 'GoBack' || keyCode === 27) {
        if (isAnyModalOpen) {
          e.preventDefault();
          closeAllModals();
        }
        return;
      }

      if (viewMode !== 'scoreboard') {
        return;
      }

      // HOME / MENU / SETTINGS Tuşu -> Ayarlar Menüsünü Aç / Kapat
      if (
        key === 'Home' ||
        code === 'Home' ||
        key === 'BrowserHome' ||
        key === 'ContextMenu' ||
        key === 'Menu' ||
        key === 'Settings' ||
        key === 'Info' ||
        key === 'F10' ||
        keyCode === 36 ||
        keyCode === 82 ||
        keyCode === 93 ||
        keyCode === 121
      ) {
        e.preventDefault();
        setIsSettingsOpen((prev) => !prev);
        return;
      }

      // Modal açıkken arka planda skor değişimini engelle
      if (isAnyModalOpen) {
        return;
      }

      // Aşağı Ok (ArrowDown) -> Geri Al (Undo)
      if (
        key === 'ArrowDown' ||
        code === 'ArrowDown' ||
        keyCode === 40 ||
        (e.ctrlKey && (key === 'z' || key === 'Z'))
      ) {
        e.preventDefault();
        handleUndo();
        return;
      }

      // Yukarı Ok (ArrowUp) -> İleri Al (Redo)
      if (
        key === 'ArrowUp' ||
        code === 'ArrowUp' ||
        keyCode === 38 ||
        (e.ctrlKey && (key === 'y' || key === 'Y'))
      ) {
        e.preventDefault();
        handleRedo();
        return;
      }

      // Remote V+ / Sağ Ok / Kanal+ -> +1 Sayı Ekle
      if (
        key === 'AudioVolumeUp' ||
        key === 'VolumeUp' ||
        code === 'AudioVolumeUp' ||
        key === 'ChannelUp' ||
        key === 'PageUp' ||
        code === 'PageUp' ||
        key === 'ArrowRight' ||
        code === 'ArrowRight' ||
        key === 'MediaTrackNext' ||
        key === '+' ||
        key === '=' ||
        code === 'NumpadAdd' ||
        key === ' ' ||
        code === 'Space' ||
        keyCode === 24 ||
        keyCode === 32 ||
        keyCode === 33 ||
        keyCode === 39 ||
        keyCode === 107 ||
        keyCode === 166 ||
        keyCode === 175 ||
        keyCode === 176 ||
        keyCode === 183 ||
        keyCode === 187 ||
        keyCode === 427
      ) {
        e.preventDefault();
        handleAddPoint(1);
        return;
      }

      // Remote V- / Sol Ok / Kanal- -> -1 Sayı Eksilt
      if (
        key === 'AudioVolumeDown' ||
        key === 'VolumeDown' ||
        code === 'AudioVolumeDown' ||
        key === 'ChannelDown' ||
        key === 'PageDown' ||
        code === 'PageDown' ||
        key === 'ArrowLeft' ||
        code === 'ArrowLeft' ||
        key === 'MediaTrackPrevious' ||
        key === '-' ||
        key === '_' ||
        code === 'NumpadSubtract' ||
        key === 'Backspace' ||
        keyCode === 8 ||
        keyCode === 25 ||
        keyCode === 34 ||
        keyCode === 37 ||
        keyCode === 109 ||
        keyCode === 167 ||
        keyCode === 174 ||
        keyCode === 177 ||
        keyCode === 182 ||
        keyCode === 189 ||
        keyCode === 428
      ) {
        e.preventDefault();
        handleAddPoint(-1);
        return;
      }

      // Remote OK -> Diğer Oyuncuya Geç (İsteka Bitir)
      if (
        key === 'Enter' ||
        code === 'Enter' ||
        code === 'NumpadEnter' ||
        key === 'Select' ||
        code === 'Select' ||
        key === 'Ok' ||
        key === 'OK' ||
        key === 'Accept' ||
        keyCode === 13 ||
        keyCode === 23 ||
        keyCode === 66 ||
        keyCode === 160
      ) {
        e.preventDefault();
        handleEndTurn();
        return;
      }

      // Supplementary shortcuts
      if (key === 'p' || key === 'P') {
        e.preventDefault();
        if (match.settings.shotClockSeconds > 0) {
          setIsClockRunning((prev) => !prev);
        }
      } else if (key === 'r' || key === 'R') {
        e.preventDefault();
        resetClock(false);
      } else if (key === 'm' || key === 'M') {
        e.preventDefault();
        handleUseTimeout();
      } else if (key === 'Tab') {
        e.preventDefault();
        if (match.players[match.activePlayerIndex].currentRun > 0) {
          handleEndTurn();
        } else {
          // Switch player
          setMatch((prev) => ({
            ...prev,
            activePlayerIndex: prev.activePlayerIndex === 0 ? 1 : 0,
          }));
          sounds.playSwitchTurn();
          resetClock(true);
        }
      } else if (key === 'f' || key === 'F') {
        e.preventDefault();
        toggleFullscreen();
      }
    };

    if (viewMode === 'scoreboard' && !isAnyModalOpen) {
      if (document.body) {
        document.body.tabIndex = -1;
        if (!document.activeElement || document.activeElement === document.documentElement) {
          document.body.focus({ preventScroll: true });
        }
      }
    }

    document.addEventListener('keydown', handleKeyDown, true);
    return () => document.removeEventListener('keydown', handleKeyDown, true);
  }, [
    viewMode,
    isAnyModalOpen,
    closeAllModals,
    match.players,
    match.activePlayerIndex,
    match.settings.shotClockSeconds,
    handleAddPoint,
    handleEndTurn,
    handleUndo,
    handleRedo,
    handleUseTimeout,
    resetClock,
    toggleFullscreen,
  ]);

  const p1 = match.players[0];
  const p2 = match.players[1];

  // If in Remote Controller mode (opened on PC/smartphone/tablet via IP / QR Code)
  if (viewMode === 'remote_admin') {
    return (
      <RemoteAdminView
        onBackToScoreboard={() => setViewMode('scoreboard')}
        initialTableId={tableId}
      />
    );
  }

  return (
    <div className="min-h-screen bg-neutral-950 text-neutral-100 flex flex-col justify-between selection:bg-emerald-500 selection:text-white">
      {/* Top Bar Contract: Zone 1 (Wordmark) - Zone 2 (Match links/nav) - Zone 3 (Primary CTA) */}
      <header className="flex items-center justify-between gap-4 md:gap-8 px-4 md:px-8 py-3.5 border-b border-neutral-800/80 bg-neutral-950/80 backdrop-blur-md sticky top-0 z-30">
        {/* Zone 1: Single text element wordmark */}
        <div className="flex items-center gap-3 shrink-0">
          <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-emerald-500 to-teal-700 flex items-center justify-center shadow-lg shadow-emerald-950/50">
            <BilliardBall type="red" size="xs" />
          </div>
          <span className="text-base md:text-lg font-extrabold tracking-tight text-white whitespace-nowrap shrink-0">
            3 Bant Skorboard
          </span>
        </div>

        {/* Zone 2: Navigation & Status Links */}
        <nav className="flex items-center gap-2 sm:gap-4 text-xs font-medium text-neutral-400">
          {/* Match Inning & Target info */}
          <div className="hidden sm:flex items-center gap-2 px-3 py-1 rounded-full bg-neutral-900 border border-neutral-800 text-neutral-300">
            <span>İsteka: <strong className="text-white font-scoreboard text-base">{match.currentInning}</strong></span>
            <span>·</span>
            <span>Hedef: <strong className="text-emerald-400 font-scoreboard text-base">{match.settings.targetPoints}</strong></span>
            {match.settings.hasInningLimit && (
              <>
                <span>·</span>
                <span>Limit: <strong className="text-amber-400">{match.settings.maxInnings}</strong></span>
              </>
            )}
          </div>

          {/* Remote Connect / IP button */}
          <button
            onClick={() => setIsRemoteConnectOpen(true)}
            className="px-3 py-1.5 rounded-xl bg-neutral-900 hover:bg-neutral-800 text-emerald-400 hover:text-emerald-300 border border-emerald-800/60 flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 shadow-sm"
            title="Uzaktan Bağlantı & IP ile İsim Girişi"
          >
            <Wifi className="w-4 h-4 text-emerald-400" />
            <span className="hidden sm:inline">Uzaktan Bağlantı / IP</span>
          </button>

          {/* Sound Toggle */}
          <button
            onClick={() => {
              setMatch((prev) => ({
                ...prev,
                settings: {
                  ...prev.settings,
                  soundEnabled: !prev.settings.soundEnabled,
                },
              }));
            }}
            className="p-2 rounded-xl bg-neutral-900 hover:bg-neutral-800 text-neutral-300 hover:text-white border border-neutral-800 transition-colors"
            title={match.settings.soundEnabled ? 'Sesi Kapat' : 'Sesi Aç'}
            aria-label="Ses Ayarı"
          >
            {match.settings.soundEnabled ? (
              <Volume2 className="w-4 h-4 text-emerald-400" />
            ) : (
              <VolumeX className="w-4 h-4 text-neutral-500" />
            )}
          </button>

          {/* Fullscreen */}
          <button
            onClick={toggleFullscreen}
            className="p-2 rounded-xl bg-neutral-900 hover:bg-neutral-800 text-neutral-300 hover:text-white border border-neutral-800 transition-colors"
            title="Tam Ekran"
            aria-label="Tam Ekran"
          >
            {isFullscreen ? (
              <Minimize2 className="w-4 h-4" />
            ) : (
              <Maximize2 className="w-4 h-4" />
            )}
          </button>

          {/* Undo / Redo */}
          <div className="flex items-center gap-1">
            <button
              onClick={handleUndo}
              disabled={undoStack.length === 0}
              className="p-2 rounded-xl bg-neutral-900 hover:bg-neutral-800 disabled:opacity-30 disabled:cursor-not-allowed text-neutral-400 hover:text-white border border-neutral-800 transition-colors"
              title="Geri Al (Ctrl+Z)"
              aria-label="Geri Al"
            >
              <Undo2 className="w-4 h-4" />
            </button>
            <button
              onClick={handleRedo}
              disabled={redoStack.length === 0}
              className="p-2 rounded-xl bg-neutral-900 hover:bg-neutral-800 disabled:opacity-30 disabled:cursor-not-allowed text-neutral-400 hover:text-white border border-neutral-800 transition-colors"
              title="İleri Al (Ctrl+Y)"
              aria-label="İleri Al"
            >
              <Redo2 className="w-4 h-4" />
            </button>
          </div>

          {/* Scoresheet button */}
          <button
            onClick={() => setIsSheetOpen(true)}
            className="px-3 py-1.5 rounded-xl bg-neutral-900 hover:bg-neutral-800 text-neutral-300 hover:text-white border border-neutral-800 flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0"
          >
            <FileText className="w-4 h-4 text-neutral-400" />
            <span className="hidden md:inline">Maç Raporu</span>
          </button>

          {/* Match History button */}
          <button
            onClick={() => setIsHistoryOpen(true)}
            className="px-3 py-1.5 rounded-xl bg-neutral-900 hover:bg-neutral-800 text-neutral-300 hover:text-white border border-neutral-800 flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0"
          >
            <HistoryIcon className="w-4 h-4 text-neutral-400" />
            <span className="hidden md:inline">Geçmiş</span>
          </button>
        </nav>

        {/* Zone 3: Settings CTA */}
        <div className="flex items-center gap-2 shrink-0">
          <PWAInstallButton compact />

          <button
            onClick={() => setIsShortcutsOpen(true)}
            className="p-2 rounded-xl bg-neutral-900 hover:bg-neutral-800 text-neutral-400 hover:text-white border border-neutral-800 transition-colors hidden sm:flex"
            title="Klavye Kısayolları"
          >
            <Keyboard className="w-4 h-4" />
          </button>

          <button
            onClick={() => setIsSettingsOpen(true)}
            className="px-3.5 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-semibold text-xs flex items-center gap-1.5 transition-all shadow-md shadow-emerald-950/40 whitespace-nowrap shrink-0"
          >
            <SettingsIcon className="w-4 h-4" />
            <span>Ayarlar & Yeni Maç</span>
          </button>
        </div>
      </header>

      {/* Main Scoreboard Arena */}
      <main className="flex-1 max-w-[1560px] w-full mx-auto p-3 sm:p-5 md:p-6 flex flex-col justify-between">
        {/* Equalizing Inning Alert Banner if active */}
        {match.status === 'equalizing_turn' && (
          <div className="mb-4 p-3 rounded-2xl bg-amber-500/15 border border-amber-500/40 text-amber-300 flex items-center justify-between gap-4 animate-pulse">
            <div className="flex items-center gap-2 text-xs md:text-sm font-bold">
              <Sparkles className="w-5 h-5 text-amber-400 shrink-0" />
              <span>
                Eşitleme İstekası (Equalizing Inning) Devam Ediyor: {match.players[match.activePlayerIndex].name} beraberlik için oynuyor!
              </span>
            </div>
            <span className="text-xs bg-amber-500 text-neutral-950 font-black px-2.5 py-0.5 rounded-full">
              Kritik Vuruş
            </span>
          </div>
        )}

        {/* Primary 3-Column Arena Layout: Player 1 | Center Console & Shot Clock | Player 2 */}
        <div className="grid grid-cols-1 md:grid-cols-12 gap-3 md:gap-4 lg:gap-6 items-stretch flex-1">
          {/* Column 1: Player 1 (White Ball) */}
          <div className="md:col-span-5 flex flex-col">
            <PlayerCard
              player={p1}
              playerIndex={0}
              isActive={match.activePlayerIndex === 0}
              isStarter={match.starterPlayerIndex === 0}
              targetPoints={match.settings.targetPoints}
              totalInnings={match.currentInning}
              onUpdateName={(name) => handleUpdatePlayerName(0, name)}
              onToggleBall={handleToggleBall}
              disabled={match.status === 'finished'}
            />
          </div>

          {/* Column 2: Center Referee Console & Shot Clock */}
          <div className="md:col-span-2 flex flex-col items-stretch justify-center gap-3 md:gap-4 p-3 md:p-3.5 lg:p-4 rounded-3xl bg-neutral-950/60 border border-neutral-800/80">
            {/* Inning Indicator & Current Run (Seri) Card */}
            <div className="flex flex-col items-center justify-center p-3 md:p-3.5 lg:p-4 rounded-2xl bg-neutral-900/90 border border-neutral-800 shadow-sm">
              <span className="text-[11px] font-bold uppercase tracking-widest text-neutral-400">
                Mevcut İsteka
              </span>
              <span className="font-scoreboard text-5xl md:text-6xl font-black text-white mt-1 tabular-nums">
                {match.currentInning}
              </span>
              {match.settings.hasInningLimit && (
                <span className="text-[10px] text-neutral-500 mt-0.5">
                  /{match.settings.maxInnings} max
                </span>
              )}

              <div className="flex items-center gap-1.5 mt-2 px-3 py-1 rounded-full bg-neutral-950/90 border border-neutral-800">
                <BilliardBall
                  type={match.players[match.activePlayerIndex].ballColor}
                  hasDots={match.players[match.activePlayerIndex].hasDots}
                  size="xs"
                />
                <span className="text-xs font-semibold text-neutral-200 truncate max-w-[95px]">
                  {match.players[match.activePlayerIndex].name}
                </span>
              </div>

              {/* Current Inning Run (Seri) */}
              <div className="w-full mt-3 pt-3 border-t border-neutral-800/80 flex flex-col items-center">
                <span className="text-[10px] font-bold uppercase tracking-widest text-neutral-400">
                  İsteka Serisi
                </span>
                <span
                  className={`font-scoreboard text-4xl md:text-5xl font-black mt-0.5 tabular-nums transition-colors ${
                    match.players[match.activePlayerIndex].currentRun > 0
                      ? match.players[match.activePlayerIndex].ballColor === 'white'
                        ? 'text-white drop-shadow-[0_0_12px_rgba(255,255,255,0.35)]'
                        : 'text-amber-300 drop-shadow-[0_0_12px_rgba(250,204,21,0.4)]'
                      : 'text-neutral-500'
                  }`}
                >
                  {match.players[match.activePlayerIndex].currentRun > 0
                    ? `+${match.players[match.activePlayerIndex].currentRun}`
                    : '0'}
                </span>
                {match.activePlayerIndex !== match.starterPlayerIndex &&
                  match.players[match.starterPlayerIndex].innings[match.currentInning - 1] !== undefined && (
                    <div className="mt-1.5 flex items-center gap-1.5 text-[11px] text-neutral-400">
                      <BilliardBall
                        type={match.players[match.starterPlayerIndex].ballColor}
                        size="xs"
                      />
                      <span className="truncate max-w-[75px]">
                        {match.players[match.starterPlayerIndex].name}:
                      </span>
                      <strong className="font-scoreboard text-sm text-neutral-200 tabular-nums">
                        {match.players[match.starterPlayerIndex].innings[match.currentInning - 1]}
                      </strong>
                    </div>
                  )}
              </div>
            </div>

            {/* Shot Clock (If enabled) */}
            {match.settings.shotClockSeconds > 0 ? (
              <ShotClock
                secondsLeft={clockSeconds}
                maxSeconds={match.settings.shotClockSeconds}
                isRunning={isClockRunning}
                isExtraTime={isExtraTime}
                onTogglePlay={() => setIsClockRunning((prev) => !prev)}
                soundEnabled={match.settings.soundEnabled}
              />
            ) : (
              <div className="flex flex-col items-center justify-center p-6 rounded-2xl bg-neutral-900/40 border border-neutral-800/60 text-center">
                <Clock className="w-8 h-8 text-neutral-600 mb-2" />
                <span className="text-xs font-semibold text-neutral-400">
                  Süresiz Karşılaşma
                </span>
                <span className="text-[11px] text-neutral-500 mt-1">
                  Shot clock kapalı
                </span>
              </div>
            )}
          </div>

          {/* Column 3: Player 2 (Yellow Ball) */}
          <div className="md:col-span-5 flex flex-col">
            <PlayerCard
              player={p2}
              playerIndex={1}
              isActive={match.activePlayerIndex === 1}
              isStarter={match.starterPlayerIndex === 1}
              targetPoints={match.settings.targetPoints}
              totalInnings={match.currentInning}
              onUpdateName={(name) => handleUpdatePlayerName(1, name)}
              onToggleBall={handleToggleBall}
              disabled={match.status === 'finished'}
            />
          </div>
        </div>

        {/* Bottom Recent Inning Ticker */}
        <div className="mt-4 p-3 rounded-2xl bg-neutral-950/70 border border-neutral-800/80 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs">
          <div className="flex items-center gap-2 text-neutral-400">
            <span className="font-semibold text-neutral-300">Son İstekalar:</span>
            {p1.innings.length === 0 && p2.innings.length === 0 ? (
              <span className="text-neutral-500">İlk istekadayız</span>
            ) : (
              <div className="flex items-center gap-2 overflow-x-auto max-w-xl py-0.5">
                {Array.from({
                  length: Math.min(5, Math.max(p1.innings.length, p2.innings.length)),
                })
                  .map((_, i) => {
                    const idx = Math.max(p1.innings.length, p2.innings.length) - 1 - i;
                    const r1 = p1.innings[idx] !== undefined ? p1.innings[idx] : '-';
                    const r2 = p2.innings[idx] !== undefined ? p2.innings[idx] : '-';
                    const isP1White = p1.ballColor === 'white';
                    return (
                      <span
                        key={idx}
                        className="px-2.5 py-1 rounded-lg bg-neutral-900 border border-neutral-800 text-[11px] font-mono text-neutral-300 shrink-0 flex items-center gap-1.5"
                      >
                        <span className="text-neutral-500 font-sans">İ.{idx + 1}:</span>
                        <strong className={isP1White ? 'text-white font-bold' : 'text-amber-300 font-bold'}>
                          {r1}
                        </strong>
                        <span className="text-neutral-600">/</span>
                        <strong className={!isP1White ? 'text-white font-bold' : 'text-amber-300 font-bold'}>
                          {r2}
                        </strong>
                      </span>
                    );
                  })
                  .reverse()}
              </div>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2 sm:gap-3 text-neutral-400 text-[11px]">
            <span>
              <kbd className="px-1.5 py-0.5 bg-neutral-900 border border-neutral-800 rounded font-mono text-emerald-400 font-bold">V+ / →</kbd> / <kbd className="px-1.5 py-0.5 bg-neutral-900 border border-neutral-800 rounded font-mono text-red-400 font-bold">V- / ←</kbd> = Sayı
            </span>
            <span>·</span>
            <span>
              <kbd className="px-1.5 py-0.5 bg-neutral-900 border border-neutral-800 rounded font-mono text-sky-400 font-bold">OK</kbd> = Sırayı Geç
            </span>
            <span>·</span>
            <span>
              <kbd className="px-1.5 py-0.5 bg-neutral-900 border border-neutral-800 rounded font-mono text-neutral-200 font-bold">↓</kbd> = Geri Al
            </span>
            <span>·</span>
            <span>
              <kbd className="px-1.5 py-0.5 bg-neutral-900 border border-neutral-800 rounded font-mono text-neutral-200 font-bold">↑</kbd> = İleri Al
            </span>
            <span>·</span>
            <span>
              <kbd className="px-1.5 py-0.5 bg-neutral-900 border border-neutral-800 rounded font-mono text-amber-400 font-bold">MENÜ / HOME</kbd> = Ayarlar & IP
            </span>
          </div>
        </div>
      </main>

      {/* Modals */}
      <MatchSheetModal
        isOpen={isSheetOpen}
        onClose={() => setIsSheetOpen(false)}
        match={match}
        onUpdateInningScore={handleUpdateInningScore}
      />

      <SettingsModal
        isOpen={isSettingsOpen}
        onClose={() => setIsSettingsOpen(false)}
        settings={match.settings}
        players={match.players}
        starterPlayerIndex={match.starterPlayerIndex}
        tableId={tableId}
        onUpdateTableId={handleUpdateTableId}
        onSaveSettings={handleSaveSettings}
      />

      <HistoryModal
        isOpen={isHistoryOpen}
        onClose={() => setIsHistoryOpen(false)}
        history={loadMatchHistory()}
        onDeleteMatch={(id) => {
          deleteMatchFromHistory(id);
          // force re-render
          setMatch((m) => ({ ...m }));
        }}
        onClearAll={() => {
          clearMatchHistory();
          setMatch((m) => ({ ...m }));
        }}
      />

      <WinnerModal
        isOpen={isWinnerOpen}
        onClose={() => setIsWinnerOpen(false)}
        match={match}
        onStartRematch={handleStartRematch}
        onOpenScoresheet={() => {
          setIsWinnerOpen(false);
          setIsSheetOpen(true);
        }}
        onStartShootout={() => {
          setIsWinnerOpen(false);
          setIsShootoutOpen(true);
        }}
      />

      <ShortcutsModal
        isOpen={isShortcutsOpen}
        onClose={() => setIsShortcutsOpen(false)}
      />

      <ShootoutModal
        isOpen={isShootoutOpen}
        onClose={() => setIsShootoutOpen(false)}
        match={match}
        onFinishShootout={handleFinishShootout}
      />

      <RemoteConnectModal
        isOpen={isRemoteConnectOpen}
        onClose={() => setIsRemoteConnectOpen(false)}
        onOpenRemotePanel={() => setViewMode('remote_admin')}
        tableId={tableId}
        onUpdateTableId={handleUpdateTableId}
      />

      <OfflineIndicator />
    </div>
  );
}
