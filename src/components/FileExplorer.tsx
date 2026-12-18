import React, { useMemo, useState } from 'react';
import { Check, Copy, FileCode2, Search } from 'lucide-react';
import type { GeneratedFile } from '../types/android';

interface FileExplorerProps {
  files: GeneratedFile[];
}

export const FileExplorer: React.FC<FileExplorerProps> = ({ files }) => {
  const [selectedPath, setSelectedPath] = useState<string>(files[0]?.path ?? '');
  const [search, setSearch] = useState('');
  const [copiedPath, setCopiedPath] = useState<string | null>(null);

  const filteredFiles = useMemo(() => {
    const query = search.trim().toLowerCase();
    if (!query) return files;
    return files.filter(
      (file) =>
        file.path.toLowerCase().includes(query) ||
        file.summary.toLowerCase().includes(query)
    );
  }, [files, search]);

  const activeFile = useMemo(() => {
    return (
      files.find((f) => f.path === selectedPath) ??
      filteredFiles[0] ??
      files[0]
    );
  }, [files, filteredFiles, selectedPath]);

  const handleCopy = async () => {
    if (!activeFile) return;
    try {
      await navigator.clipboard.writeText(activeFile.content);
      setCopiedPath(activeFile.path);
      setTimeout(() => setCopiedPath(null), 1800);
    } catch {
      // Clipboard blocked in restricted context; ignore silently
    }
  };

  const lines = activeFile ? activeFile.content.split('\n') : [];

  return (
    <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
      <div className="px-5 py-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-base font-semibold text-slate-900">
            Generated Android Project Files
          </h2>
          <p className="text-xs text-slate-500 mt-0.5 tabular-nums">
            {files.length} source &amp; Gradle build files · 16 PNG mipmaps bundled on export
          </p>
        </div>

        <div className="relative w-full sm:w-64">
          <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Filter project files..."
            aria-label="Filter generated project files"
            className="w-full pl-8 pr-3 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-lg text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-emerald-600"
          />
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 min-h-[420px]">
        <aside className="lg:col-span-4 border-b lg:border-b-0 lg:border-r border-slate-200 bg-slate-50/70 max-h-[480px] overflow-y-auto divide-y divide-slate-100">
          {filteredFiles.length === 0 ? (
            <div className="p-6 text-center text-xs text-slate-500">
              No files match &ldquo;{search}&rdquo;.
            </div>
          ) : (
            filteredFiles.map((file) => {
              const isSelected = activeFile?.path === file.path;
              return (
                <button
                  key={file.path}
                  type="button"
                  onClick={() => setSelectedPath(file.path)}
                  className={`w-full text-left px-4 py-2.5 flex items-start gap-2.5 transition-colors cursor-pointer ${
                    isSelected
                      ? 'bg-white text-slate-900'
                      : 'text-slate-600 hover:bg-slate-100/80 hover:text-slate-900'
                  }`}
                >
                  <FileCode2
                    className={`w-4 h-4 mt-0.5 shrink-0 ${
                      isSelected ? 'text-emerald-700' : 'text-slate-400'
                    }`}
                  />
                  <div className="min-w-0 flex-1">
                    <div className="text-xs font-mono font-medium truncate">
                      {file.path}
                    </div>
                    <div className="text-[11px] text-slate-500 truncate mt-0.5">
                      {file.summary}
                    </div>
                  </div>
                </button>
              );
            })
          )}
        </aside>

        <div className="lg:col-span-8 flex flex-col bg-slate-950 text-slate-100 max-h-[480px]">
          {activeFile && (
            <>
              <div className="px-4 py-2.5 border-b border-slate-800 flex items-center justify-between gap-3 bg-slate-900/70">
                <div className="min-w-0">
                  <div className="text-xs font-mono text-slate-200 truncate">
                    {activeFile.path}
                  </div>
                  <div className="text-[11px] text-slate-400 truncate">
                    {activeFile.summary} · {lines.length} lines
                  </div>
                </div>
                <button
                  type="button"
                  onClick={handleCopy}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md bg-slate-800 text-slate-200 hover:bg-slate-700 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  {copiedPath === activeFile.path ? (
                    <>
                      <Check className="w-3.5 h-3.5 text-emerald-400" />
                      Copied
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5" />
                      Copy File
                    </>
                  )}
                </button>
              </div>

              <div className="flex-1 overflow-auto p-4 text-xs font-mono leading-relaxed">
                <table className="w-full border-collapse">
                  <tbody>
                    {lines.map((line, idx) => (
                      <tr key={idx} className="hover:bg-slate-900/60">
                        <td className="select-none pr-4 text-right text-slate-600 w-10 align-top tabular-nums">
                          {idx + 1}
                        </td>
                        <td className="whitespace-pre text-slate-200">{line || ' '}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
};
