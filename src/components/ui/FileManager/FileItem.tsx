import React from 'react';
import { Card } from '../index';
import { FileText, Move, ChevronRight } from 'lucide-react';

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
}

export const FileItem: React.FC<FileItemProps> = ({ file, isActive, onSelect, onMove }) => {
  return (
    <Card 
      className={`p-4 border-white/5 hover:border-[var(--color-accent-blue)]/30 transition-all cursor-pointer group ${isActive ? 'ring-1 ring-[var(--color-accent-blue)] bg-[var(--color-accent-blue)]/5' : ''}`}
    >
      <div className="flex items-center gap-4">
        <div className="flex-1 flex items-center gap-4" onClick={() => onSelect(file.name)}>
          <div className="w-10 h-10 rounded-lg bg-white/5 flex items-center justify-center flex-shrink-0 group-hover:bg-[var(--color-accent-blue)]/10 transition-colors">
            <FileText className="w-5 h-5 text-[var(--color-text-dim)] group-hover:text-[var(--color-accent-blue)]" />
          </div>
          <div className="flex-1 min-w-0">
            <p className="text-sm font-bold text-white truncate">{file.name}</p>
            <p className="text-[10px] text-[var(--color-text-dim)] uppercase tracking-wider mt-1">{file.size} // {file.status}</p>
          </div>
        </div>
        <div className="opacity-0 group-hover:opacity-100 transition-opacity flex items-center gap-1">
          <button 
            onClick={(e) => { e.stopPropagation(); onMove(file); }}
            className="p-1.5 text-[var(--color-text-dim)] hover:text-[var(--color-accent-blue)] hover:bg-white/5 rounded-md"
          >
            <Move className="w-3 h-3" />
          </button>
          <ChevronRight className="w-4 h-4 text-[var(--color-text-dim)]" />
        </div>
      </div>
    </Card>
  );
}
