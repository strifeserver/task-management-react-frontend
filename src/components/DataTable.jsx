import React from 'react';

// Sliding window page numbers helper
const getVisiblePages = (currentPage, totalPages, maxVisible = 5) => {
  let start = currentPage <= 4 ? 1 : currentPage - 1;
  if (start + maxVisible - 1 > totalPages) start = Math.max(1, totalPages - maxVisible + 1);
  const end = Math.min(totalPages, start + maxVisible - 1);
  const range = [];
  for (let i = start; i <= end; i++) range.push(i);
  return range;
};

// Skeleton rows component
const SkeletonRows = ({ rows = 5, colCount = 5 }) => (
  <>
    {Array.from({ length: rows }).map((_, i) => (
      <tr key={i} className="border-b border-outline-variant/10 bg-white">
        {Array.from({ length: colCount }).map((__, j) => {
          const widths = ['100px', '70%', '80%', '50%', '40%'];
          const w = widths[j % widths.length];
          return (
            <td key={j} className="py-md px-md">
              <div
                className="h-4 bg-slate-200 rounded animate-pulse"
                style={{ width: w, animationDelay: `${i * 60}ms` }}
              />
            </td>
          );
        })}
      </tr>
    ))}
  </>
);

export const DataTable = ({
  columns = [],
  actions = [],
  data = [],
  loading = false,
  totalRecords = 0,
  currentPage = 1,
  perPage = 5,
  onPageChange = () => {},
  onPerPageChange = () => {},
  sortBy = '',
  sortDir = 'asc',
  onSort = () => {},
  filters = {},
  onFilterChange = () => {},
  isServerMode = true,
  onRowClick,
  renderExpandedRow,
  expandedRowId,
  onRefresh,
  selectable = false,
  selectedIds = [],
  onSelectionChange = () => {}
}) => {
  const totalPages = Math.ceil(totalRecords / perPage) || 1;
  const visiblePages = getVisiblePages(currentPage, totalPages);
  
  const startIndex = (currentPage - 1) * perPage;
  const displayEndIndex = Math.min(currentPage * perPage, totalRecords);

  const hasActions = actions && actions.length > 0;
  const totalColumnsCount = columns.length + (hasActions ? 1 : 0) + (selectable ? 1 : 0);

  const handleSelectAll = (e) => {
    if (e.target.checked) {
      const allVisibleIds = data.map(r => r.id).filter(id => id);
      onSelectionChange(allVisibleIds);
    } else {
      onSelectionChange([]);
    }
  };

  const handleSelectRow = (id, checked) => {
    if (checked) {
      onSelectionChange([...selectedIds, id]);
    } else {
      onSelectionChange(selectedIds.filter(selectedId => selectedId !== id));
    }
  };

  return (
    <div className="glass-card p-lg rounded-3xl shadow-sm space-y-md">
      {/* Controls row */}
      <div className="flex justify-between items-center text-body-sm text-on-surface-variant/80">
        <div className="flex items-center gap-2">
          <span>Show</span>
          <select value={perPage} onChange={(e) => onPerPageChange(Number(e.target.value))}
            className="px-sm py-xs border border-outline-variant/60 rounded bg-white focus:outline-none focus:ring-1 focus:ring-primary text-xs">
            <option value={5}>5</option>
            <option value={10}>10</option>
            <option value={25}>25</option>
            <option value={50}>50</option>
            <option value={100}>100</option>
          </select>
          <span>entries</span>
        </div>
        <div className="flex items-center gap-3">
          <span className={`flex items-center gap-1 text-xs px-sm py-xs rounded-full font-medium ${
            isServerMode ? 'bg-violet-50 text-violet-700' : 'bg-emerald-50 text-emerald-700'
          }`}>
            <span className="material-symbols-outlined text-[14px]">{isServerMode ? 'cloud' : 'memory'}</span>
            {isServerMode ? 'Server-side' : 'Client-side'} filtering
          </span>
          <span className="text-xs">Total: <span className="font-bold text-primary">{totalRecords}</span></span>
          {onRefresh && (
            <button onClick={onRefresh} className="p-1 rounded hover:bg-slate-100 transition-colors" title="Refresh">
              <span className="material-symbols-outlined text-[18px]">refresh</span>
            </button>
          )}
        </div>
      </div>

      {/* Table */}
      <div className="border border-outline-variant/30 rounded-2xl overflow-hidden">
        <table className="w-full text-left text-body-sm border-collapse">
          <thead>
            {/* Headers */}
            <tr className="border-b border-outline-variant/30 text-on-surface-variant font-bold bg-white">
              {selectable && (
                <th className="py-sm px-md w-[40px] text-center">
                  <input
                    type="checkbox"
                    onChange={handleSelectAll}
                    checked={data.length > 0 && selectedIds.length === data.length}
                    className="w-4 h-4 text-primary rounded border-outline-variant cursor-pointer"
                  />
                </th>
              )}
              {hasActions && (
                <th className="py-sm px-md w-[100px]">Actions</th>
              )}
              
              {columns.map(col => (
                <th key={col.key}
                  onClick={() => col.sortable !== false ? onSort(col.key) : null}
                  className={`py-sm px-md ${col.widthClass || ''} ${col.sortable !== false ? 'cursor-pointer select-none hover:bg-slate-50 transition-colors' : ''}`}
                >
                  <div className="flex items-center gap-1">
                    <span>{col.label}</span>
                    {col.sortable !== false && (
                      sortBy === col.key ? (
                        <span className="material-symbols-outlined text-[16px] text-primary">{sortDir === 'asc' ? 'arrow_upward' : 'arrow_downward'}</span>
                      ) : (
                        <span className="material-symbols-outlined text-[16px] opacity-20 hover:opacity-50">swap_vert</span>
                      )
                    )}
                  </div>
                </th>
              ))}
            </tr>
            
            {/* Filters Row */}
            <tr className="border-b border-outline-variant/10 bg-slate-50">
              {selectable && <th className="py-xs px-md"></th>}
              {hasActions ? (
                <th className="py-xs px-md text-slate-400 font-normal text-xs">Filters:</th>
              ) : (
                columns.length > 0 && <th className="py-xs px-md text-slate-400 font-normal text-xs">Filters:</th>
              )}
              
              {columns.map((col, index) => (
                <th key={col.key} className="py-xs px-md">
                  {(!hasActions && index === 0) ? null : null /* Wait, if no actions, we need 'Filters:' in the first column */}
                  {col.filterable ? (
                    col.filterType === 'select' ? (
                      <select 
                        value={filters[col.key] || ''} 
                        onChange={(e) => onFilterChange(col.key, e.target.value)}
                        className="w-full px-sm py-xs text-xs rounded border border-outline-variant/60 bg-white focus:outline-none focus:ring-1 focus:ring-primary font-normal"
                      >
                        {col.filterOptions?.map(opt => (
                          <option key={opt.value} value={opt.value}>{opt.label}</option>
                        ))}
                      </select>
                    ) : (
                      <input 
                        type="text"
                        placeholder={col.placeholder || `Filter ${col.label}...`}
                        value={filters[col.key] || ''} 
                        onChange={(e) => onFilterChange(col.key, e.target.value)}
                        className="w-full px-sm py-xs text-xs rounded border border-outline-variant/60 bg-white focus:outline-none focus:ring-1 focus:ring-primary font-normal"
                      />
                    )
                  ) : null}
                </th>
              ))}
            </tr>
          </thead>
        </table>

        {/* Scrollable Body */}
        <div className="overflow-y-auto max-h-[500px] custom-scrollbar">
          <table className="w-full text-left text-body-sm border-collapse">
            <tbody>
              {loading ? (
                <SkeletonRows rows={perPage} colCount={totalColumnsCount} />
              ) : data.length === 0 ? (
                <tr>
                  <td colSpan={totalColumnsCount} className="py-xl text-center text-on-surface-variant/60">
                    <span className="material-symbols-outlined text-[36px] block mb-xs opacity-30">search_off</span>
                    No matching records found.
                  </td>
                </tr>
              ) : (
                data.map((row, rowIndex) => (
                  <React.Fragment key={row.id || rowIndex}>
                    <tr 
                      onClick={() => onRowClick && onRowClick(row)}
                      className={`border-b border-outline-variant/10 transition-colors bg-white ${onRowClick ? 'cursor-pointer hover:bg-slate-50/70' : 'hover:bg-slate-50/70'} ${selectedIds.includes(row.id) ? 'bg-primary-container/10' : ''}`}
                    >
                      {selectable && (
                        <td className="py-md px-md w-[40px] text-center" onClick={(e) => e.stopPropagation()}>
                          <input
                            type="checkbox"
                            checked={selectedIds.includes(row.id)}
                            onChange={(e) => handleSelectRow(row.id, e.target.checked)}
                            className="w-4 h-4 text-primary rounded border-outline-variant cursor-pointer"
                          />
                        </td>
                      )}
                      {hasActions && (
                        <td className="py-md px-md w-[100px]" onClick={(e) => onRowClick && e.stopPropagation()}>
                          <div className="flex gap-2 items-center">
                            {actions.map((act, i) => (
                              <button key={i} onClick={() => act.onClick(row)}
                                className={`p-1 rounded-lg transition-colors ${act.colorClass || 'text-slate-600 hover:bg-slate-100'}`} 
                                title={act.tooltip}>
                                <span className="material-symbols-outlined text-[20px]">{act.icon}</span>
                              </button>
                            ))}
                          </div>
                        </td>
                      )}

                      {columns.map(col => (
                        <td key={col.key} className={`py-md px-md ${col.widthClass || ''} ${col.cellClass || ''}`}>
                          {col.renderCell ? col.renderCell(row) : row[col.key]}
                        </td>
                      ))}
                    </tr>
                    {renderExpandedRow && expandedRowId === row.id && renderExpandedRow(row, totalColumnsCount)}
                  </React.Fragment>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Pagination */}
      {totalPages > 1 && (
        <div className="flex justify-between items-center pt-md border-t border-outline-variant/30 text-body-sm">
          <div className="text-on-surface-variant/80 text-xs">
            Showing <span className="font-bold text-on-surface">{totalRecords > 0 ? startIndex + 1 : 0}</span> to <span className="font-bold text-on-surface">{displayEndIndex}</span> of <span className="font-bold text-on-surface">{totalRecords}</span> entries
          </div>
          <div className="flex items-center gap-xs">
            <button disabled={currentPage === 1}
              onClick={() => onPageChange(Math.max(currentPage - 1, 1))}
              className="px-sm py-xs rounded border border-outline-variant hover:bg-slate-50 disabled:opacity-40 transition-colors flex items-center">
              <span className="material-symbols-outlined text-[16px]">chevron_left</span>
            </button>
            {visiblePages.map((pageNum) => (
              <button key={pageNum} onClick={() => onPageChange(pageNum)}
                className={`w-8 h-8 rounded border font-medium text-xs transition-colors ${
                  currentPage === pageNum
                    ? 'bg-primary border-primary text-on-primary'
                    : 'border-outline-variant hover:bg-slate-50 text-on-surface-variant'
                }`}>{pageNum}</button>
            ))}
            <button disabled={currentPage === totalPages}
              onClick={() => onPageChange(Math.min(currentPage + 1, totalPages))}
              className="px-sm py-xs rounded border border-outline-variant hover:bg-slate-50 disabled:opacity-40 transition-colors flex items-center">
              <span className="material-symbols-outlined text-[16px]">chevron_right</span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
