import React, { useEffect, useState } from 'react';
import { Globe, Smartphone, Sparkles, Wifi } from 'lucide-react';
import type { AdaptiveShape, ApkProjectConfig } from '../types/android';
import { renderIconDataUrl } from '../utils/iconGenerator';

interface DevicePreviewProps {
  config: ApkProjectConfig;
}

type PreviewScreen = 'app' | 'splash' | 'launcher';

const SHAPE_CLASSES: Record<AdaptiveShape, string> = {
  squircle: 'rounded-[22%]',
  circle: 'rounded-full',
  rounded: 'rounded-[18%]',
  square: 'rounded-[6%]',
};

export const DevicePreview: React.FC<DevicePreviewProps> = ({ config }) => {
  const [screen, setScreen] = useState<PreviewScreen>('app');
  const [iconUrl, setIconUrl] = useState<string>('');

  useEffect(() => {
    let active = true;
    renderIconDataUrl(config, 192).then((url) => {
      if (active) setIconUrl(url);
    });
    return () => {
      active = false;
    };
  }, [
    config.iconBackgroundColor,
    config.iconForegroundColor,
    config.iconGlyph,
    config.customIconDataUrl,
  ]);

  const isLandscape = config.orientation === 'landscape';

  return (
    <div className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col gap-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-semibold text-slate-900">Live Android Preview</h2>
          <p className="text-xs text-slate-500 mt-0.5 tabular-nums">
            API {config.minSdk}–{config.targetSdk} · {config.wrapperTarget.toUpperCase()} · {config.orientation}
          </p>
        </div>

        <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
          {(
            [
              { id: 'app', label: 'App View' },
              { id: 'splash', label: 'Splash' },
              { id: 'launcher', label: 'Launcher' },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setScreen(tab.id)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                screen === tab.id
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      <div className="flex items-center justify-center py-2">
        <div
          className={`relative bg-slate-950 rounded-[2.25rem] p-2.5 border border-slate-800 shadow-sm transition-all duration-200 ${
            isLandscape ? 'w-full max-w-[460px] aspect-[16/9]' : 'w-[288px] h-[560px]'
          }`}
        >
          <div className="w-full h-full rounded-[1.7rem] overflow-hidden bg-white flex flex-col relative">
            {!config.fullscreenImmersive && (
              <div
                className="px-4 py-1.5 flex items-center justify-between text-[11px] font-medium shrink-0 tabular-nums"
                style={{
                  backgroundColor: config.statusBarColor,
                  color: '#FFFFFF',
                }}
              >
                <span>9:41</span>
                <div className="w-12 h-3 rounded-full bg-black/35" aria-hidden="true" />
                <div className="flex items-center gap-1.5">
                  <Wifi className="w-3 h-3" />
                  <span>100%</span>
                </div>
              </div>
            )}

            {screen === 'launcher' && (
              <div className="flex-1 bg-slate-100 p-6 flex flex-col justify-between">
                <div className="grid grid-cols-4 gap-4 pt-4">
                  {[
                    { name: 'Clock', bg: 'bg-slate-800' },
                    { name: 'Files', bg: 'bg-slate-600' },
                    { name: 'Notes', bg: 'bg-amber-600' },
                  ].map((item) => (
                    <div key={item.name} className="flex flex-col items-center gap-1.5">
                      <div
                        className={`w-12 h-12 ${SHAPE_CLASSES[config.adaptiveShape]} ${item.bg} opacity-45`}
                      />
                      <span className="text-[10px] text-slate-500 truncate w-full text-center">
                        {item.name}
                      </span>
                    </div>
                  ))}

                  <div className="flex flex-col items-center gap-1.5">
                    {iconUrl ? (
                      <img
                        src={iconUrl}
                        alt={`${config.appName} launcher icon`}
                        className={`w-12 h-12 object-cover shadow-xs ${SHAPE_CLASSES[config.adaptiveShape]}`}
                      />
                    ) : (
                      <div
                        className={`w-12 h-12 ${SHAPE_CLASSES[config.adaptiveShape]}`}
                        style={{ backgroundColor: config.iconBackgroundColor }}
                      />
                    )}
                    <span className="text-[10px] font-medium text-slate-900 truncate w-full text-center">
                      {config.appName || 'App'}
                    </span>
                  </div>
                </div>

                <div className="bg-white/90 border border-slate-200 rounded-2xl px-4 py-2.5 flex items-center justify-between text-[11px] text-slate-500">
                  <span>Android Launcher</span>
                  <span className="capitalize">{config.adaptiveShape}</span>
                </div>
              </div>
            )}

            {screen === 'splash' && (
              <div
                className="flex-1 flex flex-col items-center justify-center gap-4 p-6"
                style={{ backgroundColor: config.splashBackgroundColor }}
              >
                {iconUrl ? (
                  <img
                    src={iconUrl}
                    alt={`${config.appName} splash icon`}
                    className={`w-20 h-20 object-cover ${SHAPE_CLASSES[config.adaptiveShape]}`}
                  />
                ) : (
                  <div
                    className={`w-20 h-20 ${SHAPE_CLASSES[config.adaptiveShape]}`}
                    style={{ backgroundColor: config.iconBackgroundColor }}
                  />
                )}
                <p className="text-sm font-medium text-white/90 tracking-tight">
                  {config.appName}
                </p>
              </div>
            )}

            {screen === 'app' && (
              <div className="flex-1 flex flex-col bg-slate-50 overflow-hidden">
                {config.sourceMode === 'html' ? (
                  <iframe
                    title="Bundled HTML Preview"
                    srcDoc={config.htmlContent}
                    sandbox="allow-scripts"
                    className="w-full h-full border-0 bg-white"
                  />
                ) : (
                  <div className="flex-1 flex flex-col justify-between p-5 bg-white">
                    <div className="space-y-4">
                      <div className="flex items-center gap-3 pb-3 border-b border-slate-100">
                        {iconUrl && (
                          <img
                            src={iconUrl}
                            alt=""
                            className={`w-9 h-9 object-cover ${SHAPE_CLASSES[config.adaptiveShape]}`}
                          />
                        )}
                        <div className="min-w-0">
                          <div className="text-sm font-semibold text-slate-900 truncate">
                            {config.appName}
                          </div>
                          <div className="text-[11px] font-mono text-slate-500 truncate">
                            {config.packageId}
                          </div>
                        </div>
                      </div>

                      <div className="border border-slate-200 rounded-lg p-3.5 bg-slate-50 space-y-2">
                        <div className="flex items-center gap-2 text-xs font-medium text-slate-700">
                          <Globe className="w-3.5 h-3.5 text-emerald-700 shrink-0" />
                          <span>Remote Web Entrypoint</span>
                        </div>
                        <p className="text-xs font-mono text-slate-600 break-all">
                          {config.webUrl || 'https://example.com'}
                        </p>
                      </div>

                      <div className="space-y-2 text-xs text-slate-600">
                        <div className="flex items-center justify-between py-1.5 border-b border-slate-100">
                          <span>Container Mode</span>
                          <span className="font-medium text-slate-900 uppercase">
                            {config.wrapperTarget}
                          </span>
                        </div>
                        <div className="flex items-center justify-between py-1.5 border-b border-slate-100">
                          <span>JavaScript Engine</span>
                          <span className="font-medium text-slate-900">
                            {config.enableJavaScript ? 'Enabled' : 'Disabled'}
                          </span>
                        </div>
                        <div className="flex items-center justify-between py-1.5">
                          <span>Pull to Refresh</span>
                          <span className="font-medium text-slate-900">
                            {config.enablePullToRefresh ? 'Enabled' : 'Off'}
                          </span>
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center justify-between pt-3 border-t border-slate-100 text-[11px] text-slate-500">
                      <span className="flex items-center gap-1.5">
                        <Smartphone className="w-3.5 h-3.5" />
                        Standalone Window
                      </span>
                      <span className="flex items-center gap-1 text-emerald-700 font-medium">
                        <Sparkles className="w-3 h-3" />
                        Ready
                      </span>
                    </div>
                  </div>
                )}
              </div>
            )}

            <div className="h-4 bg-white/95 border-t border-slate-100 flex items-center justify-center shrink-0">
              <div className="w-20 h-1 rounded-full bg-slate-300" />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
