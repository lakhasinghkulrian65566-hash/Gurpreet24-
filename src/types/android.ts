export type WrapperTarget = 'webview' | 'twa' | 'capacitor';
export type SourceMode = 'url' | 'html';
export type OrientationMode = 'unspecified' | 'portrait' | 'landscape';
export type AdaptiveShape = 'squircle' | 'circle' | 'rounded' | 'square';
export type IconGlyph = 'bolt' | 'compass' | 'layers' | 'box' | 'terminal' | 'globe';

export interface PermissionOption {
  id: string;
  manifestName: string;
  label: string;
  description: string;
  required?: boolean;
}

export interface ApkProjectConfig {
  appName: string;
  packageId: string;
  versionName: string;
  versionCode: number;
  minSdk: number;
  targetSdk: number;
  wrapperTarget: WrapperTarget;
  sourceMode: SourceMode;
  webUrl: string;
  htmlContent: string;
  orientation: OrientationMode;
  enableJavaScript: boolean;
  enableDomStorage: boolean;
  enablePullToRefresh: boolean;
  allowCleartextTraffic: boolean;
  fullscreenImmersive: boolean;
  statusBarColor: string;
  splashBackgroundColor: string;
  iconBackgroundColor: string;
  iconForegroundColor: string;
  iconGlyph: IconGlyph;
  customIconDataUrl: string | null;
  adaptiveShape: AdaptiveShape;
  permissions: string[];
  sha256Fingerprint: string;
}

export interface GeneratedFile {
  path: string;
  language: 'xml' | 'kotlin' | 'gradle' | 'json' | 'yaml' | 'markdown' | 'html' | 'properties';
  content: string;
  summary: string;
}

export const ANDROID_PERMISSIONS: PermissionOption[] = [
  {
    id: 'INTERNET',
    manifestName: 'android.permission.INTERNET',
    label: 'Internet Access',
    description: 'Required to load remote web pages and APIs.',
    required: true,
  },
  {
    id: 'ACCESS_NETWORK_STATE',
    manifestName: 'android.permission.ACCESS_NETWORK_STATE',
    label: 'Network State',
    description: 'Detect online and offline connectivity transitions.',
  },
  {
    id: 'CAMERA',
    manifestName: 'android.permission.CAMERA',
    label: 'Camera',
    description: 'Allow WebRTC and file inputs to capture photos or video.',
  },
  {
    id: 'ACCESS_FINE_LOCATION',
    manifestName: 'android.permission.ACCESS_FINE_LOCATION',
    label: 'Precise Location',
    description: 'Enable HTML5 Geolocation API inside the Android container.',
  },
  {
    id: 'RECORD_AUDIO',
    manifestName: 'android.permission.RECORD_AUDIO',
    label: 'Microphone',
    description: 'Allow voice recording and audio calls via WebAudio.',
  },
  {
    id: 'POST_NOTIFICATIONS',
    manifestName: 'android.permission.POST_NOTIFICATIONS',
    label: 'Notifications (API 33+)',
    description: 'Request runtime notification permission on Android 13+.',
  },
  {
    id: 'VIBRATE',
    manifestName: 'android.permission.VIBRATE',
    label: 'Haptic Vibration',
    description: 'Support navigator.vibrate() tactile feedback.',
  },
];

export const DEFAULT_HTML_BUNDLE = `<!doctype html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0, viewport-fit=cover" />
    <title>FieldOps Companion</title>
    <style>
      * { box-sizing: border-box; margin: 0; padding: 0; }
      body {
        font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
        background: #f8fafc;
        color: #0f172a;
        padding: 24px 20px;
      }
      header {
        display: flex;
        align-items: center;
        justify-content: space-between;
        padding-bottom: 16px;
        border-bottom: 1px solid #e2e8f0;
      }
      h1 { font-size: 20px; font-weight: 700; }
      .meta { font-size: 12px; color: #64748b; margin-top: 4px; }
      .card {
        margin-top: 16px;
        background: #ffffff;
        border: 1px solid #e2e8f0;
        border-radius: 12px;
        padding: 16px;
      }
      .row {
        display: flex;
        justify-content: space-between;
        padding: 10px 0;
        border-bottom: 1px solid #f1f5f9;
        font-size: 14px;
      }
      .row:last-child { border-bottom: none; }
      button {
        margin-top: 16px;
        width: 100%;
        padding: 12px;
        border: none;
        border-radius: 10px;
        background: #059669;
        color: #ffffff;
        font-size: 14px;
        font-weight: 600;
        cursor: pointer;
      }
    </style>
  </head>
  <body>
    <header>
      <div>
        <h1>FieldOps Companion</h1>
        <div class="meta">Offline-ready Android Asset Bundle</div>
      </div>
    </header>
    <div class="card">
      <div class="row"><span>Shift Status</span><strong>Active</strong></div>
      <div class="row"><span>Pending Inspections</span><strong>4</strong></div>
      <div class="row"><span>Sync Queue</span><strong>Up to date</strong></div>
      <button onclick="document.querySelector('.meta').textContent = 'Synced at ' + new Date().toLocaleTimeString()">
        Run Local Check
      </button>
    </div>
  </body>
</html>`;

export const DEFAULT_CONFIG: ApkProjectConfig = {
  appName: 'FieldOps Companion',
  packageId: 'com.fieldops.companion',
  versionName: '1.0.0',
  versionCode: 1,
  minSdk: 24,
  targetSdk: 35,
  wrapperTarget: 'webview',
  sourceMode: 'url',
  webUrl: 'https://fieldops.example.com',
  htmlContent: DEFAULT_HTML_BUNDLE,
  orientation: 'portrait',
  enableJavaScript: true,
  enableDomStorage: true,
  enablePullToRefresh: true,
  allowCleartextTraffic: false,
  fullscreenImmersive: false,
  statusBarColor: '#0F172A',
  splashBackgroundColor: '#0F172A',
  iconBackgroundColor: '#059669',
  iconForegroundColor: '#FFFFFF',
  iconGlyph: 'compass',
  customIconDataUrl: null,
  adaptiveShape: 'squircle',
  permissions: ['INTERNET', 'ACCESS_NETWORK_STATE', 'POST_NOTIFICATIONS'],
  sha256Fingerprint: 'AA:BB:CC:DD:EE:FF:00:11:22:33:44:55:66:77:88:99:AA:BB:CC:DD:EE:FF:00:11:22:33:44:55:66:77:88:99',
};
