import React, { useState, useRef, useEffect } from 'react';

export const PageHeader = ({
  title,
  description,
  createLabel = 'Create',
  onCreate,
  showActions = false,
  showTemplate = true,
  showImport = true,
  showExport = true,
  showCreate = true,
  onDownloadTemplate,
  onExport,
  onImportFile,
  isImporting = false,
  children
}) => {
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const dropdownRef = useRef(null);
  const fileInputRef = useRef(null);

  // Close dropdown on click outside
  useEffect(() => {
    const handleClickOutside = (event) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target)) {
        setDropdownOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const handleImportClick = () => {
    setDropdownOpen(false);
    fileInputRef.current?.click();
  };

  return (
    <div className="flex flex-col gap-4">
      <div className="flex justify-between items-start">
        <div>
          <h2 className="text-headline-lg font-bold text-on-surface">{title}</h2>
          <p className="text-body-md text-on-surface-variant">{description}</p>
        </div>
        
        <div className="flex gap-2 relative" ref={dropdownRef}>
          {showActions && (
            <>
              <input 
                type="file" 
                ref={fileInputRef} 
                onChange={onImportFile} 
                className="hidden" 
                accept=".csv, application/vnd.openxmlformats-officedocument.spreadsheetml.sheet, application/vnd.ms-excel" 
              />
              
              <button 
                onClick={() => setDropdownOpen(!dropdownOpen)}
                className="bg-white border border-outline-variant text-on-surface-variant px-md py-sm rounded-xl font-bold hover:bg-slate-50 transition-all flex items-center gap-2"
              >
                <span className="material-symbols-outlined text-[18px]">settings</span>
                Actions
                <span className={`material-symbols-outlined text-[18px] transition-transform ${dropdownOpen ? 'rotate-180' : ''}`}>expand_more</span>
              </button>

              {dropdownOpen && (
                <div className="absolute top-full right-[120px] mt-2 w-48 bg-white border border-outline-variant rounded-xl shadow-lg z-50 overflow-hidden flex flex-col">
                  {showTemplate && onDownloadTemplate && (
                    <button onClick={() => { setDropdownOpen(false); onDownloadTemplate(); }} className="flex items-center gap-3 px-md py-sm text-left text-body-sm text-on-surface-variant hover:bg-slate-50 hover:text-primary transition-colors">
                      <span className="material-symbols-outlined text-[18px]">download</span>
                      Template
                    </button>
                  )}
                  {showImport && onImportFile && (
                    <button onClick={handleImportClick} disabled={isImporting} className="flex items-center gap-3 px-md py-sm text-left text-body-sm text-on-surface-variant hover:bg-slate-50 hover:text-primary transition-colors disabled:opacity-50 border-t border-outline-variant/30">
                      <span className="material-symbols-outlined text-[18px]">upload</span>
                      {isImporting ? 'Importing...' : 'Import'}
                    </button>
                  )}
                  {showExport && onExport && (
                    <button onClick={() => { setDropdownOpen(false); onExport(); }} className="flex items-center gap-3 px-md py-sm text-left text-body-sm text-on-surface-variant hover:bg-slate-50 hover:text-primary transition-colors border-t border-outline-variant/30">
                      <span className="material-symbols-outlined text-[18px]">sim_card_download</span>
                      Export
                    </button>
                  )}
                </div>
              )}
            </>
          )}

          {showCreate && onCreate && (
            <button onClick={onCreate}
              className="bg-primary text-on-primary px-lg py-sm rounded-xl font-bold hover:brightness-110 active:scale-95 transition-all flex items-center gap-2">
              <span className="material-symbols-outlined text-[18px]">add</span>
              {createLabel}
            </button>
          )}
        </div>
      </div>

      {children && (
        <div className="flex justify-start">
          {children}
        </div>
      )}
    </div>
  );
};
