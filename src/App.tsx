import React, { useMemo, useRef, useState } from 'react';
import {
  Check,
  Copy,
  Download,
  FileCode2,
  FolderArchive,
  Globe,
  Image as ImageIcon,
  Layers,
  Lock,
  RotateCcw,
  Shield,
  Sliders,
  Terminal,
  Upload,
} from 'lucide-react';
import { DevicePreview } from './components/DevicePreview';
import { FileExplorer } from './components/FileExplorer';
import {
  ANDROID_PERMISSIONS,
  DEFAULT_CONFIG,
  DEFAULT_HTML_BUNDLE,
  type AdaptiveShape,
  type ApkProjectConfig,
  type IconGlyph,
  type OrientationMode,
  type WrapperTarget,
} from './types/android';
import {
  generateAndroidProjectFiles,
  exportAndroidProjectZip,
  isValidPackageId,
  slugifyAppName,
} from './utils/androidProjectGenerator';
import { renderIconDataUrl } from './utils/iconGenerator';

type ConfigTab = 'identity' | 'source' | 'icon' | 'permissions';

const PRESETS: Array<{
  id: string;
  label: string;
  patch: Partial<ApkProjectConfig>;
}> = [
  {
    id: 'webview',
    label: 'WebView App',
    patch: {
      appName: 'FieldOps Companion',
      packageId: 'com.fieldops.companion',
      wrapperTarget: 'webview',
      sourceMode: 'url',
      webUrl: 'https://fieldops.example.com',
      iconGlyph: 'compass',
      iconBackgroundColor: '#059669',
      statusBarColor: '#0F172A',
      splashBackgroundColor: '#0F172A',
    },
  },
  {
    id: 'twa',
    label: 'PWA via TWA',
    patch: {
      appName: 'Storefront Mobile',
      packageId: 'com.storefront.pwa',
      wrapperTarget: 'twa',
      sourceMode: 'url',
      webUrl: 'https://shop.example.com',
      iconGlyph: 'box',
      iconBackgroundColor: '#0F172A',
      statusBarColor: '#0F172A',
      splashBackgroundColor: '#FFFFFF',
    },
  },
  {
    id: 'offline',
    label: 'Offline HTML APK',
    patch: {
      appName: 'Pocket Field Guide',
      packageId: 'com.pocket.fieldguide',
      wrapperTarget: 'capacitor',
      sourceMode: 'html',
      htmlContent: DEFAULT_HTML_BUNDLE,
      iconGlyph: 'layers',
      iconBackgroundColor: '#1D4ED8',
      statusBarColor: '#1E3A8A',
      splashBackgroundColor: '#1E3A8A',
    },
  },
];

const GLYPH_OPTIONS: Array<{ id: IconGlyph; label: string }> = [
  { id: 'compass', label: 'Compass' },
  { id: 'bolt', label: 'Bolt' },
  { id: 'layers', label: 'Layers' },
  { id: 'box', label: 'Cube' },
  { id: 'terminal', label: 'Terminal' },
  { id: 'globe', label: 'Globe' },
];

const SHAPE_OPTIONS: Array<{ id: AdaptiveShape; label: string }> = [
  { id: 'squircle', label: 'Squircle' },
  { id: 'circle', label: 'Circle' },
  { id: 'rounded', label: 'Rounded' },
  { id: 'square', label: 'Square' },
];

