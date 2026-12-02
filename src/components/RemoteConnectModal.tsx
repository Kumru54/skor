import React, { useEffect, useState } from 'react';
import { X, Wifi, Copy, Check, Smartphone, Globe, AlertCircle, Hash } from 'lucide-react';
import { QRCodeSVG } from 'qrcode.react';
import {
  buildConnectionUrls,
  copyTextToClipboard,
  resolveApiBaseUrl,
  sanitizeTableId,
  ServerIpInfo,
} from '../utils/network';

interface RemoteConnectModalProps {
  isOpen: boolean;
  onClose: () => void;
  onOpenRemotePanel: () => void;
  tableId: string;
  onUpdateTableId: (newTableId: string) => void;
}

export const RemoteConnectModal: React.FC<RemoteConnectModalProps> = ({
  isOpen,
  onClose,
  onOpenRemotePanel,
  tableId,
  onUpdateTableId,
}) => {
  const [ipData, setIpData] = useState<ServerIpInfo | null>(null);
  const [fetchFailed, setFetchFailed] = useState(false);
  const [copied, setCopied] = useState(false);
  const [tableInput, setTableInput] = useState(tableId === 'default' ? '' : tableId);

  useEffect(() => {
    if (isOpen) {
      setTableInput(tableId === 'default' ? '' : tableId);
      setFetchFailed(false);
      resolveApiBaseUrl()
        .then((base) => fetch(`${base}/api/ip`))
        .then((res) => {
          if (!res.ok) throw new Error('ip_error');
          return res.json();
        })
        .then((data: ServerIpInfo) => setIpData(data))
        .catch(() => {
          setFetchFailed(true);
          setIpData(null);
        });
    }
  }, [isOpen, tableId]);

  if (!isOpen) return null;

  const { primaryUrl, lanIps, port, isCloud } = buildConnectionUrls(ipData, tableId);
  const isPureLocalhostFallback =
    !isCloud &&
    lanIps.length === 0 &&
    (primaryUrl.includes('localhost') || primaryUrl.includes('127.0.0.1'));

  const handleCopy = () => {
    copyTextToClipboard(primaryUrl);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleSaveTableId = () => {
    const cleaned = tableInput.trim() ? sanitizeTableId(tableInput) : 'default';
    onUpdateTableId(cleaned);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/85 backdrop-blur-md overflow-y-auto">
      <div className="relative w-full max-w-lg bg-neutral-900 border border-neutral-800 rounded-3xl shadow-2xl p-6 md:p-8 text-neutral-100 animate-in fade-in zoom-in-95 duration-200 my-4">
        {/* Close Button */}
        <button
          onClick={onClose}
          className="absolute top-5 right-5 p-2 rounded-xl bg-neutral-800 hover:bg-neutral-700 text-neutral-400 hover:text-white transition-colors"
          aria-label="Kapat"
        >
          <X className="w-5 h-5" />
        </button>

        {/* Title */}
        <div className="flex items-center gap-3 mb-4">
          <div className="w-10 h-10 rounded-2xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 flex items-center justify-center">
            <Wifi className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-xl font-bold text-white tracking-tight">
              Uzaktan Yönetici & İsim Girişi
            </h2>
            <p className="text-xs text-neutral-400">
              Bilgisayar veya telefondan bağlanıp oyuncu isimlerini ve maçı yönetin
            </p>
          </div>
        </div>

        {/* Masa Kodu / Çoklu Masa Desteği */}
        <div className="p-3.5 rounded-2xl bg-neutral-950/80 border border-neutral-800 space-y-2 mb-4">
          <div className="flex items-center justify-between text-xs">
            <span className="font-bold text-neutral-300 flex items-center gap-1.5">
              <Hash className="w-3.5 h-3.5 text-emerald-400" />
              Masa Kodu (Çoklu Cihaz İçin)
            </span>
            <span className="text-[11px] text-neutral-500">
              Aktif: <strong className="text-emerald-400">{tableId === 'default' ? 'Varsayılan' : tableId}</strong>
            </span>
          </div>
          <div className="flex items-center gap-2">
            <input
              type="text"
              value={tableInput}
              onChange={(e) => setTableInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') handleSaveTableId();
              }}
              placeholder="Örn: masa-1 veya masa-2 (boş = varsayılan)"
              className="flex-1 bg-neutral-900 border border-neutral-800 rounded-xl px-3 py-1.5 text-xs font-mono text-white focus:outline-none focus:border-emerald-500"
            />
            <button
              type="button"
              onClick={handleSaveTableId}
              className="px-3 py-1.5 rounded-xl bg-neutral-800 hover:bg-neutral-700 text-xs font-semibold text-white transition-colors"
            >
              Uygula
            </button>
          </div>
        </div>

        {/* QR Code and Instructions Box */}
        <div className="p-5 rounded-2xl bg-neutral-950/80 border border-neutral-800 flex flex-col sm:flex-row items-center gap-5 my-4">
          {/* QR Code */}
          <div className="p-3 bg-white rounded-2xl shadow-md shrink-0">
            <QRCodeSVG value={primaryUrl} size={130} level="M" />
          </div>

          {/* Quick Step Guide */}
          <div className="flex-1 text-xs space-y-2 text-neutral-300">
            <div className="font-semibold text-white text-sm mb-1">Nasıl Bağlanılır?</div>
            <p className="flex items-start gap-1.5 text-neutral-400">
              <span className="font-bold text-emerald-400">1.</span>
              <span>Bilgisayardan aşağıdaki adresi açın veya telefondan QR kodu okutun.</span>
            </p>
            <p className="flex items-start gap-1.5 text-neutral-400">
              <span className="font-bold text-emerald-400">2.</span>
              <span>
                Birden fazla masa yönetiyorsanız her cihaza farklı <strong>Masa Kodu</strong> (ör. masa-1, masa-2) veya kendi yerel IP adresini verin.
              </span>
            </p>
            <p className="flex items-start gap-1.5 text-neutral-400">
              <span className="font-bold text-emerald-400">3.</span>
              <span>Oyuncu isimlerini girip tek tıkla ekrana gönderin.</span>
            </p>
          </div>
        </div>

        {/* IP Address Details */}
        <div className="space-y-3 text-xs my-4">
          <div>
            <span className="text-neutral-400 font-semibold block mb-1">
              Bağlantı Adresi (URL / IP):
            </span>
            <div className="flex items-center gap-2 p-2.5 rounded-xl bg-neutral-950 border border-neutral-800 text-neutral-200 font-mono">
              <Globe className="w-4 h-4 text-emerald-400 shrink-0" />
              <span className="truncate flex-1 select-all">{primaryUrl}</span>
              <button
                onClick={handleCopy}
                className="p-1.5 rounded-lg bg-neutral-800 hover:bg-neutral-700 text-neutral-300 hover:text-white transition-colors"
                title="Kopyala"
              >
                {copied ? <Check className="w-4 h-4 text-emerald-400" /> : <Copy className="w-4 h-4" />}
              </button>
            </div>
          </div>

          {/* Local network IPs detected */}
          {lanIps.length > 0 && (
            <div className="p-3 rounded-xl bg-neutral-950/40 border border-neutral-800/80 text-[11px] text-neutral-400">
              <span className="font-semibold text-neutral-300 block mb-1">
                Yerel Ağ IP Adresleri (Bilgisayardan doğrudan girebilirsiniz):
              </span>
              <div className="flex flex-wrap gap-2">
                {lanIps.map((ip) => (
                  <span
                    key={ip}
                    className="px-2 py-0.5 rounded bg-neutral-900 border border-neutral-800 font-mono text-emerald-300 select-all"
                  >
                    http://{ip}:{port}/?mode=remote
                  </span>
                ))}
              </div>
            </div>
          )}

          {/* Note when running as pure offline APK or cloud */}
          {(fetchFailed || isPureLocalhostFallback) && (
            <div className="p-3 rounded-xl bg-amber-500/10 border border-amber-500/30 text-[11px] text-amber-200 flex items-start gap-2">
              <AlertCircle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
              <span>
                Bu cihazda yerel sunucu algılanamadı (çevrimdışı APK/WebView modu). Bilgisayarınızın doğrudan IP ile bağlanabilmesi için uygulamanın bu adresteki web/Node sunucusu üzerinden açılması veya yukarıdaki <strong>Masa Kodu</strong> ile paylaşım adresinden bağlanması gerekir.
              </span>
            </div>
          )}

          {isCloud && (
            <div className="p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-[11px] text-emerald-200 flex items-start gap-2">
              <Wifi className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
              <span>
                Bulut / Paylaşım sunucusundasınız. Her tablete ayrı <strong>Masa Kodu</strong> (ör. <code className="font-mono">masa-1</code>, <code className="font-mono">masa-2</code>) verip bilgisayarınızdan bu bağlantı üzerinden tüm masaları ayrı ayrı yönetebilirsiniz.
              </span>
            </div>
          )}
        </div>

        {/* Action Buttons */}
        <div className="flex items-center justify-between gap-3 pt-3 border-t border-neutral-800">
          <button
            onClick={() => {
              onClose();
              onOpenRemotePanel();
            }}
            className="px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-xs font-bold text-white flex items-center gap-1.5 transition-colors shadow-md"
          >
            <Smartphone className="w-4 h-4" />
            <span>Yönetici Panelini Aç</span>
          </button>

          <button
            onClick={onClose}
            className="px-5 py-2.5 rounded-xl bg-neutral-800 hover:bg-neutral-700 text-xs font-semibold text-white transition-colors"
          >
            Kapat
          </button>
        </div>
      </div>
    </div>
  );
};
