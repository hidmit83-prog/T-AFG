type FullscreenElement = HTMLElement & {
  webkitRequestFullscreen?: () => Promise<void> | void;
  mozRequestFullScreen?: () => Promise<void> | void;
  msRequestFullscreen?: () => Promise<void> | void;
};

type FullscreenDocument = Document & {
  webkitFullscreenElement?: Element | null;
  mozFullScreenElement?: Element | null;
  msFullscreenElement?: Element | null;
  webkitExitFullscreen?: () => Promise<void> | void;
  mozCancelFullScreen?: () => Promise<void> | void;
  msExitFullscreen?: () => Promise<void> | void;
};

type LockableOrientation = ScreenOrientation & {
  lock?: (orientation: 'landscape' | 'landscape-primary' | 'any') => Promise<void>;
  unlock?: () => void;
};

type LegacyScreen = Screen & {
  lockOrientation?: (orientation: string | string[]) => boolean;
  webkitLockOrientation?: (orientation: string | string[]) => boolean;
  mozLockOrientation?: (orientation: string | string[]) => boolean;
  msLockOrientation?: (orientation: string | string[]) => boolean;
  unlockOrientation?: () => boolean;
  webkitUnlockOrientation?: () => boolean;
};

export interface ViewportMetrics {
  width: number;
  height: number;
  isPortrait: boolean;
}

export interface LandscapeRequestResult {
  fullscreen: boolean;
  locked: boolean;
  reason: 'ok' | 'blocked' | 'unsupported' | 'iframe';
}

export function getViewportMetrics(): ViewportMetrics {
  if (typeof window === 'undefined') {
    return { width: 1280, height: 720, isPortrait: false };
  }
  const vv = window.visualViewport;
  const rawW = vv ? vv.width : window.innerWidth;
  const rawH = vv ? vv.height : window.innerHeight;
  const width = Math.max(1, Math.round(rawW));
  const height = Math.max(1, Math.round(rawH));
  const isPortrait = height > width && width < 960;
  return { width, height, isPortrait };
}

export function isFullscreenActive(): boolean {
  if (typeof document === 'undefined') return false;
  const doc = document as FullscreenDocument;
  return Boolean(
    doc.fullscreenElement ||
      doc.webkitFullscreenElement ||
      doc.mozFullScreenElement ||
      doc.msFullscreenElement
  );
}

export function isFullscreenSupported(): boolean {
  if (typeof document === 'undefined') return false;
  const el = document.documentElement as FullscreenElement;
  return Boolean(
    el.requestFullscreen ||
      el.webkitRequestFullscreen ||
      el.mozRequestFullScreen ||
      el.msRequestFullscreen
  );
}

export function isOrientationLockSupported(): boolean {
  if (typeof screen === 'undefined') return false;
  const orient = screen.orientation as LockableOrientation | undefined;
  const leg = screen as LegacyScreen;
  return Boolean(
    (orient && typeof orient.lock === 'function') ||
      typeof leg.lockOrientation === 'function' ||
      typeof leg.webkitLockOrientation === 'function' ||
      typeof leg.mozLockOrientation === 'function' ||
      typeof leg.msLockOrientation === 'function'
  );
}

export function isPortraitViewport(): boolean {
  return getViewportMetrics().isPortrait;
}

function isInsideIframe(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    return window.self !== window.top;
  } catch {
    return true;
  }
}

async function tryLockLandscape(): Promise<boolean> {
  if (typeof screen === 'undefined') return false;

  const orient = screen.orientation as LockableOrientation | undefined;
  if (orient && typeof orient.lock === 'function') {
    try {
      await orient.lock('landscape');
      return true;
    } catch {
      try {
        await orient.lock('landscape-primary');
        return true;
      } catch {
        // Fall through to legacy Android WebView / older Chrome APIs
      }
    }
  }

  const leg = screen as LegacyScreen;
  try {
    if (typeof leg.lockOrientation === 'function') {
      if (leg.lockOrientation(['landscape-primary', 'landscape'])) return true;
    }
    if (typeof leg.webkitLockOrientation === 'function') {
      if (leg.webkitLockOrientation('landscape')) return true;
    }
    if (typeof leg.mozLockOrientation === 'function') {
      if (leg.mozLockOrientation('landscape')) return true;
    }
    if (typeof leg.msLockOrientation === 'function') {
      if (leg.msLockOrientation('landscape')) return true;
    }
  } catch {
    // Unsupported or blocked
  }

  return false;
}

