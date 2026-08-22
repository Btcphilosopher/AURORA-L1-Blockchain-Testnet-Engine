import React, { useState, useEffect } from 'react';
import { FileCode, Folder, BookOpen, Check, Copy, Terminal } from 'lucide-react';

export const RustCodeViewer: React.FC = () => {
  const [fileList, setFileList] = useState<string[]>([]);
  const [selectedFile, setSelectedFile] = useState<string>('README.md');
  const [fileContent, setFileContent] = useState<string>('Loading Rust code...');
  const [copied, setCopied] = useState<boolean>(false);

  useEffect(() => {
    fetch('/api/v1/rust-code')
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (data?.files) {
          setFileList(data.files);
        }
      })
      .catch(console.error);
  }, []);

  useEffect(() => {
    if (!selectedFile) return;
    fetch(`/api/v1/rust-code?path=${encodeURIComponent(selectedFile)}`)
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (data) {
          setFileContent(data.content || '// Empty file');
        }
      })
      .catch((err) => {
        setFileContent(`// Error loading file: ${err.message}`);
      });
  }, [selectedFile]);

  const copyCode = () => {
    navigator.clipboard.writeText(fileContent);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  // Group files by top-level section
  const docs = fileList.filter((f) => f.endsWith('.md'));
  const configs = fileList.filter((f) => f.startsWith('configs/'));
  const crateFiles = fileList.filter((f) => f.startsWith('crates/'));
  const nodeFiles = fileList.filter((f) => f.startsWith('node/'));
  const testFiles = fileList.filter((f) => f.startsWith('tests/') || f.startsWith('benches/'));

  return (
    <div className="space-y-6">
      <div className="bg-[#0F1117] border border-[#1F2937] rounded-lg p-5 flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
        <div>
          <h2 className="text-base font-bold text-white flex items-center gap-2">
            <FileCode className="w-5 h-5 text-[#7C3AED]" /> Aurora L1 Rust Monorepo & Protocol Specs
          </h2>
          <p className="text-xs text-[#9CA3AF] mt-1">
            Explore the 19 modular crates implementing the core cryptographic primitives, parallel Rayon execution engine, BFT consensus, and node daemon.
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Sidebar File Tree */}
        <div className="lg:col-span-4 bg-[#0F1117] border border-[#1F2937] rounded-lg p-4 max-h-[600px] overflow-y-auto font-mono text-xs space-y-4">
          {/* Docs */}
          <div>
            <div className="text-[10px] text-[#6B7280] font-bold uppercase tracking-wider mb-1.5 flex items-center gap-1">
              <BookOpen className="w-3 h-3 text-[#7C3AED]" /> Protocol Documentation
            </div>
            <div className="space-y-0.5">
              {docs.map((f) => (
                <button
                  key={f}
                  onClick={() => setSelectedFile(f)}
                  className={`w-full text-left px-2 py-1 rounded truncate block transition ${
                    selectedFile === f
                      ? 'bg-[#7C3AED] text-white font-bold shadow-[0_0_10px_rgba(124,58,237,0.4)]'
                      : 'text-[#9CA3AF] hover:bg-[#111827] hover:text-[#E5E7EB]'
                  }`}
                >
                  📄 {f}
                </button>
              ))}
            </div>
          </div>

          {/* Node Binary */}
          <div>
            <div className="text-[10px] text-[#6B7280] font-bold uppercase tracking-wider mb-1.5 flex items-center gap-1">
              <Terminal className="w-3 h-3 text-[#F59E0B]" /> Node & CLI Binaries
            </div>
            <div className="space-y-0.5">
              {nodeFiles.concat(fileList.filter((f) => f.includes('cli'))).map((f) => (
                <button
                  key={f}
                  onClick={() => setSelectedFile(f)}
                  className={`w-full text-left px-2 py-1 rounded truncate block transition ${
                    selectedFile === f
                      ? 'bg-[#7C3AED] text-white font-bold shadow-[0_0_10px_rgba(124,58,237,0.4)]'
                      : 'text-[#9CA3AF] hover:bg-[#111827] hover:text-[#E5E7EB]'
                  }`}
                >
                  ⚡ {f}
                </button>
              ))}
            </div>
          </div>

          {/* Tests & Benchmarks */}
          <div>
            <div className="text-[10px] text-[#6B7280] font-bold uppercase tracking-wider mb-1.5 flex items-center gap-1">
              <FileCode className="w-3 h-3 text-[#10B981]" /> Tests & Benchmarks
            </div>
            <div className="space-y-0.5">
              {testFiles.map((f) => (
                <button
                  key={f}
                  onClick={() => setSelectedFile(f)}
                  className={`w-full text-left px-2 py-1 rounded truncate block transition ${
                    selectedFile === f
                      ? 'bg-[#7C3AED] text-white font-bold shadow-[0_0_10px_rgba(124,58,237,0.4)]'
                      : 'text-[#9CA3AF] hover:bg-[#111827] hover:text-[#E5E7EB]'
                  }`}
                >
                  🧪 {f}
                </button>
              ))}
            </div>
          </div>

          {/* Core Crates */}
          <div>
            <div className="text-[10px] text-[#6B7280] font-bold uppercase tracking-wider mb-1.5 flex items-center gap-1">
              <Folder className="w-3 h-3 text-[#06B6D4]" /> Rust Crates ({crateFiles.length})
            </div>
            <div className="space-y-0.5">
              {crateFiles.map((f) => (
                <button
                  key={f}
                  onClick={() => setSelectedFile(f)}
                  className={`w-full text-left px-2 py-1 rounded truncate block transition ${
                    selectedFile === f
                      ? 'bg-[#7C3AED] text-white font-bold shadow-[0_0_10px_rgba(124,58,237,0.4)]'
                      : 'text-[#9CA3AF] hover:bg-[#111827] hover:text-[#E5E7EB]'
                  }`}
                >
                  🦀 {f}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Code Content View */}
        <div className="lg:col-span-8 bg-[#0F1117] border border-[#1F2937] rounded-lg p-5 flex flex-col font-mono">
          <div className="flex items-center justify-between pb-3 border-b border-[#1F2937] mb-3">
            <span className="text-xs font-bold text-white flex items-center gap-2">
              <FileCode className="w-4 h-4 text-[#7C3AED]" /> {selectedFile}
            </span>
            <button
              onClick={copyCode}
              className="text-xs bg-[#111827] hover:bg-[#1F2937] text-[#E5E7EB] px-3 py-1.5 rounded-md flex items-center gap-1.5 border border-[#1F2937] transition"
            >
              {copied ? <Check className="w-3.5 h-3.5 text-[#10B981]" /> : <Copy className="w-3.5 h-3.5" />}
              {copied ? 'Copied' : 'Copy File'}
            </button>
          </div>

          <pre className="text-xs text-[#E5E7EB] bg-[#0A0B0E] p-4 rounded-md overflow-x-auto max-h-[520px] overflow-y-auto leading-relaxed border border-[#1F2937]">
            {fileContent}
          </pre>
        </div>
      </div>
    </div>
  );
};
