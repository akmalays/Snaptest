import React from 'react';
import { Card } from '../index';
import { FileText, Move, ChevronRight, Share2, Trash2 } from 'lucide-react';

interface FileItemProps {
  file: {
    id: string;
    name: string;
    size: string;
    status: string;
  };
  isActive: boolean;
  onSelect: (fileName: string) => void;
  onMove: (file: any) => void;
  onShare?: (file: any) => void;
  onGenerate?: (fileName: string) => void;
  onDelete?: (file: any) => void;
}

export const FileItem: React.FC<FileItemProps> = ({ file, isActive, onSelect, onMove, onShare, onGenerate, onDelete }) => {
  return (
    <Card 
      className={`p-4 border-white/5 hover:border-[var(--color-accent-blue)]/30 transition-all cursor-pointer group ${isActive ? 'ring-1 ring-[var(--color-accent-blue)] bg-[var(--color-accent-blue)]/5' : ''}`}
    >
      <div className="flex items-center gap-4">
        <div className="flex-1 min-w-0 flex items-center gap-4" onClick={() => onSelect(file.name)}>
          <div className="w-10 h-10 rounded-lg bg-white/5 flex items-center justify-center flex-shrink-0 group-hover:bg-[var(--color-accent-blue)]/10 transition-colors">
            <FileText className="w-5 h-5 text-[var(--color-text-dim)] group-hover:text-[var(--color-accent-blue)]" />
          </div>
          <div className="flex-1 min-w-0 overflow-hidden">
            <p className="text-sm font-bold text-white truncate block w-full">{file.name}</p>
            <p className="text-[10px] text-[var(--color-text-dim)] uppercase tracking-wider mt-1">{file.size} // {file.status}</p>
          </div>
        </div>
        <div className="flex-shrink-0 opacity-0 group-hover:opacity-100 transition-opacity flex items-center gap-1">
          {onShare && (
            <div className="relative group/tooltip">
              <button 
                onClick={(e) => { e.stopPropagation(); onShare(file); }}
                className="p-1.5 text-[var(--color-text-dim)] hover:text-emerald-400 hover:bg-emerald-400/5 rounded-md"
              >
                <Share2 className="w-3 h-3" />
              </button>
              <div className="absolute bottom-full left-1/2 -translate-x-1/2 mb-2 px-2 py-1 bg-slate-800 text-[10px] text-white rounded opacity-0 group-hover/tooltip:opacity-100 pointer-events-none transition-opacity whitespace-nowrap border border-white/10 shadow-xl z-50">
                Share as Module
              </div>
            </div>
          )}
          <div className="relative group/tooltip">
            <button 
              onClick={(e) => { e.stopPropagation(); onMove(file); }}
              className="p-1.5 text-[var(--color-text-dim)] hover:text-[var(--color-accent-blue)] hover:bg-white/5 rounded-md"
            >
              <Move className="w-3 h-3" />
            </button>
            <div className="absolute bottom-full left-1/2 -translate-x-1/2 mb-2 px-2 py-1 bg-slate-800 text-[10px] text-white rounded opacity-0 group-hover/tooltip:opacity-100 pointer-events-none transition-opacity whitespace-nowrap border border-white/10 shadow-xl z-50">
              Move to Folder
            </div>
          </div>
          {onGenerate && (
            <div className="relative group/tooltip">
              <button 
                onClick={(e) => { e.stopPropagation(); onGenerate(file.name); }}
                className="p-1.5 text-[var(--color-accent-blue)] hover:bg-[var(--color-accent-blue)]/10 rounded-md"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
              <div className="absolute bottom-full left-1/2 -translate-x-1/2 mb-2 px-2 py-1 bg-slate-800 text-[10px] text-white rounded opacity-0 group-hover/tooltip:opacity-100 pointer-events-none transition-opacity whitespace-nowrap border border-white/10 shadow-xl z-50">
            Create Questions
              </div>
            </div>
          )}
          {onDelete && (
            <div className="relative group/tooltip">
              <button 
                onClick={(e) => { e.stopPropagation(); onDelete(file); }}
                className="p-1.5 text-[var(--color-text-dim)] hover:text-red-400 hover:bg-red-400/5 rounded-md"
              >
                <Trash2 className="w-3 h-3" />
              </button>
              <div className="absolute bottom-full left-1/2 -translate-x-1/2 mb-2 px-2 py-1 bg-slate-800 text-[10px] text-white rounded opacity-0 group-hover/tooltip:opacity-100 pointer-events-none transition-opacity whitespace-nowrap border border-white/10 shadow-xl z-50">
                Delete File
              </div>
            </div>
          )}
        </div>
      </div>
    </Card>
  );
}