/**
 * CRITICAL for Android 9 Chrome:
 * Calls requestFullscreen() SYNCHRONOUSLY inside the user gesture handler
 * before any `await`, then chains screen.orientation.lock('landscape').
 */
export function requestLandscapeFullscreen(): Promise<LandscapeRequestResult> {
  if (typeof document === 'undefined') {
    return Promise.resolve({ fullscreen: false, locked: false, reason: 'unsupported' });
  }

  const inIframe = isInsideIframe();
  const alreadyFs = isFullscreenActive();
  const el = document.documentElement as FullscreenElement;

  let fsPromise: Promise<boolean>;

  if (alreadyFs) {
    fsPromise = Promise.resolve(true);
  } else {
    try {
      let maybePromise: Promise<void> | void;
      if (el.requestFullscreen) {
        maybePromise = el.requestFullscreen({ navigationUI: 'hide' } as FullscreenOptions);
      } else if (el.webkitRequestFullscreen) {
        maybePromise = el.webkitRequestFullscreen();
      } else if (el.mozRequestFullScreen) {
        maybePromise = el.mozRequestFullScreen();
      } else if (el.msRequestFullscreen) {
        maybePromise = el.msRequestFullscreen();
      } else {
        maybePromise = undefined;
      }

      if (maybePromise && typeof (maybePromise as Promise<void>).then === 'function') {
        fsPromise = (maybePromise as Promise<void>)
          .then(() => true)
          .catch(() => isFullscreenActive());
      } else {
        fsPromise = Promise.resolve(isFullscreenActive());
      }
    } catch {
      fsPromise = Promise.resolve(false);
    }
  }

  return fsPromise.then(async (fullscreen) => {
    const locked = await tryLockLandscape();
    if (locked || !isPortraitViewport()) {
      return { fullscreen, locked: true, reason: 'ok' };
    }
    if (inIframe) {
      return { fullscreen, locked: false, reason: 'iframe' };
    }
    if (!isOrientationLockSupported()) {
      return { fullscreen, locked: false, reason: 'unsupported' };
    }
    return { fullscreen, locked: false, reason: 'blocked' };
  });
}

export async function toggleLandscapeFullscreen(): Promise<LandscapeRequestResult> {
  if (isFullscreenActive()) {
    const doc = document as FullscreenDocument;
    try {
      if (doc.exitFullscreen) await doc.exitFullscreen();
      else if (doc.webkitExitFullscreen) await doc.webkitExitFullscreen();
      else if (doc.mozCancelFullScreen) await doc.mozCancelFullScreen();
      else if (doc.msExitFullscreen) await doc.msExitFullscreen();
    } catch {
      // Ignore exit errors
    }
    try {
      const orient = screen.orientation as LockableOrientation | undefined;
      orient?.unlock?.();
    } catch {
      // Ignore unlock errors
    }
    return { fullscreen: false, locked: false, reason: 'ok' };
  }
  return requestLandscapeFullscreen();
}

/**
 * Converts screen-space pointer deltas into local rotated (+90deg CW) landscape deltas.
 * When CSS applies `transform: translate(W, 0) rotate(90deg)` around origin (0,0):
 *   local +X maps to screen +Y (down)
 *   local +Y maps to screen -X (left)
 * Inverse mapping:
 *   localX = screenY
 *   localY = -screenX
 */
export function mapDeltaToLandscape(
  dx: number,
  dy: number,
  rotated: boolean
): { x: number; y: number } {
  if (!rotated) return { x: dx, y: dy };
  return { x: dy, y: -dx };
}