function triggerDownload(blobOrUrl: Blob | string, filename: string) {
  const url =
    typeof blobOrUrl === 'string' ? blobOrUrl : URL.createObjectURL(blobOrUrl);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  if (typeof blobOrUrl !== 'string') {
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
}

export default function App() {
  const [config, setConfig] = useState<ApkProjectConfig>(DEFAULT_CONFIG);
  const [activeTab, setActiveTab] = useState<ConfigTab>('identity');
  const [isExporting, setIsExporting] = useState(false);
  const [exportMessage, setExportMessage] = useState<string | null>(null);
  const [exportError, setExportError] = useState<string | null>(null);
  const [copiedKeytool, setCopiedKeytool] = useState(false);

  const iconInputRef = useRef<HTMLInputElement>(null);
  const htmlInputRef = useRef<HTMLInputElement>(null);

  const generatedFiles = useMemo(() => generateAndroidProjectFiles(config), [config]);
  const packageIdValid = isValidPackageId(config.packageId);

  const updateConfig = <K extends keyof ApkProjectConfig>(
    key: K,
    value: ApkProjectConfig[K]
  ) => {
    setConfig((prev) => ({ ...prev, [key]: value }));
  };

  const handleTogglePermission = (id: string) => {
    if (id === 'INTERNET') return;
    setConfig((prev) => {
      const exists = prev.permissions.includes(id);
      return {
        ...prev,
        permissions: exists
          ? prev.permissions.filter((item) => item !== id)
          : [...prev.permissions, id],
      };
    });
  };

  const handleIconUpload = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        updateConfig('customIconDataUrl', reader.result);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleHtmlUpload = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setConfig((prev) => ({
          ...prev,
          sourceMode: 'html',
          htmlContent: reader.result as string,
        }));
      }
    };
    reader.readAsText(file);
  };

  const handleExportProject = async () => {
    setIsExporting(true);
    setExportError(null);
    setExportMessage(null);
    try {
      const result = await exportAndroidProjectZip(config);
      triggerDownload(result.blob, result.filename);
      setExportMessage(
        `Exported ${result.filename} (${result.fileCount} files including PNG mipmaps & GitHub Actions APK workflow).`
      );
    } catch (err) {
      setExportError(
        err instanceof Error ? err.message : 'Unable to generate ZIP archive.'
      );
    } finally {
      setIsExporting(false);
    }
  };

  const handleDownloadPlayIcon = async () => {
    try {
      const dataUrl = await renderIconDataUrl(config, 512);
      const slug = slugifyAppName(config.appName);
      triggerDownload(dataUrl, `${slug}-icon-512.png`);
    } catch {
      setExportError('Failed to render 512px PNG icon.');
    }
  };

  const keytoolCommand = `keytool -genkeypair -v -keystore release.keystore -alias ${slugifyAppName(
    config.appName
  )} -keyalg RSA -keysize 2048 -validity 10000`;

  const handleCopyKeytool = async () => {
    try {
      await navigator.clipboard.writeText(keytoolCommand);
      setCopiedKeytool(true);
      setTimeout(() => setCopiedKeytool(false), 1800);
    } catch {
      // Ignore clipboard failures
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 text-slate-900">
      {/* 3-Zone Top Bar */}
      <header className="sticky top-0 z-30 bg-white/95 backdrop-blur-xs border-b border-slate-200">
        <div className="max-w-[1280px] mx-auto px-6 h-16 flex items-center justify-between gap-8">
          <a
            href="#top"
            className="font-display text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0"
          >
            DroidPack Studio
          </a>

          <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-slate-600">
            <a
              href="#configure"
              className="hover:text-slate-900 hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
            >
              Configure
            </a>
            <a
              href="#preview"
              className="hover:text-slate-900 hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
            >
              Preview
            </a>
            <a
              href="#files"
              className="hover:text-slate-900 hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
            >
              Project Files
            </a>
            <a
              href="#guide"
              className="hover:text-slate-900 hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
            >
              Build Guide
            </a>
          </nav>

          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={handleExportProject}
              disabled={isExporting}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-emerald-700 hover:bg-emerald-800 disabled:opacity-60 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              {isExporting ? 'Packaging...' : 'Export APK Project'}
            </button>
          </div>
        </div>
      </header>

      <main id="top" className="flex-1">
        {/* Hero Overview */}
        <section className="border-b border-slate-200 bg-white">
          <div className="max-w-[1280px] mx-auto px-6 py-10 flex flex-col lg:flex-row lg:items-end lg:justify-between gap-8">
            <div className="max-w-2xl space-y-3">
              <p className="text-xs font-medium text-emerald-700">
                Android WebView · Trusted Web Activity · Capacitor Pipeline
              </p>
              <h1 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-slate-900 text-balance">
                Package any website or HTML app into a ready-to-compile Android APK project.
              </h1>
              <p className="text-sm sm:text-base text-slate-600 leading-relaxed">
                Configure your Android manifest, permissions, adaptive launcher icons, and splash
                theme in real time. Export a complete Gradle + Kotlin project with an automated
                GitHub Actions workflow that outputs installable <code className="text-xs bg-slate-100 px-1.5 py-0.5 rounded">.apk</code> builds.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {PRESETS.map((preset) => (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => setConfig((prev) => ({ ...prev, ...preset.patch }))}
                  className="px-3.5 py-2 text-xs font-medium rounded-lg border border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100 hover:text-slate-900 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  Load {preset.label}
                </button>
              ))}
            </div>
          </div>
        </section>

        {/* Export Feedback Banner */}
        {(exportMessage || exportError) && (
          <div className="max-w-[1280px] mx-auto px-6 pt-6">
            {exportMessage && (
              <div className="bg-emerald-50 border border-emerald-200 text-emerald-900 rounded-xl px-4 py-3 text-xs sm:text-sm flex items-center justify-between gap-4">
                <span>{exportMessage}</span>
                <button
                  type="button"
                  onClick={() => setExportMessage(null)}
                  className="text-xs font-semibold text-emerald-800 hover:underline whitespace-nowrap shrink-0 cursor-pointer"
                >
                  Dismiss
                </button>
              </div>
            )}
            {exportError && (
              <div className="bg-red-50 border border-red-200 text-red-900 rounded-xl px-4 py-3 text-xs sm:text-sm flex items-center justify-between gap-4">
                <span>{exportError}</span>
                <button
                  type="button"
                  onClick={() => setExportError(null)}
                  className="text-xs font-semibold text-red-800 hover:underline whitespace-nowrap shrink-0 cursor-pointer"
                >
                  Dismiss
                </button>
              </div>
            )}
          </div>
        )}

        {/* Main Studio Workspace */}
        <section id="configure" className="max-w-[1280px] mx-auto px-6 py-8">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
            {/* Left Configurator */}
            <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl overflow-hidden">
              <div className="px-4 py-3 border-b border-slate-200 bg-slate-50/70 flex flex-wrap items-center gap-1.5">
                {(
                  [
                    { id: 'identity', label: 'Identity & Target', icon: Sliders },
                    { id: 'source', label: 'Web Source', icon: Globe },
                    { id: 'icon', label: 'Icon & Theme', icon: ImageIcon },
                    { id: 'permissions', label: 'Permissions & Signing', icon: Shield },
                  ] as const
                ).map((tab) => {
                  const Icon = tab.icon;
                  const active = activeTab === tab.id;
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => setActiveTab(tab.id)}
                      className={`inline-flex items-center gap-2 px-3 py-2 text-xs font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                        active
                          ? 'bg-white text-slate-900 border border-slate-200 shadow-xs'
                          : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
                      }`}
                    >
                      <Icon className={`w-3.5 h-3.5 ${active ? 'text-emerald-700' : 'text-slate-400'}`} />
                      {tab.label}
                    </button>
                  );
                })}
              </div>

              <div className="p-6 space-y-6">
                {activeTab === 'identity' && (
                  <>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                      <div>
                        <label
                          htmlFor="appName"
                          className="block text-xs font-semibold text-slate-700 mb-1.5"
                        >
                          Application Name
                        </label>
                        <input
                          id="appName"
                          type="text"
                          value={config.appName}
                          onChange={(e) => updateConfig('appName', e.target.value)}
                          className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:border-emerald-600"
                          placeholder="My Android App"
                        />
                      </div>

                      <div>
                        <label
                          htmlFor="packageId"
                          className="block text-xs font-semibold text-slate-700 mb-1.5"
                        >
                          Package ID (Application ID)
                        </label>
                        <input
                          id="packageId"
                          type="text"
                          value={config.packageId}
                          onChange={(e) => updateConfig('packageId', e.target.value)}
                          className={`w-full px-3 py-2 text-sm font-mono border rounded-lg focus:outline-none ${
                            packageIdValid
                              ? 'border-slate-200 focus:border-emerald-600'
                              : 'border-amber-400 focus:border-amber-600'
                          }`}
                          placeholder="com.company.appname"
                        />
                        {!packageIdValid && (
                          <p className="text-[11px] text-amber-700 mt-1">
                            Use reverse-domain format like com.example.myapp (lowercase letters, digits, underscores).
                          </p>
                        )}
                      </div>
                    </div>

                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
                      <div>
                        <label
                          htmlFor="versionName"
                          className="block text-xs font-semibold text-slate-700 mb-1.5"
                        >
                          Version Name
                        </label>
                        <input
                          id="versionName"
                          type="text"
                          value={config.versionName}
                          onChange={(e) => updateConfig('versionName', e.target.value)}
                          className="w-full px-3 py-2 text-sm font-mono border border-slate-200 rounded-lg focus:outline-none focus:border-emerald-600"
                        />
                      </div>

                      <div>
                        <label
                          htmlFor="versionCode"
                          className="block text-xs font-semibold text-slate-700 mb-1.5"
                        >
                          Version Code
                        </label>
                        <input
                          id="versionCode"
                          type="number"
                          min={1}
                          value={config.versionCode}
                          onChange={(e) =>
                            updateConfig('versionCode', Math.max(1, Number(e.target.value) || 1))
                          }
                          className="w-full px-3 py-2 text-sm font-mono tabular-nums border border-slate-200 rounded-lg focus:outline-none focus:border-emerald-600"
                        />
                      </div>

                      <div>
                        <label
                          htmlFor="minSdk"
                          className="block text-xs font-semibold text-slate-700 mb-1.5"
                        >
                          Min SDK
                        </label>
                        <select
                          id="minSdk"
                          value={config.minSdk}
                          onChange={(e) => updateConfig('minSdk', Number(e.target.value))}
                          className="w-full px-3 py-2 text-sm font-mono border border-slate-200 rounded-lg bg-white focus:outline-none focus:border-emerald-600"
                        >
                          <option value={24}>API 24 (7.0)</option>
                          <option value={26}>API 26 (8.0)</option>
                          <option value={28}>API 28 (9.0)</option>
                          <option value={30}>API 30 (11)</option>
                        </select>
                      </div>

                      <div>
                        <label
                          htmlFor="targetSdk"
                          className="block text-xs font-semibold text-slate-700 mb-1.5"
                        >
                          Target SDK
                        </label>
                        <select
                          id="targetSdk"
                          value={config.targetSdk}
                          onChange={(e) => updateConfig('targetSdk', Number(e.target.value))}
                          className="w-full px-3 py-2 text-sm font-mono border border-slate-200 rounded-lg bg-white focus:outline-none focus:border-emerald-600"
                        >
                          <option value={34}>API 34 (14)</option>
                          <option value={35}>API 35 (15)</option>
                        </select>
                      </div>
                    </div>

                    <div>
                      <span className="block text-xs font-semibold text-slate-700 mb-2">
                        Android Wrapper Architecture
                      </span>
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                        {(
                          [
                            {
                              id: 'webview',
                              title: 'Kotlin WebView',
                              desc: 'Self-contained WebView shell for remote URLs or offline HTML.',
                            },
                            {
                              id: 'twa',
                              title: 'Trusted Web Activity',
                              desc: 'Chrome-backed fullscreen PWA wrapper with Digital Asset Links.',
                            },
                            {
                              id: 'capacitor',
                              title: 'Capacitor Bridge',
                              desc: 'Includes capacitor.config.json and www asset directory.',
                            },
                          ] as Array<{ id: WrapperTarget; title: string; desc: string }>
                        ).map((mode) => {
                          const selected = config.wrapperTarget === mode.id;
                          return (
                            <button
                              key={mode.id}
                              type="button"
                              onClick={() => updateConfig('wrapperTarget', mode.id)}
                              className={`text-left p-3.5 rounded-lg border transition-colors cursor-pointer ${
                                selected
                                  ? 'border-emerald-600 bg-emerald-50/50'
                                  : 'border-slate-200 bg-white hover:bg-slate-50'
                              }`}
                            >
                              <div className="text-xs font-semibold text-slate-900">
                                {mode.title}
                              </div>
                              <div className="text-[11px] text-slate-600 mt-1 leading-relaxed">
                                {mode.desc}
                              </div>
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    <div>
                      <span className="block text-xs font-semibold text-slate-700 mb-2">
                        Screen Orientation
                      </span>
                      <div className="inline-flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
                        {(
                          [
                            { id: 'portrait', label: 'Portrait' },
                            { id: 'landscape', label: 'Landscape' },
                            { id: 'unspecified', label: 'Auto Rotate' },
                          ] as Array<{ id: OrientationMode; label: string }>
                        ).map((item) => (
                          <button
                            key={item.id}
                            type="button"
                            onClick={() => updateConfig('orientation', item.id)}
                            className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                              config.orientation === item.id
                                ? 'bg-white text-slate-900 shadow-xs'
                                : 'text-slate-600 hover:text-slate-900'
                            }`}
                          >
                            {item.label}
                          </button>
                        ))}
                      </div>
                    </div>
                  </>
                )}

                {activeTab === 'source' && (
                  <>
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div className="inline-flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
                        <button
                          type="button"
                          onClick={() => updateConfig('sourceMode', 'url')}
                          className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                            config.sourceMode === 'url'
                              ? 'bg-white text-slate-900 shadow-xs'
                              : 'text-slate-600 hover:text-slate-900'
                          }`}
                        >
                          Live Website URL
                        </button>
                        <button
                          type="button"
                          onClick={() => updateConfig('sourceMode', 'html')}
                          className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                            config.sourceMode === 'html'
                              ? 'bg-white text-slate-900 shadow-xs'
                              : 'text-slate-600 hover:text-slate-900'
                          }`}
                        >
                          Bundled HTML App
                        </button>
                      </div>

                      {config.sourceMode === 'html' && (
                        <div className="flex items-center gap-2">
                          <input
                            ref={htmlInputRef}
                            type="file"
                            accept=".html,.htm"
                            onChange={handleHtmlUpload}
                            className="hidden"
                          />
                          <button
                            type="button"
                            onClick={() => htmlInputRef.current?.click()}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border border-slate-200 hover:bg-slate-50 cursor-pointer"
                          >
                            <Upload className="w-3.5 h-3.5" />
                            Upload HTML
                          </button>
                          <button
                            type="button"
                            onClick={() => updateConfig('htmlContent', DEFAULT_HTML_BUNDLE)}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border border-slate-200 hover:bg-slate-50 cursor-pointer"
                          >
                            <RotateCcw className="w-3.5 h-3.5" />
                            Reset
                          </button>
                        </div>
                      )}
                    </div>

                    {config.sourceMode === 'url' ? (
                      <div>
                        <label
                          htmlFor="webUrl"
                          className="block text-xs font-semibold text-slate-700 mb-1.5"
                        >
                          Target Website URL
                        </label>
                        <input
                          id="webUrl"
                          type="url"
                          value={config.webUrl}
                          onChange={(e) => updateConfig('webUrl', e.target.value)}
                          placeholder="https://your-web-app.com"
                          className="w-full px-3 py-2 text-sm font-mono border border-slate-200 rounded-lg focus:outline-none focus:border-emerald-600"
                        />
                        <p className="text-xs text-slate-500 mt-1.5">
                          HTTPS URLs work out of the box without cleartext flags. For local HTTP testing, enable Cleartext Traffic below.
                        </p>
                      </div>
                    ) : (
                      <div>
                        <label
                          htmlFor="htmlEditor"
                          className="block text-xs font-semibold text-slate-700 mb-1.5"
                        >
                          index.html (Packaged into app/src/main/assets/www/index.html)
                        </label>
                        <textarea
                          id="htmlEditor"
                          value={config.htmlContent}
                          onChange={(e) => updateConfig('htmlContent', e.target.value)}
                          rows={10}
                          spellCheck={false}
                          className="w-full p-3 text-xs font-mono bg-slate-950 text-slate-100 border border-slate-800 rounded-lg focus:outline-none focus:border-emerald-500"
                        />
                      </div>
                    )}

                    <div className="pt-2 border-t border-slate-100 grid grid-cols-1 sm:grid-cols-2 gap-3">
                      {(
                        [
                          {
                            key: 'enableJavaScript',
                            label: 'Enable JavaScript',
                            desc: 'Required for React, Vite, and interactive pages.',
                          },
                          {
                            key: 'enableDomStorage',
                            label: 'Enable DOM Storage',
                            desc: 'Allows localStorage and sessionStorage persistence.',
                          },
                          {
                            key: 'enablePullToRefresh',
                            label: 'Swipe Down to Refresh',
                            desc: 'Wraps WebView in AndroidX SwipeRefreshLayout.',
                          },
                          {
                            key: 'allowCleartextTraffic',
                            label: 'Allow HTTP (Cleartext)',
                            desc: 'Permits non-HTTPS URLs during local staging.',
                          },
                          {
                            key: 'fullscreenImmersive',
                            label: 'Immersive Fullscreen',
                            desc: 'Hides system status and navigation bars.',
                          },
                        ] as const
                      ).map((opt) => (
                        <label
                          key={opt.key}
                          className="flex items-start gap-3 p-3 rounded-lg border border-slate-200 hover:bg-slate-50 cursor-pointer"
                        >
                          <input
                            type="checkbox"
                            checked={config[opt.key]}
                            onChange={(e) => updateConfig(opt.key, e.target.checked)}
                            className="mt-0.5 h-4 w-4 accent-emerald-700 rounded"
                          />
                          <div>
                            <div className="text-xs font-semibold text-slate-900">
                              {opt.label}
                            </div>
                            <div className="text-[11px] text-slate-500 mt-0.5">{opt.desc}</div>
                          </div>
                        </label>
                      ))}
                    </div>
                  </>
                )}

                {activeTab === 'icon' && (
                  <>
                    <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-slate-100">
                      <div>
                        <h3 className="text-xs font-semibold text-slate-900">
                          Custom Launcher Artwork
                        </h3>
                        <p className="text-[11px] text-slate-500 mt-0.5">
                          Upload PNG/SVG or customize the vector icon below. All 16 Android mipmap PNGs are rendered automatically.
                        </p>
                      </div>
                      <div className="flex items-center gap-2">
                        <input
                          ref={iconInputRef}
                          type="file"
                          accept="image/png,image/jpeg,image/svg+xml,image/webp"
                          onChange={handleIconUpload}
                          className="hidden"
                        />
                        <button
                          type="button"
                          onClick={() => iconInputRef.current?.click()}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border border-slate-200 hover:bg-slate-50 cursor-pointer"
                        >
                          <Upload className="w-3.5 h-3.5" />
                          Upload Icon
                        </button>
                        {config.customIconDataUrl && (
                          <button
                            type="button"
                            onClick={() => updateConfig('customIconDataUrl', null)}
                            className="px-3 py-1.5 text-xs font-medium rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50 cursor-pointer"
                          >
                            Use Vector
                          </button>
                        )}
                      </div>
                    </div>

                    {!config.customIconDataUrl && (
                      <div>
                        <span className="block text-xs font-semibold text-slate-700 mb-2">
                          Vector Glyph
                        </span>
                        <div className="grid grid-cols-3 sm:grid-cols-6 gap-2">
                          {GLYPH_OPTIONS.map((item) => (
                            <button
                              key={item.id}
                              type="button"
                              onClick={() => updateConfig('iconGlyph', item.id)}
                              className={`py-2 px-3 text-xs font-medium rounded-lg border transition-colors cursor-pointer ${
                                config.iconGlyph === item.id
                                  ? 'border-emerald-600 bg-emerald-50 text-emerald-900'
                                  : 'border-slate-200 text-slate-700 hover:bg-slate-50'
                              }`}
                            >
                              {item.label}
                            </button>
                          ))}
                        </div>
                      </div>
                    )}

                    <div>
                      <span className="block text-xs font-semibold text-slate-700 mb-2">
                        Preview Adaptive Mask Shape
                      </span>
                      <div className="inline-flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
                        {SHAPE_OPTIONS.map((shape) => (
                          <button
                            key={shape.id}
                            type="button"
                            onClick={() => updateConfig('adaptiveShape', shape.id)}
                            className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                              config.adaptiveShape === shape.id
                                ? 'bg-white text-slate-900 shadow-xs'
                                : 'text-slate-600 hover:text-slate-900'
                            }`}
                          >
                            {shape.label}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
                      {(
                        [
                          { key: 'iconBackgroundColor', label: 'Icon Background' },
                          { key: 'iconForegroundColor', label: 'Icon Glyph' },
                          { key: 'statusBarColor', label: 'Status Bar' },
                          { key: 'splashBackgroundColor', label: 'Splash Screen' },
                        ] as const
                      ).map((field) => (
                        <div key={field.key}>
                          <label
                            htmlFor={field.key}
                            className="block text-xs font-semibold text-slate-700 mb-1.5"
                          >
                            {field.label}
                          </label>
                          <div className="flex items-center gap-2 border border-slate-200 rounded-lg px-2.5 py-1.5 bg-white">
                            <input
                              id={field.key}
                              type="color"
                              value={config[field.key]}
                              onChange={(e) => updateConfig(field.key, e.target.value)}
                              className="w-6 h-6 rounded border-0 cursor-pointer bg-transparent p-0"
                            />
                            <span className="text-xs font-mono text-slate-700 uppercase">
                              {config[field.key]}
                            </span>
                          </div>
                        </div>
                      ))}
                    </div>
                  </>
                )}

                {activeTab === 'permissions' && (
                  <>
                    <div>
                      <h3 className="text-xs font-semibold text-slate-900 mb-1">
                        Android Manifest Permissions
                      </h3>
                      <p className="text-xs text-slate-500 mb-3">
                        Only declare permissions your web features actually request to avoid Play Store review rejections.
                      </p>

                      <div className="divide-y divide-slate-100 border border-slate-200 rounded-lg">
                        {ANDROID_PERMISSIONS.map((perm) => {
                          const checked =
                            perm.required || config.permissions.includes(perm.id);
                          return (
                            <label
                              key={perm.id}
                              className="flex items-start justify-between gap-4 p-3.5 hover:bg-slate-50 cursor-pointer"
                            >
                              <div className="flex items-start gap-3">
                                <input
                                  type="checkbox"
                                  checked={checked}
                                  disabled={perm.required}
                                  onChange={() => handleTogglePermission(perm.id)}
                                  className="mt-0.5 h-4 w-4 accent-emerald-700 rounded"
                                />
                                <div>
                                  <div className="text-xs font-semibold text-slate-900 flex items-center gap-2">
                                    <span>{perm.label}</span>
                                    {perm.required && (
                                      <span className="inline-flex items-center gap-1 text-[11px] font-normal text-slate-500">
                                        <Lock className="w-3 h-3" />
                                        Required
                                      </span>
                                    )}
                                  </div>
                                  <div className="text-[11px] text-slate-500 mt-0.5">
                                    {perm.description}
                                  </div>
                                </div>
                              </div>
                              <code className="hidden sm:inline text-[11px] font-mono text-slate-400 shrink-0">
                                {perm.id}
                              </code>
                            </label>
                          );
                        })}
                      </div>
                    </div>

                    {config.wrapperTarget === 'twa' && (
                      <div>
                        <label
                          htmlFor="sha256"
                          className="block text-xs font-semibold text-slate-700 mb-1.5"
                        >
                          Signing Key SHA-256 Fingerprint (for Digital Asset Links)
                        </label>
                        <input
                          id="sha256"
                          type="text"
                          value={config.sha256Fingerprint}
                          onChange={(e) => updateConfig('sha256Fingerprint', e.target.value)}
                          className="w-full px-3 py-2 text-xs font-mono border border-slate-200 rounded-lg focus:outline-none focus:border-emerald-600"
                        />
                      </div>
                    )}

                    <div className="border border-slate-200 rounded-lg p-4 bg-slate-50 space-y-2.5">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-semibold text-slate-900">
                          Release Keystore Generator Command
                        </span>
                        <button
                          type="button"
                          onClick={handleCopyKeytool}
                          className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium rounded-md bg-white border border-slate-200 text-slate-700 hover:bg-slate-100 cursor-pointer"
                        >
                          {copiedKeytool ? (
                            <>
                              <Check className="w-3 h-3 text-emerald-700" />
                              Copied
                            </>
                          ) : (
                            <>
                              <Copy className="w-3 h-3" />
                              Copy
                            </>
                          )}
                        </button>
                      </div>
                      <pre className="text-[11px] font-mono text-slate-700 overflow-x-auto bg-white border border-slate-200 rounded-md p-2.5">
                        {keytoolCommand}
                      </pre>
                    </div>
                  </>
                )}
              </div>
            </div>

            {/* Right Preview & Export Summary */}
            <div id="preview" className="lg:col-span-5 space-y-5 lg:sticky lg:top-24">
              <DevicePreview config={config} />

              <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-semibold text-slate-900">
                    Export Bundle Summary
                  </h3>
                  <span className="text-xs font-mono text-slate-500 tabular-nums">
                    v{config.versionName} ({config.versionCode})
                  </span>
                </div>

                <dl className="grid grid-cols-2 gap-3 text-xs border-y border-slate-100 py-3">
                  <div>
                    <dt className="text-slate-500">Generated Sources</dt>
                    <dd className="font-semibold text-slate-900 mt-0.5 tabular-nums">
                      {generatedFiles.length} files
                    </dd>
                  </div>
                  <div>
                    <dt className="text-slate-500">Rendered PNG Icons</dt>
                    <dd className="font-semibold text-slate-900 mt-0.5 tabular-nums">
                      16 assets (48–512px)
                    </dd>
                  </div>
                </dl>

                <div className="flex flex-col sm:flex-row gap-2.5">
                  <button
                    type="button"
                    onClick={handleExportProject}
                    disabled={isExporting}
                    className="flex-1 inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-semibold text-white bg-emerald-700 hover:bg-emerald-800 disabled:opacity-60 rounded-lg transition-colors cursor-pointer"
                  >
                    <FolderArchive className="w-4 h-4" />
                    {isExporting ? 'Building ZIP...' : 'Download Android Project (.zip)'}
                  </button>

                  <button
                    type="button"
                    onClick={handleDownloadPlayIcon}
                    className="inline-flex items-center justify-center gap-2 px-3.5 py-2.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5" />
                    512px PNG
                  </button>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Live File Explorer */}
        <section id="files" className="max-w-[1280px] mx-auto px-6 pb-10">
          <FileExplorer files={generatedFiles} />
        </section>

        {/* APK Compilation Guide */}
        <section id="guide" className="border-t border-slate-200 bg-white">
          <div className="max-w-[1280px] mx-auto px-6 py-12">
            <div className="max-w-2xl mb-8">
              <h2 className="font-display text-2xl font-bold tracking-tight text-slate-900">
                Compile your exported project into an installable APK
              </h2>
              <p className="text-sm text-slate-600 mt-2 leading-relaxed">
                Android <code className="text-xs bg-slate-100 px-1.5 py-0.5 rounded">.apk</code> binaries
                require Java 17, the Android SDK, and Gradle to compile DEX bytecode and sign the package.
                Every exported ZIP includes a ready-to-run cloud workflow and standard Gradle files.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              <div className="border border-slate-200 rounded-xl p-6 space-y-3">
                <div className="flex items-center gap-2.5 text-sm font-semibold text-slate-900">
                  <Layers className="w-4 h-4 text-emerald-700" />
                  <span>01. Cloud Build on GitHub</span>
                </div>
                <p className="text-xs text-slate-600 leading-relaxed">
                  Unzip and push the folder to a GitHub repository. The included{' '}
                  <code className="font-mono bg-slate-100 px-1 rounded">
                    .github/workflows/build-apk.yml
                  </code>{' '}
                  automatically compiles <code className="font-mono">app-debug.apk</code> as a downloadable artifact—no local Android Studio required.
                </p>
              </div>

              <div className="border border-slate-200 rounded-xl p-6 space-y-3">
                <div className="flex items-center gap-2.5 text-sm font-semibold text-slate-900">
                  <FileCode2 className="w-4 h-4 text-emerald-700" />
                  <span>02. Open in Android Studio</span>
                </div>
                <p className="text-xs text-slate-600 leading-relaxed">
                  Extract the ZIP archive and open the directory in Android Studio. Let Gradle sync
                  the AndroidX and SplashScreen dependencies, then choose{' '}
                  <strong className="font-medium text-slate-800">
                    Build &gt; Build APK(s)
                  </strong>
                  .
                </p>
              </div>

              <div className="border border-slate-200 rounded-xl p-6 space-y-3">
                <div className="flex items-center gap-2.5 text-sm font-semibold text-slate-900">
                  <Terminal className="w-4 h-4 text-emerald-700" />
                  <span>03. Gradle Command Line</span>
                </div>
                <p className="text-xs text-slate-600 leading-relaxed">
                  With JDK 17 and Android SDK installed locally, run{' '}
                  <code className="font-mono bg-slate-100 px-1 rounded">
                    gradle assembleDebug
                  </code>{' '}
                  in the extracted folder. Your APK outputs directly to{' '}
                  <code className="font-mono">app/build/outputs/apk/debug/</code>.
                </p>
              </div>
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-slate-200 bg-slate-50">
        <div className="max-w-[1280px] mx-auto px-6 py-6 flex flex-wrap items-center justify-between gap-4 text-xs text-slate-500">
          <span>DroidPack Studio · Client-side Android project &amp; mipmap bundler</span>
          <button
            type="button"
            onClick={() => setConfig(DEFAULT_CONFIG)}
            className="text-slate-600 hover:text-slate-900 hover:underline cursor-pointer"
          >
            Reset Studio Defaults
          </button>
        </div>
      </footer>
    </div>
  );
}
