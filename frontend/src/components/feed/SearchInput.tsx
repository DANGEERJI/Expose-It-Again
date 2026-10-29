"use client";

import React, { useState, useEffect, useRef } from "react";
import { Search, X } from "lucide-react";
import { cn } from "@/lib/cn";

export interface SearchInputProps {
  value?: string;
  onChange: (value: string) => void;
  placeholder?: string;
  className?: string;
}

export function SearchInput({
  value: initialValue = "",
  onChange,
  placeholder = "Search issues",
  className,
}: SearchInputProps) {
  const [query, setQuery] = useState(initialValue);
  const [prevInitial, setPrevInitial] = useState(initialValue);
  const debounceTimerRef = useRef<NodeJS.Timeout | null>(null);

  // Sync external value changes during render
  if (prevInitial !== initialValue) {
    setPrevInitial(initialValue);
    setQuery(initialValue);
  }

  // Handle typing with 300ms debounce
  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const val = e.target.value.slice(0, 100);
    setQuery(val);

    if (debounceTimerRef.current) {
      clearTimeout(debounceTimerRef.current);
    }

    debounceTimerRef.current = setTimeout(() => {
      onChange(val.trim());
    }, 300);
  };

  // Immediate submit on Enter
  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Enter") {
      e.preventDefault();
      if (debounceTimerRef.current) {
        clearTimeout(debounceTimerRef.current);
      }
      onChange(query.trim());
    }
  };

  // Immediate clear on Clear button click
  const handleClear = () => {
    setQuery("");
    if (debounceTimerRef.current) {
      clearTimeout(debounceTimerRef.current);
    }
    onChange("");
  };

  useEffect(() => {
    return () => {
      if (debounceTimerRef.current) {
        clearTimeout(debounceTimerRef.current);
      }
    };
  }, []);

  return (
    <div
      role="search"
      className={cn("relative w-full flex items-center", className)}
    >
      <label htmlFor="search-issues-input" className="sr-only">
        {placeholder}
      </label>

      <div className="absolute left-3.5 flex items-center pointer-events-none text-fg-muted">
        <Search className="w-4 h-4" />
      </div>

      <input
        id="search-issues-input"
        type="search"
        value={query}
        onChange={handleInputChange}
        onKeyDown={handleKeyDown}
        maxLength={100}
        placeholder={placeholder}
        aria-label={placeholder}
        className={cn(
          "w-full h-11 pl-10 pr-10 text-sm rounded-[--radius-control] border border-line",
          "bg-surface-2 text-fg placeholder:text-fg-subtle transition-colors duration-150",
          "hover:border-line-strong focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-accent",
          "[&::-webkit-search-cancel-button]:hidden"
        )}
      />

      {query.length > 0 && (
        <button
          type="button"
          onClick={handleClear}
          aria-label="Clear search"
          className="absolute right-3 p-1 rounded-full text-fg-muted hover:text-fg hover:bg-surface-3 transition-colors"
        >
          <X className="w-4 h-4" />
        </button>
      )}
    </div>
  );
}
