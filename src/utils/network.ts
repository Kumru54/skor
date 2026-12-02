export interface ServerIpInfo {
  ips: string[];
  port: number;
  detectedHost?: string;
  isCloudEnv?: boolean;
  appUrl: string;
}

export interface SavedRemoteTarget {
  id: string;
  label: string;
  host: string;
  tableId: string;
}

const TABLE_ID_KEY = 'carom_billiards_table_id_v1';
const SAVED_TARGETS_KEY = 'carom_billiards_remote_targets_v1';

let cachedApiBase: string | null = null;

export function isCapacitorNative(): boolean {
  if (typeof window === 'undefined') return false;
  const win = window as unknown as {
    Capacitor?: { isNativePlatform?: () => boolean; getPlatform?: () => string };
  };
  if (win.Capacitor && typeof win.Capacitor.isNativePlatform === 'function') {
    return win.Capacitor.isNativePlatform();
  }
  return window.location.protocol === 'capacitor:' || window.location.protocol === 'file:';
}

/**
 * Resolves the API server base URL:
 * - Same-origin ('') on normal web / Node server
 * - 'http://127.0.0.1:3000' when running inside Capacitor Android APK with embedded LocalScoreboardServer
 */
export async function resolveApiBaseUrl(): Promise<string> {
  if (cachedApiBase !== null) return cachedApiBase;
  if (typeof window === 'undefined') return '';

  const isLocalCapacitorShell =
    isCapacitorNative() ||
    ((window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1') &&
      window.location.port !== '3000');

  if (!isLocalCapacitorShell) {
    cachedApiBase = '';
    return '';
  }

  // Try embedded LocalScoreboardServer on port 3000 first inside Capacitor
  try {
    const res = await fetch('http://127.0.0.1:3000/api/ip', { method: 'GET' });
    if (res.ok) {
      cachedApiBase = 'http://127.0.0.1:3000';
      return cachedApiBase;
    }
  } catch {
    // ignore
  }

  cachedApiBase = '';
  return '';
}

export function getCachedApiBaseUrl(): string {
  if (cachedApiBase !== null) return cachedApiBase;
  if (typeof window !== 'undefined' && isCapacitorNative()) {
    return 'http://127.0.0.1:3000';
  }
  return '';
}

export async function copyTextToClipboard(text: string): Promise<boolean> {
  if (typeof navigator !== 'undefined' && navigator.clipboard && navigator.clipboard.writeText) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      // fall through to execCommand fallback
    }
  }
  if (typeof document !== 'undefined') {
    try {
      const textarea = document.createElement('textarea');
      textarea.value = text;
      textarea.style.position = 'fixed';
      textarea.style.opacity = '0';
      document.body.appendChild(textarea);
      textarea.focus();
      textarea.select();
      const ok = document.execCommand('copy');
      document.body.removeChild(textarea);
      return ok;
    } catch {
      return false;
    }
  }
  return false;
}

export function sanitizeTableId(raw: string): string {
  const cleaned = raw.trim().toLowerCase().replace(/[^a-z0-9._-]/g, '-');
  return cleaned || 'default';
}

export function getInitialTableId(): string {
  if (typeof window === 'undefined') return 'default';
  const params = new URLSearchParams(window.location.search);
  const fromUrl = params.get('table');
  if (fromUrl && fromUrl.trim()) {
    const cleaned = sanitizeTableId(fromUrl);
    try {
      localStorage.setItem(TABLE_ID_KEY, cleaned);
    } catch {
      // ignore
    }
    return cleaned;
  }
  try {
    return localStorage.getItem(TABLE_ID_KEY) || 'default';
  } catch {
    return 'default';
  }
}

export function persistTableId(tableId: string): string {
  const cleaned = sanitizeTableId(tableId);
  try {
    localStorage.setItem(TABLE_ID_KEY, cleaned);
  } catch {
    // ignore
  }
  if (typeof window !== 'undefined') {
    const url = new URL(window.location.href);
    if (cleaned === 'default') {
      url.searchParams.delete('table');
    } else {
      url.searchParams.set('table', cleaned);
    }
    window.history.replaceState({}, '', url.toString());
  }
  return cleaned;
}

