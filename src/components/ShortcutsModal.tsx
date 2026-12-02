import React from 'react';
import { X, Tv, Keyboard } from 'lucide-react';

interface ShortcutsModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const ShortcutsModal: React.FC<ShortcutsModalProps> = ({ isOpen, onClose }) => {
  if (!isOpen) return null;

  const remoteShortcuts = [
    { key: 'V+ / Sağ Ok (→) / Kanal +', desc: 'Aktif oyuncuya +1 Sayı ekle', highlight: true },
    { key: 'V- / Sol Ok (←) / Kanal -', desc: 'Aktif oyuncudan -1 Sayı eksilt', highlight: true },
    { key: 'OK (Orta Tuş / Enter)', desc: 'Diğer oyuncuya geç (İstekayı bitir ve süreyi sıfırla)', highlight: true },
    { key: 'Aşağı Ok (↓)', desc: 'Geri Al (Undo - önceki skora dön)', highlight: true },
    { key: 'Yukarı Ok (↑)', desc: 'İleri Al (Redo - sonraki skora dön)', highlight: true },
    { key: 'MENÜ / AYARLAR / HOME', desc: 'Ayarlar Menüsü (Bitiş Sayısı, Istaka Sınırı ve IP Bilgisi)', highlight: true },
  ];

  const keyboardShortcuts = [
    { key: 'Boşluk (Space)', desc: 'Aktif oyuncuya +1 Sayı' },
    { key: '+ / -', desc: 'Sayı ekle / eksilt' },
    { key: 'P', desc: 'Vuruş süresini başlat / duraklat' },
    { key: 'R', desc: 'Vuruş süresini sıfırla (40s)' },
    { key: 'M', desc: 'Aktif oyuncunun mola hakkını kullan' },
    { key: 'Tab', desc: 'Vuruş sırasını diğer oyuncuya geçir' },
    { key: 'F', desc: 'Tam ekran modunu aç / kapat' },
  ];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm">
      <div className="relative w-full max-w-lg bg-neutral-900 border border-neutral-800 rounded-3xl shadow-2xl p-6 text-neutral-100 max-h-[88vh] overflow-y-auto">
        <div className="flex items-center justify-between pb-3 border-b border-neutral-800">
          <div className="flex items-center gap-2">
            <Tv className="w-5 h-5 text-emerald-400" />
            <h2 className="text-lg font-bold text-white">Kumanda & Hakem Kontrolleri</h2>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg bg-neutral-800 hover:bg-neutral-700 text-neutral-400 hover:text-white"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Remote Section */}
        <div className="my-4">
          <span className="text-xs font-bold uppercase tracking-wider text-emerald-400 block mb-2">
            TV Stick / Sunum Kumandası Tuşları
          </span>
          <div className="space-y-2">
            {remoteShortcuts.map((sc, i) => (
              <div
                key={i}
                className="flex items-center justify-between p-2.5 rounded-xl bg-neutral-950/80 border border-emerald-500/30 text-xs shadow-sm"
              >
                <span className="text-neutral-200 font-medium">{sc.desc}</span>
                <kbd className="px-2.5 py-1 rounded bg-neutral-800 border border-emerald-500/50 font-mono text-emerald-300 font-bold shadow-sm shrink-0 ml-2">
                  {sc.key}
                </kbd>
              </div>
            ))}
          </div>
          <p className="mt-2.5 text-[11px] text-neutral-400 leading-relaxed">
            Not: Bazı TV Stick kumandalarında V+ / V- tuşları doğrudan TV sesini (IR/CEC) kontrol ettiği için Android cihaza sinyal göndermez. Bu durumda kumandadaki <strong className="text-emerald-300">Sağ (→) / Sol (←)</strong> veya <strong className="text-emerald-300">Kanal +/-</strong> tuşları ile sayı yazabilirsiniz.
          </p>
        </div>

        {/* Keyboard Section */}
        <div className="my-4">
          <span className="text-xs font-bold uppercase tracking-wider text-neutral-400 block mb-2">
            Diğer Klavye Kısayolları
          </span>
          <div className="space-y-1.5">
            {keyboardShortcuts.map((sc, i) => (
              <div
                key={i}
                className="flex items-center justify-between p-2 rounded-xl bg-neutral-950/50 border border-neutral-800/80 text-xs"
              >
                <span className="text-neutral-400">{sc.desc}</span>
                <kbd className="px-2 py-0.5 rounded bg-neutral-800 border border-neutral-700 font-mono text-neutral-300 font-semibold shrink-0 ml-2">
                  {sc.key}
                </kbd>
              </div>
            ))}
          </div>
        </div>

        <div className="flex justify-end pt-2 border-t border-neutral-800">
          <button
            onClick={onClose}
            className="px-4 py-2 rounded-xl bg-neutral-800 hover:bg-neutral-700 text-xs font-semibold text-white"
          >
            Anladım
          </button>
        </div>
      </div>
    </div>
  );
};
