import React, { useState, useEffect } from 'react';
import {
  X,
  Settings,
  Check,
  RefreshCw,
  Wifi,
  Copy,
  Globe,
  Plus,
  Minus,
  Sparkles,
  Shield,
  Hourglass,
  Clock,
} from 'lucide-react';
import { QRCodeSVG } from 'qrcode.react';
import { MatchSettings, Player } from '../types/billiards';
import { BilliardBall } from './BilliardBall';
import {
  buildConnectionUrls,
  copyTextToClipboard,
  resolveApiBaseUrl,
  sanitizeTableId,
  ServerIpInfo,
} from '../utils/network';

interface SettingsModalProps {
  isOpen: boolean;
  onClose: () => void;
  settings: MatchSettings;
  players: [Player, Player];
  starterPlayerIndex: 0 | 1;
  tableId: string;
  onUpdateTableId: (newTableId: string) => void;
  onSaveSettings: (
    newSettings: MatchSettings,
    newPlayers: [Player, Player],
    newStarter: 0 | 1,
    shouldResetMatch: boolean
  ) => void;
}

export const SettingsModal: React.FC<SettingsModalProps> = ({
  isOpen,
  onClose,
  settings,
  players,
  starterPlayerIndex,
  tableId,
  onUpdateTableId,
  onSaveSettings,
}) => {
  const [currentSettings, setCurrentSettings] = useState<MatchSettings>({ ...settings });
  const [p1Name, setP1Name] = useState(players[0].name);
  const [p2Name, setP2Name] = useState(players[1].name);
  const [starter, setStarter] = useState<0 | 1>(starterPlayerIndex);
  const [tableInput, setTableInput] = useState(tableId === 'default' ? '' : tableId);
  const [lastShotClockSeconds, setLastShotClockSeconds] = useState<number>(
    settings.shotClockSeconds > 0 ? settings.shotClockSeconds : 40
  );

  // IP info
  const [ipData, setIpData] = useState<ServerIpInfo | null>(null);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (isOpen) {
      setCurrentSettings({ ...settings });
      if (settings.shotClockSeconds > 0) {
        setLastShotClockSeconds(settings.shotClockSeconds);
      }
      setP1Name(players[0].name);
      setP2Name(players[1].name);
      setStarter(starterPlayerIndex);
      setTableInput(tableId === 'default' ? '' : tableId);

      resolveApiBaseUrl()
        .then((base) => fetch(`${base}/api/ip`))
        .then((res) => {
          if (!res.ok) throw new Error('ip_error');
          return res.json();
        })
        .then((data: ServerIpInfo) => setIpData(data))
        .catch(() => {
          setIpData(null);
        });
    }
  }, [isOpen, settings, players, starterPlayerIndex, tableId]);

  if (!isOpen) return null;

  const { primaryUrl: displayUrl, lanIps, port, isCloud } = buildConnectionUrls(ipData, tableId);

  const handleCopy = () => {
    copyTextToClipboard(displayUrl);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleApply = (resetMatch: boolean) => {
    const cleanedTable = tableInput.trim() ? sanitizeTableId(tableInput) : 'default';
    if (cleanedTable !== tableId) {
      onUpdateTableId(cleanedTable);
    }
    const updatedPlayers: [Player, Player] = [
      { ...players[0], name: p1Name },
      { ...players[1], name: p2Name },
    ];
    onSaveSettings(currentSettings, updatedPlayers, starter, resetMatch);
    onClose();
  };

  // Steppers for target points
  const adjustTargetPoints = (delta: number) => {
    setCurrentSettings((prev) => ({
      ...prev,
      targetPoints: Math.max(5, Math.min(150, prev.targetPoints + delta)),
    }));
  };

  // Steppers for inning limit
  const adjustMaxInnings = (delta: number) => {
    setCurrentSettings((prev) => ({
      ...prev,
      maxInnings: Math.max(5, Math.min(150, prev.maxInnings + delta)),
    }));
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/85 backdrop-blur-md overflow-y-auto">
      <div className="relative w-full max-w-3xl bg-neutral-900 border border-neutral-800 rounded-3xl shadow-2xl p-5 md:p-7 my-6 text-neutral-100 max-h-[92vh] overflow-y-auto">
        {/* Top Modal Header */}
        <div className="flex items-center justify-between pb-4 border-b border-neutral-800">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 flex items-center justify-center">
              <Settings className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-xl font-bold tracking-tight text-white">Maç ve Skorboard Ayarları</h2>
                <kbd className="hidden sm:inline-block px-2 py-0.5 rounded bg-neutral-800 border border-neutral-700 text-[10px] font-mono text-emerald-400">
                  HOME TUŞU
                </kbd>
              </div>
              <p className="text-xs text-neutral-400">
                Maç bitiş sayısı, ıstaka sınırı, cihaz IP bilgisi ve oyuncu yönetimi
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-2 rounded-xl bg-neutral-800 hover:bg-neutral-700 text-neutral-400 hover:text-white transition-colors"
            title="Kapat (Escape / Home)"
            aria-label="Kapat"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* 1. Cihaz IP & Uzaktan Bağlantı Bilgisi Kartı */}
        <div className="my-4 p-4 rounded-2xl bg-neutral-950/90 border border-neutral-800 flex flex-col md:flex-row items-center gap-4 shadow-sm">
          {/* QR Code */}
          <div className="p-2 bg-white rounded-xl shadow-md shrink-0">
            <QRCodeSVG value={displayUrl} size={90} level="M" />
          </div>

          {/* Details */}
          <div className="flex-1 w-full min-w-0 space-y-1.5 text-xs">
            <div className="flex items-center justify-between">
              <span className="font-bold text-white flex items-center gap-1.5">
                <Wifi className="w-4 h-4 text-emerald-400" />
                <span>Cihaz IP Bilgisi & Uzaktan Yönetim Bağlantısı</span>
              </span>
              <span className="text-[10px] px-2 py-0.5 rounded-full bg-emerald-950 text-emerald-300 border border-emerald-700/60 font-semibold">
                {isCloud ? 'Bulut / Paylaşım' : `Port: ${port}`}
              </span>
            </div>
            <p className="text-neutral-400 text-[11px]">
              {lanIps.length > 0
                ? 'Bilgisayar veya telefonunuzdan aşağıdaki yerel IP adresine bağlanarak oyuncu isimlerini arka plandan girebilirsiniz:'
                : 'Bilgisayarınızdan aşağıdaki bağlantıya bağlanarak veya Masa Kodu ile çoklu masaları yönetebilirsiniz:'}
            </p>

            <div className="flex items-center gap-2 p-2 rounded-xl bg-neutral-900 border border-neutral-800 font-mono text-xs text-emerald-300">
              <Globe className="w-4 h-4 text-emerald-400 shrink-0" />
              <span className="truncate flex-1 select-all font-semibold">{displayUrl}</span>
              <button
                onClick={handleCopy}
                className="px-2.5 py-1 rounded-lg bg-neutral-800 hover:bg-neutral-700 text-neutral-300 hover:text-white transition-colors flex items-center gap-1"
                title="Kopyala"
              >
                {copied ? (
                  <>
                    <Check className="w-3.5 h-3.5 text-emerald-400" />
                    <span>Kopyalandı</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-3.5 h-3.5" />
                    <span>Kopyala</span>
                  </>
                )}
              </button>
            </div>

            <div className="flex items-center gap-2 pt-1">
              <span className="text-[11px] font-semibold text-neutral-400 shrink-0">
                Masa Kodu:
              </span>
              <input
                type="text"
                value={tableInput}
                onChange={(e) => setTableInput(e.target.value)}
                placeholder="Örn: masa-1 veya masa-2"
                className="flex-1 bg-neutral-900 border border-neutral-800 rounded-lg px-2.5 py-1 text-xs font-mono text-white focus:outline-none focus:border-emerald-500"
              />
            </div>
          </div>
        </div>

        {/* 2. MAÇ BİTİŞ SAYISI VE ISTAKA SINIRI (Kullanıcının talep ettiği ana alanlar) */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 my-4">
          {/* MAÇ BİTİŞ SAYISI (Hedef Puan) */}
          <div className="p-4 rounded-2xl bg-neutral-950/80 border border-neutral-800 space-y-3">
            <div className="flex items-center justify-between">
              <label className="text-xs font-bold uppercase tracking-wider text-neutral-300 block">
                Maç Bitiş Sayısı (Hedef)
              </label>
              <span className="text-[11px] font-semibold text-emerald-400 bg-emerald-950/60 border border-emerald-700/50 px-2 py-0.5 rounded-md">
                Puan Limiti
              </span>
            </div>

            {/* Stepper display */}
            <div className="flex items-center justify-between gap-2 bg-neutral-900 p-2 rounded-2xl border border-neutral-800">
              <button
                type="button"
                onClick={() => adjustTargetPoints(-5)}
                className="w-10 h-10 rounded-xl bg-neutral-800 hover:bg-neutral-700 text-neutral-300 font-bold text-xs flex items-center justify-center transition-colors active:scale-95"
              >
                -5
              </button>
              <button
                type="button"
                onClick={() => adjustTargetPoints(-1)}
                className="w-10 h-10 rounded-xl bg-neutral-800 hover:bg-neutral-700 text-neutral-300 font-bold text-sm flex items-center justify-center transition-colors active:scale-95"
              >
                <Minus className="w-4 h-4" />
              </button>

              <div className="flex items-baseline justify-center flex-1">
                <span className="font-scoreboard text-5xl font-black text-white tabular-nums">
                  {currentSettings.targetPoints}
                </span>
                <span className="text-xs uppercase font-bold text-neutral-400 ml-1.5">Sayı</span>
              </div>

              <button
                type="button"
                onClick={() => adjustTargetPoints(1)}
                className="w-10 h-10 rounded-xl bg-neutral-800 hover:bg-neutral-700 text-neutral-300 font-bold text-sm flex items-center justify-center transition-colors active:scale-95"
              >
                <Plus className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => adjustTargetPoints(5)}
                className="w-10 h-10 rounded-xl bg-neutral-800 hover:bg-neutral-700 text-neutral-300 font-bold text-xs flex items-center justify-center transition-colors active:scale-95"
              >
                +5
              </button>
            </div>

            {/* Quick target presets */}
            <div className="grid grid-cols-4 gap-1.5 pt-1">
              {[25, 30, 40, 50].map((pts) => (
                <button
                  key={pts}
                  type="button"
                  onClick={() => setCurrentSettings({ ...currentSettings, targetPoints: pts })}
                  className={`py-1.5 rounded-xl text-xs font-bold transition-colors ${
                    currentSettings.targetPoints === pts
                      ? 'bg-emerald-600 text-white shadow-md'
                      : 'bg-neutral-900 hover:bg-neutral-800 text-neutral-300 border border-neutral-800'
                  }`}
                >
                  {pts} Sayı
                </button>
              ))}
            </div>
          </div>

          {/* ISTAKA SINIRI (Maksimum İsteka Sayısı) */}
          <div className="p-4 rounded-2xl bg-neutral-950/80 border border-neutral-800 space-y-3">
            <div className="flex items-center justify-between">
              <label className="text-xs font-bold uppercase tracking-wider text-neutral-300 block">
                Istaka Sınırı
              </label>
              <label className="flex items-center gap-1.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={currentSettings.hasInningLimit}
                  onChange={(e) =>
                    setCurrentSettings({
                      ...currentSettings,
                      hasInningLimit: e.target.checked,
                    })
                  }
                  className="w-4 h-4 accent-emerald-500 cursor-pointer"
                />
                <span className="text-xs font-semibold text-neutral-200">
                  {currentSettings.hasInningLimit ? 'Sınır Aktif' : 'Sınırsız'}
                </span>
              </label>
            </div>

            {/* Stepper display */}
            <div
              className={`flex items-center justify-between gap-2 p-2 rounded-2xl border transition-all ${
                currentSettings.hasInningLimit
                  ? 'bg-neutral-900 border-neutral-800'
                  : 'bg-neutral-900/40 border-neutral-800/40 opacity-40'
              }`}
            >
              <button
                type="button"
                disabled={!currentSettings.hasInningLimit}
                onClick={() => adjustMaxInnings(-5)}
                className="w-10 h-10 rounded-xl bg-neutral-800 hover:bg-neutral-700 disabled:opacity-30 text-neutral-300 font-bold text-xs flex items-center justify-center transition-colors active:scale-95"
              >
                -5
              </button>
              <button
                type="button"
                disabled={!currentSettings.hasInningLimit}
                onClick={() => adjustMaxInnings(-1)}
                className="w-10 h-10 rounded-xl bg-neutral-800 hover:bg-neutral-700 disabled:opacity-30 text-neutral-300 font-bold text-sm flex items-center justify-center transition-colors active:scale-95"
              >
                <Minus className="w-4 h-4" />
              </button>

              <div className="flex items-baseline justify-center flex-1">
                <span className="font-scoreboard text-5xl font-black text-amber-300 tabular-nums">
                  {currentSettings.hasInningLimit ? currentSettings.maxInnings : '∞'}
                </span>
                <span className="text-xs uppercase font-bold text-neutral-400 ml-1.5">İsteka</span>
              </div>

              <button
                type="button"
                disabled={!currentSettings.hasInningLimit}
                onClick={() => adjustMaxInnings(1)}
                className="w-10 h-10 rounded-xl bg-neutral-800 hover:bg-neutral-700 disabled:opacity-30 text-neutral-300 font-bold text-sm flex items-center justify-center transition-colors active:scale-95"
              >
                <Plus className="w-4 h-4" />
              </button>
              <button
                type="button"
                disabled={!currentSettings.hasInningLimit}
                onClick={() => adjustMaxInnings(5)}
                className="w-10 h-10 rounded-xl bg-neutral-800 hover:bg-neutral-700 disabled:opacity-30 text-neutral-300 font-bold text-xs flex items-center justify-center transition-colors active:scale-95"
              >
                +5
              </button>
            </div>

            {/* Quick inning limit presets */}
            <div className="grid grid-cols-3 gap-1.5 pt-1">
              {[30, 40, 50].map((limit) => (
                <button
                  key={limit}
                  type="button"
                  onClick={() =>
                    setCurrentSettings({
                      ...currentSettings,
                      hasInningLimit: true,
                      maxInnings: limit,
                    })
                  }
                  className={`py-1.5 rounded-xl text-xs font-bold transition-colors ${
                    currentSettings.hasInningLimit && currentSettings.maxInnings === limit
                      ? 'bg-amber-500 text-neutral-950 font-black shadow-md'
                      : 'bg-neutral-900 hover:bg-neutral-800 text-neutral-300 border border-neutral-800'
                  }`}
                >
                  {limit} İsteka
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* 3. OYUNCU İSİMLERİ VE AÇILIŞ VURUŞU */}
        <div className="p-4 rounded-2xl bg-neutral-950/80 border border-neutral-800 my-4 space-y-3">
          <span className="text-xs font-bold uppercase tracking-wider text-neutral-300 block">
            Oyuncular ve Açılış Topu
          </span>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {/* Player 1 (White) */}
            <div className="p-3.5 rounded-2xl bg-neutral-900 border border-slate-700/80 space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-white flex items-center gap-1.5">
                  <BilliardBall type="white" hasDots size="xs" />
                  <span>1. Oyuncu (Beyaz Top)</span>
                </span>
                <label className="flex items-center gap-1 text-[11px] text-neutral-300 cursor-pointer">
                  <input
                    type="radio"
                    name="starterSelection"
                    checked={starter === 0}
                    onChange={() => setStarter(0)}
                    className="accent-emerald-500"
                  />
                  <span>Açılış Vuruşu</span>
                </label>
              </div>
              <input
                type="text"
                value={p1Name}
                onChange={(e) => setP1Name(e.target.value)}
                placeholder="1. Oyuncu İsmi"
                className="w-full bg-neutral-950 border border-neutral-700 rounded-xl px-3.5 py-2 text-sm font-semibold text-white focus:outline-none focus:border-white"
              />
            </div>

            {/* Player 2 (Yellow) */}
            <div className="p-3.5 rounded-2xl bg-neutral-900 border border-amber-900/80 space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-amber-300 flex items-center gap-1.5">
                  <BilliardBall type="yellow" hasDots size="xs" />
                  <span>2. Oyuncu (Sarı Top)</span>
                </span>
                <label className="flex items-center gap-1 text-[11px] text-neutral-300 cursor-pointer">
                  <input
                    type="radio"
                    name="starterSelection"
                    checked={starter === 1}
                    onChange={() => setStarter(1)}
                    className="accent-amber-500"
                  />
                  <span>Açılış Vuruşu</span>
                </label>
              </div>
              <input
                type="text"
                value={p2Name}
                onChange={(e) => setP2Name(e.target.value)}
                placeholder="2. Oyuncu İsmi"
                className="w-full bg-neutral-950 border border-neutral-700 rounded-xl px-3.5 py-2 text-sm font-semibold text-white focus:outline-none focus:border-amber-400"
              />
            </div>
          </div>
        </div>

        {/* 4. SÜRE VE DİĞER KURAL AYARLARI */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 my-4">
          {/* Shot Clock */}
          <div className="p-3 rounded-2xl bg-neutral-950/80 border border-neutral-800 flex flex-col justify-between gap-2">
            <div className="flex items-center justify-between gap-2">
              <label className="text-xs font-bold text-neutral-300 flex items-center gap-1.5">
                <Clock className="w-3.5 h-3.5 text-emerald-400" />
                <span>Vuruş Süresi</span>
              </label>
              <label className="flex items-center gap-1.5 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={currentSettings.shotClockSeconds > 0}
                  onChange={(e) => {
                    if (e.target.checked) {
                      setCurrentSettings((prev) => ({
                        ...prev,
                        shotClockSeconds: lastShotClockSeconds > 0 ? lastShotClockSeconds : 40,
                      }));
                    } else {
                      setCurrentSettings((prev) => {
                        if (prev.shotClockSeconds > 0) {
                          setLastShotClockSeconds(prev.shotClockSeconds);
                        }
                        return {
                          ...prev,
                          shotClockSeconds: 0,
                        };
                      });
                    }
                  }}
                  className="w-4 h-4 accent-emerald-500 cursor-pointer"
                />
                <span
                  className={`text-xs font-semibold ${
                    currentSettings.shotClockSeconds > 0 ? 'text-emerald-400' : 'text-neutral-500'
                  }`}
                >
                  {currentSettings.shotClockSeconds > 0 ? 'Açık' : 'Devre Dışı'}
                </span>
              </label>
            </div>

            {currentSettings.shotClockSeconds > 0 ? (
              <select
                value={currentSettings.shotClockSeconds}
                onChange={(e) => {
                  const val = parseInt(e.target.value, 10);
                  if (val > 0) {
                    setLastShotClockSeconds(val);
                  }
                  setCurrentSettings({
                    ...currentSettings,
                    shotClockSeconds: val,
                  });
                }}
                className="w-full bg-neutral-900 border border-neutral-700 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-emerald-500 cursor-pointer"
              >
                <option value={30}>30 Saniye (Hızlı)</option>
                <option value={40}>40 Saniye (Standart UMB)</option>
                <option value={50}>50 Saniye (Geniş)</option>
                <option value={60}>60 Saniye (Uzun)</option>
              </select>
            ) : (
              <div className="w-full bg-neutral-900/50 border border-neutral-800/70 rounded-xl px-3 py-2 text-xs text-neutral-500 font-medium">
                Vuruş süresi kapalı (Süresiz)
              </div>
            )}
          </div>

          {/* Timeouts */}
          <div className="p-3 rounded-2xl bg-neutral-950/80 border border-neutral-800">
            <label className="text-xs font-bold text-neutral-300 block mb-1">
              Mola Hakkı (Oyuncu Başı)
            </label>
            <select
              value={currentSettings.timeoutsAllowed}
              onChange={(e) =>
                setCurrentSettings({
                  ...currentSettings,
                  timeoutsAllowed: parseInt(e.target.value, 10),
                })
              }
              className="w-full bg-neutral-900 border border-neutral-700 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-emerald-500 cursor-pointer"
            >
              <option value={2}>2 Mola (Standart)</option>
              <option value={1}>1 Mola</option>
              <option value={3}>3 Mola</option>
              <option value={0}>Mola Yok</option>
            </select>
          </div>

          {/* Equalizing Inning */}
          <div className="p-3 rounded-2xl bg-neutral-950/80 border border-neutral-800 flex flex-col justify-between">
            <label className="text-xs font-bold text-neutral-300 block">
              Eşitleme İstekası
            </label>
            <label className="flex items-center gap-2 cursor-pointer mt-1">
              <input
                type="checkbox"
                checked={currentSettings.equalizingInning}
                onChange={(e) =>
                  setCurrentSettings({
                    ...currentSettings,
                    equalizingInning: e.target.checked,
                  })
                }
                className="w-4 h-4 accent-emerald-500 cursor-pointer"
              />
              <span className="text-xs text-neutral-300">Beraberlik Hakkı Var</span>
            </label>
          </div>
        </div>

        {/* Action Buttons */}
        <div className="flex flex-col sm:flex-row items-center justify-end gap-3 pt-4 border-t border-neutral-800 mt-4">
          <button
            type="button"
            onClick={onClose}
            className="w-full sm:w-auto px-4 py-2.5 rounded-xl bg-neutral-800 hover:bg-neutral-700 text-xs font-semibold text-neutral-300 transition-colors"
          >
            İptal
          </button>
          <button
            type="button"
            onClick={() => handleApply(false)}
            className="w-full sm:w-auto px-5 py-2.5 rounded-xl bg-neutral-700 hover:bg-neutral-600 text-xs font-bold text-white transition-colors"
          >
            Mevcut Maçta Güncelle
          </button>
          <button
            type="button"
            onClick={() => handleApply(true)}
            className="w-full sm:w-auto px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-xs font-bold text-white flex items-center justify-center gap-1.5 transition-colors shadow-lg shadow-emerald-950/40"
          >
            <RefreshCw className="w-4 h-4" />
            <span>Yeni Maç Başlat (Sıfırla)</span>
          </button>
        </div>
      </div>
    </div>
  );
};