export function isLocalLoopbackHost(host: string): boolean {
  const h = host.toLowerCase();
  return h === 'localhost' || h === '127.0.0.1' || h.startsWith('localhost:') || h.startsWith('127.0.0.1:');
}

export function isPrivateLanIp(ip: string): boolean {
  return (
    ip.startsWith('192.168.') ||
    ip.startsWith('10.') ||
    /^172\.(1[6-9]|2\d|3[0-1])\./.test(ip)
  );
}

/**
 * Normalizes user-entered host/IP such as "192.168.1.100" or "192.168.1.102:3000"
 * into a full base URL (defaults bare IPv4/local hostnames to http://...:3000).
 */
export function normalizeTargetHost(rawInput: string): string {
  let clean = rawInput.trim().replace(/\/+$/, '');
  if (!clean) {
    if (typeof window !== 'undefined') return window.location.origin;
    return 'http://localhost:3000';
  }

  // Strip accidental /?mode=remote suffix if user pasted the full URL
  clean = clean.replace(/\/\?.*$/, '');

  const hasProtocol = clean.startsWith('http://') || clean.startsWith('https://');
  if (!hasProtocol) {
    clean = `http://${clean}`;
  }

  try {
    const parsed = new URL(clean);
    const isBareIp = /^\d{1,3}(\.\d{1,3}){3}$/.test(parsed.hostname);
    if ((isBareIp || parsed.hostname === 'localhost') && !parsed.port) {
      parsed.port = '3000';
    }
    return parsed.origin;
  } catch {
    return clean;
  }
}

export function buildConnectionUrls(
  ipData: ServerIpInfo | null,
  tableId: string
): {
  primaryUrl: string;
  lanIps: string[];
  port: number;
  isCloud: boolean;
  hasLocalServer: boolean;
} {
  const origin = typeof window !== 'undefined' ? window.location.origin : '';
  const hostname = typeof window !== 'undefined' ? window.location.hostname : '';
  const isCloud = Boolean(ipData?.isCloudEnv || origin.includes('run.app'));
  const port = ipData?.port || 3000;
  const tableSuffix = tableId && tableId !== 'default' ? `&table=${encodeURIComponent(tableId)}` : '';

  const validLanIps = (ipData?.ips || []).filter(
    (ip) => ip !== '127.0.0.1' && ip !== 'localhost' && !ip.startsWith('169.254.')
  );

  // Best LAN IP (prioritize 192.168.x.x / 10.x.x.x / 172.16-31.x.x)
  const bestLanIp =
    validLanIps.find((ip) => isPrivateLanIp(ip)) ||
    (hostname && !isLocalLoopbackHost(hostname) && !origin.includes('run.app') ? hostname : '') ||
    validLanIps[0] ||
    '';

  const hasLocalServer = Boolean(ipData !== null && !isCloud);

  if (isCloud) {
    return {
      primaryUrl: `${origin}/?mode=remote${tableSuffix}`,
      lanIps: [],
      port,
      isCloud: true,
      hasLocalServer: false,
    };
  }

  if (bestLanIp) {
    return {
      primaryUrl: `http://${bestLanIp}:${port}/?mode=remote${tableSuffix}`,
      lanIps: validLanIps.length > 0 ? validLanIps : [bestLanIp],
      port,
      isCloud: false,
      hasLocalServer,
    };
  }

  // Fallback when running completely offline (e.g. Capacitor APK without local server)
  return {
    primaryUrl: `${origin}/?mode=remote${tableSuffix}`,
    lanIps: [],
    port,
    isCloud: false,
    hasLocalServer,
  };
}

export function loadSavedRemoteTargets(): SavedRemoteTarget[] {
  try {
    const raw = localStorage.getItem(SAVED_TARGETS_KEY);
    if (!raw) return [];
    return JSON.parse(raw) as SavedRemoteTarget[];
  } catch {
    return [];
  }
}

export function saveRemoteTargets(targets: SavedRemoteTarget[]): void {
  try {
    localStorage.setItem(SAVED_TARGETS_KEY, JSON.stringify(targets));
  } catch {
    // ignore
  }
}
