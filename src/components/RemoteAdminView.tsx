import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
  Wifi,
  Check,
  Send,
  Plus,
  Minus,
  ArrowRight,
  Hourglass,
  RotateCcw,
  ArrowLeft,
  Shuffle,
  BookmarkPlus,
  Trash2,
  AlertCircle,
  Hash,
} from 'lucide-react';
import { MatchState } from '../types/billiards';
import { BilliardBall } from './BilliardBall';
import { getTopHighRuns } from '../utils/storage';
import {
  getInitialTableId,
  loadSavedRemoteTargets,
  normalizeTargetHost,
  sanitizeTableId,
  SavedRemoteTarget,
  saveRemoteTargets,
} from '../utils/network';

interface RemoteAdminViewProps {
  onBackToScoreboard: () => void;
  initialTableId?: string;
}

interface ServerTableSummary {
  id: string;
  player1: string;
  player2: string;
  score1: number;
  score2: number;
  currentInning: number;
}

export const RemoteAdminView: React.FC<RemoteAdminViewProps> = ({
  onBackToScoreboard,
  initialTableId,
}) => {
  const [targetHost, setTargetHost] = useState<string>(() => {
    if (typeof window !== 'undefined') {
      return window.location.origin;
    }
    return 'http://localhost:3000';
  });
  const [tableId, setTableId] = useState<string>(() => initialTableId || getInitialTableId());
  const [isConnected, setIsConnected] = useState<boolean>(false);
  const [isConnecting, setIsConnecting] = useState<boolean>(false);
  const [connectionError, setConnectionError] = useState<string | null>(null);
  const [match, setMatch] = useState<MatchState | null>(null);
  const [serverTables, setServerTables] = useState<ServerTableSummary[]>([]);

  // Saved multi-table presets (e.g. 192.168.1.100, 192.168.1.102)
  const [savedTargets, setSavedTargets] = useState<SavedRemoteTarget[]>(() =>
    loadSavedRemoteTargets()
  );
  const [newTargetLabel, setNewTargetLabel] = useState<string>('');
  const [showAddTarget, setShowAddTarget] = useState<boolean>(false);

  // Name inputs
  const [p1Name, setP1Name] = useState<string>('');
  const [p2Name, setP2Name] = useState<string>('');
  const [isSavedToast, setIsSavedToast] = useState<boolean>(false);

  const editingP1Ref = useRef<boolean>(false);
  const editingP2Ref = useRef<boolean>(false);
  const eventSourceRef = useRef<EventSource | null>(null);

  const connectToHost = useCallback((hostUrl: string, targetTable: string = 'default') => {
    const cleanUrl = normalizeTargetHost(hostUrl);
    const cleanTable = sanitizeTableId(targetTable);

    setTargetHost(cleanUrl);
    setTableId(cleanTable);
    setIsConnecting(true);
    setConnectionError(null);

    if (eventSourceRef.current) {
      eventSourceRef.current.close();
      eventSourceRef.current = null;
    }

    // Warn immediately if HTTPS page tries to fetch an HTTP local LAN IP (browser Mixed Content)
    if (
      typeof window !== 'undefined' &&
      window.location.protocol === 'https:' &&
      cleanUrl.startsWith('http://')
    ) {
      setIsConnected(false);
      setIsConnecting(false);
      setConnectionError(
        `Güvenli (HTTPS) sayfadan yerel HTTP adresine (${cleanUrl}) doğrudan istek atılamaz. Bilgisayarınızın adres çubuğuna doğrudan ${cleanUrl}/?mode=remote yazarak bağlanın.`
      );
      return;
    }

    const tableQuery = `?table=${encodeURIComponent(cleanTable)}`;

    fetch(`${cleanUrl}/api/match${tableQuery}`)
      .then((res) => {
        if (!res.ok) throw new Error('Bağlantı hatası');
        return res.json();
      })
      .then((data: MatchState) => {
        setMatch(data);
        setP1Name(data.players[0].name);
        setP2Name(data.players[1].name);
        setIsConnected(true);
        setIsConnecting(false);
        setConnectionError(null);

        // Fetch list of tables on this server
        fetch(`${cleanUrl}/api/tables`)
          .then((r) => (r.ok ? r.json() : null))
          .then((tData) => {
            if (tData?.tables) setServerTables(tData.tables);
          })
          .catch(() => {});

        // Open SSE connection
        try {
          const es = new EventSource(`${cleanUrl}/api/events${tableQuery}`);
          es.addEventListener('match_update', (event) => {
            try {
              const payload = JSON.parse(event.data);
              if (payload.match) {
                setMatch(payload.match);
                if (!editingP1Ref.current) {
                  setP1Name(payload.match.players[0].name);
                }
                if (!editingP2Ref.current) {
                  setP2Name(payload.match.players[1].name);
                }
              }
            } catch {
              // ignore
            }
          });
          es.onerror = () => {
            setIsConnected(false);
          };
          es.onopen = () => {
            setIsConnected(true);
          };
          eventSourceRef.current = es;
        } catch {
          // ignore
        }
      })
      .catch(() => {
        setIsConnected(false);
        setIsConnecting(false);
        setConnectionError(
          `${cleanUrl} adresine ulaşılamadı. Cihazda sunucunun çalıştığından ve aynı Wi-Fi ağında olduğunuzdan emin olun.`
        );
      });
  }, []);

  useEffect(() => {
    connectToHost(targetHost, tableId);
    return () => {
      if (eventSourceRef.current) {
        eventSourceRef.current.close();
      }
    };
    // Run only on mount
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleSaveCurrentTarget = () => {
    const normalized = normalizeTargetHost(targetHost);
    const cleanTable = sanitizeTableId(tableId);
    const label =
      newTargetLabel.trim() ||
      `Masa ${savedTargets.length + 1} (${normalized.replace(/^https?:\/\//, '')})`;

    const entry: SavedRemoteTarget = {
      id: `target_${Date.now()}`,
      label,
      host: normalized,
      tableId: cleanTable,
    };

    const next = [entry, ...savedTargets.filter((t) => !(t.host === normalized && t.tableId === cleanTable))].slice(0, 12);
    setSavedTargets(next);
    saveRemoteTargets(next);
    setNewTargetLabel('');
    setShowAddTarget(false);
  };

  const handleDeleteTarget = (id: string) => {
    const next = savedTargets.filter((t) => t.id !== id);
    setSavedTargets(next);
    saveRemoteTargets(next);
  };

  // Send action to server
  const sendAction = async (action: string, payload: Record<string, unknown> = {}) => {
    const cleanUrl = normalizeTargetHost(targetHost);
    const cleanTable = sanitizeTableId(tableId);

    try {
      const res = await fetch(`${cleanUrl}/api/match/action?table=${encodeURIComponent(cleanTable)}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action, table: cleanTable, ...payload }),
      });
      if (res.ok) {
        const data = await res.json();
        if (data.match) {
          setMatch(data.match);
        }
      }
    } catch (err) {
      console.error('Remote action failed:', err);
    }
  };

  // Submit player names
  const handleSaveNames = async () => {
    const cleanUrl = normalizeTargetHost(targetHost);
    const cleanTable = sanitizeTableId(tableId);

    try {
      const res = await fetch(`${cleanUrl}/api/match/names?table=${encodeURIComponent(cleanTable)}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          table: cleanTable,
          player1Name: p1Name,
          player2Name: p2Name,
        }),
      });
      if (res.ok) {
        setIsSavedToast(true);
        setTimeout(() => setIsSavedToast(false), 2500);
      }
    } catch {
      // ignore
    }
  };

  const p1 = match?.players[0];
  const p2 = match?.players[1];
  const [p1Top1, p1Top2] = getTopHighRuns(p1?.innings, p1?.highRun ?? 0);
  const [p2Top1, p2Top2] = getTopHighRuns(p2?.innings, p2?.highRun ?? 0);

  return (
    <div className="min-h-screen bg-neutral-950 text-neutral-100 flex flex-col justify-between selection:bg-emerald-500">
      {/* Top Mobile Bar */}
      <header className="sticky top-0 z-30 flex items-center justify-between px-4 py-3 bg-neutral-900/90 border-b border-neutral-800 backdrop-blur-md">
        <button
          onClick={onBackToScoreboard}
          className="flex items-center gap-1.5 text-xs font-semibold text-neutral-300 hover:text-white transition-colors py-1 px-2 rounded-lg hover:bg-neutral-800"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Skorboarda Dön</span>
        </button>

        <div className="flex items-center gap-2">
          <span
            className={`w-2.5 h-2.5 rounded-full ${
              isConnected ? 'bg-emerald-500 shadow-[0_0_8px_#10b981]' : 'bg-red-500'
            }`}
          />
          <span className="text-xs font-bold text-neutral-200">
            {isConnected ? 'Bağlandı' : isConnecting ? 'Bağlanıyor...' : 'Bağlantı Yok'}
          </span>
        </div>
      </header>

      {/* Main Container */}
      <main className="flex-1 max-w-xl w-full mx-auto p-4 space-y-4">
        {/* IP Connection Input Card */}
        <div className="p-4 rounded-2xl bg-neutral-900/90 border border-neutral-800 shadow-md space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-neutral-400 flex items-center gap-1.5">
              <Wifi className="w-4 h-4 text-emerald-400" />
              Cihaz IP Adresi / Host
            </span>
            <button
              type="button"
              onClick={() => setShowAddTarget((prev) => !prev)}
              className="text-[11px] font-semibold text-emerald-400 hover:text-emerald-300 flex items-center gap-1"
            >
              <BookmarkPlus className="w-3.5 h-3.5" />
              <span>Masayı Kaydet</span>
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-12 gap-2">
            <input
              type="text"
              value={targetHost}
              onChange={(e) => setTargetHost(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') connectToHost(targetHost, tableId);
              }}
              placeholder="Örn: 192.168.1.100 veya 192.168.1.102"
              className="sm:col-span-6 bg-neutral-950 border border-neutral-800 rounded-xl px-3 py-2 text-xs font-mono text-white focus:outline-none focus:border-emerald-500"
            />
            <div className="sm:col-span-3 flex items-center bg-neutral-950 border border-neutral-800 rounded-xl px-2.5">
              <Hash className="w-3.5 h-3.5 text-neutral-500 mr-1 shrink-0" />
              <input
                type="text"
                value={tableId === 'default' ? '' : tableId}
                onChange={(e) => setTableId(e.target.value || 'default')}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') connectToHost(targetHost, tableId);
                }}
                placeholder="Masa kodu"
                className="w-full bg-transparent py-2 text-xs font-mono text-white focus:outline-none"
                title="Aynı sunucuda birden fazla masa varsa masa kodu girin"
              />
            </div>
            <button
              onClick={() => connectToHost(targetHost, tableId)}
              disabled={isConnecting}
              className="sm:col-span-3 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-xs font-bold text-white transition-colors"
            >
              {isConnecting ? 'Aranıyor...' : 'Bağlan'}
            </button>
          </div>

          {/* Save Preset Form */}
          {showAddTarget && (
            <div className="flex items-center gap-2 p-2.5 rounded-xl bg-neutral-950 border border-neutral-800">
              <input
                type="text"
                value={newTargetLabel}
                onChange={(e) => setNewTargetLabel(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') handleSaveCurrentTarget();
                }}
                placeholder="Masa adı (ör. Masa 1 - 192.168.1.100)"
                className="flex-1 bg-neutral-900 border border-neutral-800 rounded-lg px-2.5 py-1.5 text-xs text-white focus:outline-none focus:border-emerald-500"
              />
              <button
                type="button"
                onClick={handleSaveCurrentTarget}
                className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-xs font-bold text-white"
              >
                Kaydet
              </button>
            </div>
          )}

          {/* Saved Tables Quick Switch */}
          {savedTargets.length > 0 && (
            <div className="space-y-1.5 pt-1">
              <span className="text-[11px] font-semibold text-neutral-400 block">
                Kayıtlı Masalar (Tek Tıkla Geçiş):
              </span>
              <div className="flex flex-wrap gap-1.5">
                {savedTargets.map((item) => {
                  const isActive =
                    normalizeTargetHost(targetHost) === item.host &&
                    sanitizeTableId(tableId) === item.tableId;
                  return (
                    <div
                      key={item.id}
                      className={`flex items-center rounded-xl border text-xs transition-colors ${
                        isActive
                          ? 'bg-emerald-950/70 border-emerald-500/70 text-emerald-200'
                          : 'bg-neutral-950 border-neutral-800 text-neutral-300'
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => connectToHost(item.host, item.tableId)}
                        className="px-2.5 py-1 font-semibold hover:text-white"
                      >
                        {item.label}
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteTarget(item.id)}
                        className="pr-2 pl-0.5 py-1 text-neutral-500 hover:text-red-400"
                        title="Sil"
                      >
                        <Trash2 className="w-3 h-3" />
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* Active tables discovered on the same server */}
          {serverTables.length > 1 && (
            <div className="space-y-1.5 pt-1">
              <span className="text-[11px] font-semibold text-neutral-400 block">
                Bu Sunucudaki Aktif Masalar:
              </span>
              <div className="flex flex-wrap gap-1.5">
                {serverTables.map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => connectToHost(targetHost, t.id)}
                    className={`px-2.5 py-1 rounded-xl border text-xs font-semibold transition-colors ${
                      sanitizeTableId(tableId) === t.id
                        ? 'bg-emerald-600 border-emerald-500 text-white'
                        : 'bg-neutral-950 border-neutral-800 text-neutral-300 hover:bg-neutral-800'
                    }`}
                  >
                    {t.id === 'default' ? 'Varsayılan' : t.id}: {t.player1} ({t.score1}) - {t.player2} ({t.score2})
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Connection Error Banner */}
          {connectionError && (
            <div className="p-3 rounded-xl bg-red-950/40 border border-red-800/60 text-xs text-red-200 flex items-start gap-2">
              <AlertCircle className="w-4 h-4 text-red-400 shrink-0 mt-0.5" />
              <div className="space-y-1">
                <p>{connectionError}</p>
                {typeof window !== 'undefined' &&
                  window.location.protocol === 'https:' &&
                  normalizeTargetHost(targetHost).startsWith('http://') && (
                    <a
                      href={`${normalizeTargetHost(targetHost)}/?mode=remote`}
                      className="inline-block font-bold underline text-emerald-300"
                    >
                      {normalizeTargetHost(targetHost)}/?mode=remote adresini doğrudan aç →
                    </a>
                  )}
              </div>
            </div>
          )}
        </div>

        {/* Player Names Quick Input */}
        <div className="p-4 rounded-2xl bg-neutral-900/90 border border-neutral-800 shadow-md space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold text-white tracking-tight flex items-center gap-2">
              <span>Oyuncu İsimleri Düzenle</span>
              {isSavedToast && (
                <span className="text-xs font-semibold text-emerald-400 flex items-center gap-1 animate-in fade-in">
                  <Check className="w-3.5 h-3.5" /> Ekrana Gönderildi!
                </span>
              )}
            </h3>
            <button
              onClick={() => sendAction('switch_balls')}
              className="text-[11px] font-semibold text-neutral-400 hover:text-white flex items-center gap-1 transition-colors"
              title="Top Renklerini Değiştir"
            >
              <Shuffle className="w-3 h-3" />
              <span>Top Değişimi</span>
            </button>
          </div>

          {/* Player 1 */}
          <div className="space-y-1">
            <label className="text-xs font-semibold text-neutral-300 flex items-center gap-1.5">
              <BilliardBall type={p1?.ballColor || 'white'} size="xs" />
              <span>1. Oyuncu ({p1?.ballColor === 'yellow' ? 'Sarı Top' : 'Beyaz Top'}):</span>
            </label>
            <input
              type="text"
              value={p1Name}
              onFocus={() => {
                editingP1Ref.current = true;
              }}
              onBlur={() => {
                editingP1Ref.current = false;
              }}
              onChange={(e) => setP1Name(e.target.value)}
              placeholder="1. Oyuncu İsmi"
              className="w-full bg-neutral-950 border border-neutral-800 rounded-xl px-3.5 py-2.5 text-sm font-semibold text-white focus:outline-none focus:border-emerald-500"
            />
          </div>

          {/* Player 2 */}
          <div className="space-y-1">
            <label className="text-xs font-semibold text-neutral-300 flex items-center gap-1.5">
              <BilliardBall type={p2?.ballColor || 'yellow'} size="xs" />
              <span>2. Oyuncu ({p2?.ballColor === 'white' ? 'Beyaz Top' : 'Sarı Top'}):</span>
            </label>
            <input
              type="text"
              value={p2Name}
              onFocus={() => {
                editingP2Ref.current = true;
              }}
              onBlur={() => {
                editingP2Ref.current = false;
              }}
              onChange={(e) => setP2Name(e.target.value)}
              placeholder="2. Oyuncu İsmi"
              className="w-full bg-neutral-950 border border-neutral-800 rounded-xl px-3.5 py-2.5 text-sm font-semibold text-white focus:outline-none focus:border-emerald-500"
            />
          </div>

          {/* Send Names Button */}
          <button
            onClick={handleSaveNames}
            className="w-full py-3 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-sm flex items-center justify-center gap-2 transition-all shadow-md active:scale-[0.99]"
          >
            <Send className="w-4 h-4" />
            <span>İsimleri Skorboard Ekranına Gönder</span>
          </button>
        </div>

        {/* Live Score Mirror Card */}
        {match && (
          <div className="p-4 rounded-2xl bg-neutral-900/90 border border-neutral-800 shadow-md">
            <div className="flex items-center justify-between mb-3 text-xs text-neutral-400">
              <span>İsteka: <strong className="text-white font-bold">{match.currentInning}</strong></span>
              <span>Hedef: <strong className="text-white font-bold">{match.settings.targetPoints}</strong></span>
              <span>Vuruş Sırası: <strong className="text-emerald-400 font-bold">{match.players[match.activePlayerIndex]?.name}</strong></span>
            </div>

            <div className="grid grid-cols-2 gap-3">
              {/* Player 1 Mirror */}
              <div
                className={`p-3 rounded-2xl border text-center ${
                  match.activePlayerIndex === 0
                    ? 'bg-neutral-950 border-emerald-500/80 ring-1 ring-emerald-500/50'
                    : 'bg-neutral-950/60 border-neutral-800'
                }`}
              >
                <div className="flex items-center justify-center gap-1.5 mb-1">
                  <BilliardBall type={p1?.ballColor || 'white'} size="xs" />
                  <span className="text-xs font-bold text-white truncate max-w-[120px]">
                    {p1?.name}
                  </span>
                </div>
                <div className="font-scoreboard text-5xl font-black text-white tabular-nums my-1">
                  {p1?.score}
                </div>
                <div className="text-[11px] text-neutral-400">
                  Seri: <strong className="text-amber-400">+{p1?.currentRun}</strong> · E.Y: {p1Top1}/{p1Top2}
                </div>
              </div>

              {/* Player 2 Mirror */}
              <div
                className={`p-3 rounded-2xl border text-center ${
                  match.activePlayerIndex === 1
                    ? 'bg-neutral-950 border-emerald-500/80 ring-1 ring-emerald-500/50'
                    : 'bg-neutral-950/60 border-neutral-800'
                }`}
              >
                <div className="flex items-center justify-center gap-1.5 mb-1">
                  <BilliardBall type={p2?.ballColor || 'yellow'} size="xs" />
                  <span className="text-xs font-bold text-white truncate max-w-[120px]">
                    {p2?.name}
                  </span>
                </div>
                <div className="font-scoreboard text-5xl font-black text-white tabular-nums my-1">
                  {p2?.score}
                </div>
                <div className="text-[11px] text-neutral-400">
                  Seri: <strong className="text-amber-400">+{p2?.currentRun}</strong> · E.Y: {p2Top1}/{p2Top2}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Remote Referee Controls */}
        <div className="p-4 rounded-2xl bg-neutral-900/90 border border-neutral-800 shadow-md space-y-3">
          <span className="text-xs font-bold uppercase tracking-wider text-neutral-400 block">
            Uzaktan Hakem Kontrolleri (Kumanda Eşdeğeri)
          </span>

          <div className="grid grid-cols-2 gap-2">
            <button
              onClick={() => sendAction('add_point', { delta: 1 })}
              className="h-14 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-base flex items-center justify-center gap-1.5 transition-all active:scale-95 shadow-md"
            >
              <Plus className="w-5 h-5 stroke-[3]" />
              <span>V+ (+1 SAYI)</span>
            </button>

            <button
              onClick={() => sendAction('add_point', { delta: -1 })}
              className="h-14 rounded-xl bg-neutral-800 hover:bg-neutral-700 text-neutral-200 font-bold text-base flex items-center justify-center gap-1.5 transition-all active:scale-95 border border-neutral-700"
            >
              <Minus className="w-5 h-5" />
              <span>V- (-1 SAYI)</span>
            </button>
          </div>

          <button
            onClick={() => sendAction('end_turn')}
            className="w-full h-13 rounded-xl bg-sky-600 hover:bg-sky-500 text-white font-bold text-sm flex items-center justify-center gap-2 transition-all active:scale-95 shadow-md"
          >
            <span>OK (Sırayı Diğer Oyuncuya Devret)</span>
            <ArrowRight className="w-4 h-4" />
          </button>

          <div className="grid grid-cols-2 gap-2 pt-1">
            <button
              onClick={() => sendAction('timeout')}
              className="h-10 rounded-xl bg-amber-950/40 hover:bg-amber-900/50 text-amber-300 border border-amber-800/60 text-xs font-semibold flex items-center justify-center gap-1.5"
            >
              <Hourglass className="w-3.5 h-3.5" />
              <span>Mola Kullan</span>
            </button>

            <button
              onClick={() => {
                if (window.confirm('Yeni maç başlatmak istediğinize emin misiniz?')) {
                  sendAction('reset_match');
                }
              }}
              className="h-10 rounded-xl bg-neutral-800 hover:bg-neutral-700 text-neutral-300 text-xs font-semibold flex items-center justify-center gap-1.5"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Yeni Maç Başlat</span>
            </button>
          </div>
        </div>
      </main>
    </div>
  );
};
