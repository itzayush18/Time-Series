"use client";

import { createContext, useContext, useState, type ReactNode } from "react";
import { usePathname } from "next/navigation";

const SearchContext = createContext<{
  query: string;
  setQuery: (query: string) => void;
} | null>(null);

export function SiteSearchProvider({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const [search, setSearch] = useState({ pathname, query: "" });
  return (
    <SearchContext
      value={{
        query: search.pathname === pathname ? search.query : "",
        setQuery: (query) => setSearch({ pathname, query }),
      }}
    >
      {children}
    </SearchContext>
  );
}

export function useSiteSearch() {
  const context = useContext(SearchContext);
  if (!context) throw new Error("Site search requires SiteSearchProvider");
  return context;
}
