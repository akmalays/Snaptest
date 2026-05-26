import React from 'react';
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

export const FileItem: React.FC<FileItemProps> = ({
  file,
  isActive,
  onSelect,
  onMove,
  onShare,
  onGenerate,
  onDelete,
}) => {
  return (
    <div
      className={`group flex items-center gap-3 px-4 py-3 rounded-md border transition-colors cursor-pointer ${
        isActive
          ? 'border-[var(--color-border-strong)] bg-[var(--color-surface-2)]'
          : 'border-[var(--color-border)] bg-[var(--color-surface-1)] hover:bg-[var(--color-surface-2)]'
      }`}
    >
      <div className="flex-1 min-w-0 flex items-center gap-3" onClick={() => onSelect(file.name)}>
        <FileText className="w-4 h-4 text-[var(--color-text-muted)] shrink-0" />
        <div className="flex-1 min-w-0">
          <p className="text-sm font-medium text-[var(--color-text)] truncate">{file.name}</p>
          <p className="text-xs text-[var(--color-text-dim)] mt-0.5">
            {file.size} · {file.status}
          </p>
        </div>
      </div>

      <div className="flex items-center gap-0.5 opacity-0 group-hover:opacity-100 transition-opacity">
        {onShare && (
          <IconButton onClick={() => onShare(file)} title="Share as module">
            <Share2 className="w-3.5 h-3.5" />
          </IconButton>
        )}
        <IconButton onClick={() => onMove(file)} title="Move to folder">
          <Move className="w-3.5 h-3.5" />
        </IconButton>
        {onGenerate && (
          <IconButton onClick={() => onGenerate(file.name)} title="Create questions">
            <ChevronRight className="w-4 h-4" />
          </IconButton>
        )}
        {onDelete && (
          <IconButton onClick={() => onDelete(file)} title="Delete" danger>
            <Trash2 className="w-3.5 h-3.5" />
          </IconButton>
        )}
      </div>
    </div>
  );
};

function IconButton({
  children,
  onClick,
  title,
  danger,
}: {
  children: React.ReactNode;
  onClick: () => void;
  title: string;
  danger?: boolean;
}) {
  return (
    <button
      onClick={(e) => {
        e.stopPropagation();
        onClick();
      }}
      title={title}
      aria-label={title}
      className={`p-1.5 rounded transition-colors ${
        danger
          ? 'text-[var(--color-text-dim)] hover:text-[var(--color-danger)] hover:bg-[var(--color-surface-1)]'
          : 'text-[var(--color-text-dim)] hover:text-[var(--color-text)] hover:bg-[var(--color-surface-1)]'
      }`}
    >
      {children}
    </button>
  );
}
