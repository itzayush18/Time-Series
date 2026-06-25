'use client';

import React, { useState, useMemo } from 'react';
import {
  ArrowUpDown,
  ArrowUp,
  ArrowDown,
  Download,
  Search,
  ChevronLeft,
  ChevronRight
} from 'lucide-react';

export interface Column<T> {
  key: string;
  label: string;
  sortable?: boolean;
  align?: 'left' | 'center' | 'right';
  render?: (item: T, index: number) => React.ReactNode;
}

interface TableProps<T> {
  columns: Column<T>[];
  data: T[];
  loading?: boolean;
  searchPlaceholder?: string;
  searchKeys?: (keyof T)[];
  exportFileName?: string;
  itemsPerPage?: number;
}

export default function Table<T extends Record<string, any>>({
  columns,
  data,
  loading = false,
  searchPlaceholder = 'Search...',
  searchKeys = [],
  exportFileName = 'table-data',
  itemsPerPage = 10
}: TableProps<T>) {
  const [searchQuery, setSearchQuery] = useState('');
  const [sortConfig, setSortConfig] = useState<{ key: string; direction: 'asc' | 'desc' } | null>(null);
  const [currentPage, setCurrentPage] = useState(1);

  // Handle Sort Toggle
  const handleSort = (key: string, sortable?: boolean) => {
    if (!sortable) return;
    let direction: 'asc' | 'desc' = 'asc';
    if (sortConfig && sortConfig.key === key && sortConfig.direction === 'asc') {
      direction = 'desc';
    }
    setSortConfig({ key, direction });
    setCurrentPage(1);
  };

  // Filter Data based on Search
  const filteredData = useMemo(() => {
    if (!searchQuery || searchKeys.length === 0) return data;
    const lowerQuery = searchQuery.toLowerCase().trim();
    return data.filter((item) =>
      searchKeys.some((key) => {
        const val = item[key];
        if (val === null || val === undefined) return false;
        return String(val).toLowerCase().includes(lowerQuery);
      })
    );
  }, [data, searchQuery, searchKeys]);

  // Sort Filtered Data
  const sortedData = useMemo(() => {
    const sortableItems = [...filteredData];
    if (sortConfig !== null) {
      sortableItems.sort((a, b) => {
        const aVal = a[sortConfig.key];
        const bVal = b[sortConfig.key];

        if (aVal === null || aVal === undefined) return 1;
        if (bVal === null || bVal === undefined) return -1;

        if (aVal === bVal) return 0;

        if (typeof aVal === 'number' && typeof bVal === 'number') {
          return sortConfig.direction === 'asc' ? aVal - bVal : bVal - aVal;
        }

        return sortConfig.direction === 'asc'
          ? String(aVal).localeCompare(String(bVal))
          : String(bVal).localeCompare(String(aVal));
      });
    }
    return sortableItems;
  }, [filteredData, sortConfig]);

  // Paginated Data
  const paginatedData = useMemo(() => {
    const startIndex = (currentPage - 1) * itemsPerPage;
    return sortedData.slice(startIndex, startIndex + itemsPerPage);
  }, [sortedData, currentPage, itemsPerPage]);

  const totalPages = Math.ceil(sortedData.length / itemsPerPage) || 1;

  // Export to CSV
  const handleExportCSV = () => {
    if (data.length === 0) return;
    
    // Header Row
    const headerRow = columns.map(col => `"${col.label.replace(/"/g, '""')}"`).join(',');
    
    // Data Rows
    const dataRows = sortedData.map(item => {
      return columns.map(col => {
        const val = item[col.key];
        const displayVal = val !== null && val !== undefined ? String(val) : '';
        return `"${displayVal.replace(/"/g, '""')}"`;
      }).join(',');
    });

    const csvContent = 'data:text/csv;charset=utf-8,\uFEFF' + [headerRow, ...dataRows].join('\n');
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement('a');
    link.setAttribute('href', encodedUri);
    link.setAttribute('download', `${exportFileName}-${new Date().toISOString().split('T')[0]}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  return (
    <div className="flex flex-col gap-5 bg-card/75 backdrop-blur-md p-6 rounded-2xl border border-border/80 shadow-lg">
      {/* Controls Bar */}
      <div className="flex flex-col sm:flex-row gap-4 items-center justify-between">
        {/* Search Input */}
        {searchKeys.length > 0 && (
          <div className="relative w-full sm:max-w-xs">
            <div className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-3">
              <Search className="h-4 w-4 text-muted-foreground" />
            </div>
            <input
              type="text"
              className="block w-full rounded-xl border border-border/80 bg-muted/50 py-2.5 pl-10 pr-3 text-xs placeholder-muted-foreground focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary transition-all text-foreground shadow-inner"
              placeholder={searchPlaceholder}
              value={searchQuery}
              onChange={(e) => {
                setSearchQuery(e.target.value);
                setCurrentPage(1);
              }}
            />
          </div>
        )}

        {/* CSV Export Button */}
        <button
          onClick={handleExportCSV}
          disabled={loading || sortedData.length === 0}
          className="flex items-center gap-2 rounded-xl border border-border/85 bg-muted/65 hover:bg-secondary hover:text-primary px-4 py-2.5 text-xs font-bold transition-all duration-200 disabled:opacity-50 disabled:pointer-events-none cursor-pointer shadow-sm text-foreground"
        >
          <Download className="h-3.5 w-3.5 text-primary" />
          <span>Export CSV</span>
        </button>
      </div>

      {/* Table Container */}
      <div className="overflow-x-auto border border-border/80 rounded-xl shadow-inner bg-muted/20">
        <table className="w-full text-left border-collapse">
          {/* Sticky Header */}
          <thead>
            <tr className="bg-muted/60 border-b border-border/80">
              {columns.map((col) => (
                <th
                  key={col.key}
                  onClick={() => handleSort(col.key, col.sortable)}
                  className={`px-6 py-4.5 text-xs font-black uppercase tracking-widest text-muted-foreground select-none transition-colors ${
                    col.sortable ? 'cursor-pointer hover:text-foreground' : ''
                  } ${
                    col.align === 'center' ? 'text-center' : col.align === 'right' ? 'text-right' : 'text-left'
                  }`}
                >
                  <div className={`flex items-center gap-1.5 ${
                    col.align === 'center' ? 'justify-center' : col.align === 'right' ? 'justify-end' : 'justify-start'
                  }`}>
                    <span>{col.label}</span>
                    {col.sortable && (
                      sortConfig?.key === col.key ? (
                        sortConfig.direction === 'asc' ? (
                          <ArrowUp className="h-3.5 w-3.5 text-primary" />
                        ) : (
                          <ArrowDown className="h-3.5 w-3.5 text-primary" />
                        )
                      ) : (
                        <ArrowUpDown className="h-3.5 w-3.5 opacity-30 hover:opacity-100 transition-opacity" />
                      )
                    )}
                  </div>
                </th>
              ))}
            </tr>
          </thead>

          {/* Table Body */}
          <tbody className="divide-y divide-border/60 bg-card/40">
            {loading ? (
              // Skeleton Loader Rows
              Array.from({ length: itemsPerPage }).map((_, i) => (
                <tr key={i} className="animate-pulse">
                  {columns.map((col) => (
                    <td key={col.key} className="px-6 py-4.5">
                      <div className="h-4.5 bg-muted/60 rounded-md w-3/4"></div>
                    </td>
                  ))}
                </tr>
              ))
            ) : paginatedData.length === 0 ? (
              // Empty State
              <tr>
                <td colSpan={columns.length} className="px-6 py-16 text-center text-muted-foreground text-sm font-semibold">
                  No model submissions found.
                </td>
              </tr>
            ) : (
              // Render Data Rows
              paginatedData.map((item, index) => (
                <tr
                  key={item.id || item.model_name || index}
                  className="hover:bg-muted/30 transition-colors group"
                >
                  {columns.map((col) => (
                    <td
                      key={col.key}
                      className={`px-6 py-4 text-sm font-semibold text-foreground/95 ${
                        col.align === 'center' ? 'text-center' : col.align === 'right' ? 'text-right' : 'text-left'
                      }`}
                    >
                      {col.render ? col.render(item, (currentPage - 1) * itemsPerPage + index) : item[col.key]}
                    </td>
                  ))}
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {/* Pagination Controls */}
      {!loading && sortedData.length > itemsPerPage && (
        <div className="flex items-center justify-between border-t border-border/50 pt-4.5 text-xs text-muted-foreground mt-1.5">
          <div>
            Showing <span className="font-bold text-foreground">{(currentPage - 1) * itemsPerPage + 1}</span> to{' '}
            <span className="font-bold text-foreground">
              {Math.min(currentPage * itemsPerPage, sortedData.length)}
            </span>{' '}
            of <span className="font-bold text-foreground">{sortedData.length}</span> entries
          </div>

          <div className="flex gap-2">
            <button
              onClick={() => setCurrentPage(prev => Math.max(prev - 1, 1))}
              disabled={currentPage === 1}
              className="flex items-center justify-center h-8.5 w-8.5 rounded-lg border border-border/80 bg-muted/40 hover:bg-secondary disabled:opacity-30 cursor-pointer transition-all"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <span className="flex items-center px-2 font-bold text-foreground text-xs">
              Page {currentPage} of {totalPages}
            </span>
            <button
              onClick={() => setCurrentPage(prev => Math.min(prev + 1, totalPages))}
              disabled={currentPage === totalPages}
              className="flex items-center justify-center h-8.5 w-8.5 rounded-lg border border-border/80 bg-muted/40 hover:bg-secondary disabled:opacity-30 cursor-pointer transition-all"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
