import React, { useState, useRef } from 'react';

export const DateRangePicker = ({ dateFrom, dateTo, onDateChange }) => {
  const [dateError, setDateError] = useState('');
  const dateErrorTimeoutRef = useRef(null);

  const handleDateChange = (type, value) => {
    let newFrom = dateFrom;
    let newTo = dateTo;
    
    if (type === 'from') {
      newFrom = value;
    } else {
      newTo = value;
    }
    
    if (newFrom && newTo && newFrom > newTo) {
      setDateError('Date invalid');
      if (dateErrorTimeoutRef.current) clearTimeout(dateErrorTimeoutRef.current);
      dateErrorTimeoutRef.current = setTimeout(() => {
        setDateError('');
      }, 3000);
    } else {
      setDateError('');
      if (dateErrorTimeoutRef.current) clearTimeout(dateErrorTimeoutRef.current);
    }

    if (onDateChange) {
      onDateChange(type, value);
    }
  };

  return (
    <div className="flex items-center gap-3 px-md py-2 bg-white border border-outline-variant/60 rounded-xl shadow-sm text-body-sm relative">
      <div className="flex items-center gap-1 text-on-surface-variant">
        <span className="material-symbols-outlined text-[18px]">calendar_month</span>
        <span className="font-bold">Date Range:</span>
      </div>
      <input type="date" value={dateFrom} onChange={(e) => handleDateChange('from', e.target.value)}
        className={`px-sm py-1 rounded border focus:outline-none focus:ring-1 text-xs ${dateError ? 'border-rose-500 focus:ring-rose-500' : 'border-outline-variant/60 focus:ring-primary'}`} title="From Date" />
      <span className="text-on-surface-variant font-medium">to</span>
      <input type="date" value={dateTo} onChange={(e) => handleDateChange('to', e.target.value)}
        className={`px-sm py-1 rounded border focus:outline-none focus:ring-1 text-xs ${dateError ? 'border-rose-500 focus:ring-rose-500' : 'border-outline-variant/60 focus:ring-primary'}`} title="To Date" />
      
      {dateError && (
        <div className="absolute -bottom-5 left-2 text-rose-500 text-[11px] font-bold animate-pulse">
          {dateError}
        </div>
      )}
    </div>
  );
};
