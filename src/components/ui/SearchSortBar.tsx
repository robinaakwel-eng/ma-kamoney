'use client';

import { useState, useEffect } from 'react';
import { X as ClearIcon } from 'lucide-react';

interface SearchSortBarProps {
  searchValue: string;
  onSearchChange: (val: string) => void;
  sortOptions: { label: string; value: string }[];
  currentSort: string;
  onSortChange: (val: string) => void;
  filterOptions?: { label: string; value: string }[];
  currentFilter?: string;
  onFilterChange?: (val: string) => void;
  resultCount: number;
  totalCount: number;
  placeholder?: string;
}

export function SearchSortBar({
  searchValue,
  onSearchChange,
  sortOptions,
  currentSort,
  onSortChange,
  filterOptions,
  currentFilter,
  onFilterChange,
  resultCount,
  totalCount,
  placeholder = 'Search...',
}: SearchSortBarProps) {
  const [localValue, setLocalValue] = useState(searchValue);

  useEffect(() => {
    setLocalValue(searchValue);
  }, [searchValue]);

  useEffect(() => {
    const timer = setTimeout(() => {
      if (localValue !== searchValue) {
        onSearchChange(localValue);
      }
    }, 300);
    return () => clearTimeout(timer);
  }, [localValue, searchValue, onSearchChange]);

  const handleClear = () => {
    setLocalValue('');
    onSearchChange('');
  };

  const showResultCount = resultCount !== totalCount;

  return (
    <div className="flex flex-col sm:flex-row gap-3 items-center mb-6 w-full">
      <div className="relative flex-1 w-full">
        <input
          type="text"
          value={localValue}
          onChange={(e) => setLocalValue(e.target.value)}
          placeholder={placeholder}
          className="w-full bg-slate-900 border border-slate-700 rounded-lg pl-4 pr-10 py-2.5 text-white text-sm focus:ring-2 focus:ring-primary outline-none"
        />
        {localValue && (
          <button
            onClick={handleClear}
            className="absolute inset-y-0 right-0 flex items-center pr-3 text-slate-400 hover:text-white"
            aria-label="Clear search"
          >
            <ClearIcon className="h-5 w-5" />
          </button>
        )}
      </div>

      {filterOptions && onFilterChange && currentFilter && (
        <select
          value={currentFilter}
          onChange={(e) => onFilterChange(e.target.value)}
          className="w-full sm:w-auto max-w-[180px] sm:max-w-none bg-slate-900 border border-slate-700 rounded-lg px-4 py-2.5 text-white text-sm focus:ring-2 focus:ring-primary outline-none"
        >
          {filterOptions.map((opt) => (
            <option key={opt.value} value={opt.value}>
              {opt.label}
            </option>
          ))}
        </select>
      )}

      <select
        value={currentSort}
        onChange={(e) => onSortChange(e.target.value)}
        className="w-full sm:w-auto max-w-[180px] sm:max-w-none bg-slate-900 border border-slate-700 rounded-lg px-4 py-2.5 text-white text-sm focus:ring-2 focus:ring-primary outline-none"
      >
        {sortOptions.map((opt) => (
          <option key={opt.value} value={opt.value}>
            {opt.label}
          </option>
        ))}
      </select>

      {showResultCount && (
        <span className="text-slate-500 text-sm whitespace-nowrap hidden sm:block">
          {resultCount} of {totalCount}
        </span>
      )}
    </div>
  );
}
