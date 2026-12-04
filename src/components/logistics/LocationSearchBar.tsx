'use client';

import React, { useState, useRef, useEffect, useCallback } from 'react';
import {
  MapPin,
  Building2,
  Hotel,
  Hospital,
  GraduationCap,
  Utensils,
  Train,
  ShoppingBag,
  Compass,
  Loader2,
  X,
  Search,
  Navigation,
} from 'lucide-react';

export interface LocationItem {
  id?: string;
  placeId?: string;
  name: string;
  displayName?: string;
  address?: string;
  formattedAddress?: string;
  lat: number;
  lng: number;
  category?: string;
  categoryLabel?: string;
  source?: string;
}

export interface LocationSearchBarProps {
  label?: string;
  placeholder?: string;
  value?: LocationItem | null;
  onSelect: (item: LocationItem | null) => void;
  disabled?: boolean;
  biasCoords?: { lat: number; lng: number } | null;
  onLocateMe?: () => void;
  isLocating?: boolean;
  leadingIcon?: React.ReactNode;
}

function getCategoryIconAndStyle(category?: string) {
  switch (category) {
    case 'hospital':
      return {
        icon: Hospital,
        badgeClass: 'bg-rose-50 text-rose-700 border-rose-200',
        iconClass: 'text-rose-600',
      };
    case 'hotel':
      return {
        icon: Hotel,
        badgeClass: 'bg-amber-50 text-amber-700 border-amber-200',
        iconClass: 'text-amber-600',
      };
    case 'residential':
      return {
        icon: Building2,
        badgeClass: 'bg-blue-50 text-blue-700 border-blue-200',
        iconClass: 'text-blue-600',
      };
    case 'education':
      return {
        icon: GraduationCap,
        badgeClass: 'bg-purple-50 text-purple-700 border-purple-200',
        iconClass: 'text-purple-600',
      };
    case 'food':
      return {
        icon: Utensils,
        badgeClass: 'bg-orange-50 text-orange-700 border-orange-200',
        iconClass: 'text-orange-600',
      };
    case 'transit':
      return {
        icon: Train,
        badgeClass: 'bg-cyan-50 text-cyan-700 border-cyan-200',
        iconClass: 'text-cyan-600',
      };
    case 'commercial':
      return {
        icon: ShoppingBag,
        badgeClass: 'bg-emerald-50 text-emerald-700 border-emerald-200',
        iconClass: 'text-emerald-600',
      };
    case 'landmark':
      return {
        icon: Compass,
        badgeClass: 'bg-yellow-50 text-yellow-800 border-yellow-200',
        iconClass: 'text-yellow-600',
      };
    default:
      return {
        icon: MapPin,
        badgeClass: 'bg-slate-100 text-slate-700 border-slate-200',
        iconClass: 'text-slate-500',
      };
  }
}

export const LocationSearchBar: React.FC<LocationSearchBarProps> = ({
  label,
  placeholder = 'Search official building name, landmark, or address...',
  value,
  onSelect,
  disabled = false,
  biasCoords = null,
  onLocateMe = null,
  isLocating = false,
  leadingIcon = null,
}) => {
  const [query, setQuery] = useState(
    value?.formattedAddress || value?.address || value?.displayName || value?.name || ''
  );
  const [results, setResults] = useState<LocationItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [showDropdown, setShowDropdown] = useState(false);
  const [highlightedIndex, setHighlightedIndex] = useState(-1);

  const containerRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const debounceRef = useRef<any>(null);
  const abortControllerRef = useRef<AbortController | null>(null);

  // Sync external value changes into local input query
  useEffect(() => {
    const formatted =
      value?.formattedAddress || value?.address || value?.displayName || value?.name || '';
    if (formatted !== query) {
      setQuery(formatted);
    }
    if (!value) {
      setQuery('');
    }
  }, [value]);

  // Click outside listener to dismiss suggestions dropdown cleanly
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setShowDropdown(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  // Search Places API (New) via backend proxy
  const searchPlaces = useCallback(
    async (searchQuery: string) => {
      if (!searchQuery || searchQuery.trim().length < 2) {
        setResults([]);
        setShowDropdown(false);
        return;
      }

      if (abortControllerRef.current) {
        abortControllerRef.current.abort();
      }
      const controller = new AbortController();
      abortControllerRef.current = controller;

      setLoading(true);
      try {
        const cleanQuery = searchQuery.trim();
        const params = new URLSearchParams({
          q: cleanQuery,
          limit: '10',
        });
        if (biasCoords?.lat != null && biasCoords?.lng != null) {
          params.set('biasLat', String(biasCoords.lat));
          params.set('biasLng', String(biasCoords.lng));
        }

        const res = await fetch(`/api/logistics/places/autocomplete?${params.toString()}`, {
          signal: controller.signal,
        });

        if (res.ok) {
          const json = await res.json();
          if (json.success && Array.isArray(json.data)) {
            const mapped: LocationItem[] = json.data.map((p: any) => ({
              id: p.place_id || p.id || `loc-${Math.random()}`,
              placeId: p.place_id || p.id,
              name: p.name || p.displayName || 'Location',
              displayName: p.displayName || p.name,
              address: p.address || p.displayName || p.name,
              formattedAddress: p.address || p.displayName || p.name,
              lat: p.lat != null ? parseFloat(String(p.lat)) : (null as any),
              lng: p.lng != null ? parseFloat(String(p.lng)) : (null as any),
              category: p.category,
              categoryLabel: p.categoryLabel,
              source: p.source || 'places_api',
            }));

            setResults(mapped);
            setShowDropdown(mapped.length > 0);
            setHighlightedIndex(-1);
          } else {
            setResults([]);
            setShowDropdown(false);
          }
        }
      } catch (err: any) {
        if (err.name !== 'AbortError') {
          setResults([]);
          setShowDropdown(false);
        }
      } finally {
        setLoading(false);
      }
    },
    [biasCoords?.lat, biasCoords?.lng]
  );

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const val = e.target.value;
    setQuery(val);

    // Typing invalidates current selection until a pinpoint place is selected
    if (value && val !== (value.formattedAddress || value.address || value.name)) {
      onSelect(null);
    }

    if (debounceRef.current) clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(() => {
      searchPlaces(val);
    }, 250);
  };

  // Place selection: resolve rooftop coordinates if missing
  const handleSelect = async (item: LocationItem, e?: React.MouseEvent) => {
    if (e) {
      e.preventDefault();
      e.stopPropagation();
    }

    setLoading(true);
    setShowDropdown(false);

    try {
      let resolvedLat = typeof item.lat === 'number' ? item.lat : parseFloat(String(item.lat));
      let resolvedLng = typeof item.lng === 'number' ? item.lng : parseFloat(String(item.lng));
      let formattedAddress =
        item.formattedAddress || item.address || item.displayName || item.name;

      if (isNaN(resolvedLat) || isNaN(resolvedLng) || resolvedLat === null || resolvedLng === null) {
        const placeId = item.placeId || item.id;
        if (placeId) {
          const detailsRes = await fetch(
            `/api/logistics/places/details?placeId=${encodeURIComponent(placeId)}`
          ).catch(() => null);

          if (detailsRes && detailsRes.ok) {
            const detailsJson = await detailsRes.json();
            if (detailsJson.success && detailsJson.data) {
              resolvedLat = parseFloat(String(detailsJson.data.lat));
              resolvedLng = parseFloat(String(detailsJson.data.lng));
              if (detailsJson.data.formattedAddress) {
                formattedAddress = detailsJson.data.formattedAddress;
              }
            }
          }
        }
      }

      setQuery(formattedAddress);

      onSelect({
        ...item,
        lat: resolvedLat,
        lng: resolvedLng,
        formattedAddress,
        address: formattedAddress,
      });
    } finally {
      setLoading(false);
    }
  };

  const handleClear = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setQuery('');
    setResults([]);
    setShowDropdown(false);
    onSelect(null);
    inputRef.current?.focus();
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (!showDropdown || results.length === 0) {
      if (e.key === 'Enter') {
        e.preventDefault();
        searchPlaces(query);
      }
      return;
    }

    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setHighlightedIndex((prev) => (prev < results.length - 1 ? prev + 1 : 0));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setHighlightedIndex((prev) => (prev > 0 ? prev - 1 : results.length - 1));
    } else if (e.key === 'Enter') {
      e.preventDefault();
      if (highlightedIndex >= 0 && highlightedIndex < results.length) {
        handleSelect(results[highlightedIndex]);
      } else if (results.length > 0) {
        handleSelect(results[0]);
      }
    } else if (e.key === 'Escape') {
      setShowDropdown(false);
    }
  };

  return (
    <div ref={containerRef} className="relative w-full">
      {label && <label className="block text-xs font-bold text-slate-700 mb-1">{label}</label>}

      {/* 1:1 Google Search Style Pill Container */}
      <div className="relative flex items-center bg-white rounded-full border border-slate-200/90 hover:border-slate-300 focus-within:border-blue-500 focus-within:ring-2 focus-within:ring-blue-500/20 shadow-sm hover:shadow transition-all group">
        <div className="absolute left-3.5 top-1/2 -translate-y-1/2 flex items-center pointer-events-none">
          {leadingIcon ? (
            leadingIcon
          ) : (
            <Search className="w-4 h-4 text-slate-400 group-focus-within:text-blue-500 transition-colors" />
          )}
        </div>

        <input
          ref={inputRef}
          type="text"
          value={query}
          onChange={handleInputChange}
          onKeyDown={handleKeyDown}
          onFocus={() => {
            if (results.length > 0) {
              setShowDropdown(true);
            }
          }}
          disabled={disabled}
          placeholder={placeholder}
          className="w-full pl-10 pr-20 py-2.5 rounded-full bg-transparent text-xs sm:text-sm text-slate-800 placeholder:text-slate-400 focus:outline-none transition-all truncate"
        />

        {/* Trailing Control Buttons */}
        <div className="absolute right-3 top-1/2 -translate-y-1/2 flex items-center gap-1.5">
          {loading && <Loader2 className="w-4 h-4 text-blue-600 animate-spin" />}

          {query && !disabled && (
            <button
              type="button"
              onClick={handleClear}
              className="p-1 rounded-full text-slate-400 hover:text-slate-700 hover:bg-slate-100 active:scale-95 transition-all cursor-pointer"
              title="Clear location"
              aria-label="Clear location input"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}

          {onLocateMe && !disabled && (
            <button
              type="button"
              onClick={onLocateMe}
              disabled={isLocating}
              className="p-1.5 rounded-full bg-blue-50 hover:bg-blue-100 text-blue-600 transition-colors active:scale-95 cursor-pointer"
              title="Use current GPS location"
              aria-label="Use current location"
            >
              {isLocating ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Navigation className="w-3.5 h-3.5" />
              )}
            </button>
          )}
        </div>
      </div>

      {/* Google Search Style Dropdown Predictions */}
      {showDropdown && results.length > 0 && (
        <div className="absolute top-full left-0 right-0 mt-1.5 bg-white rounded-3xl border border-slate-200/90 shadow-2xl overflow-hidden py-2 z-50 select-none">
          <div className="px-4 py-1.5 bg-slate-50/80 border-b border-slate-100 flex items-center justify-between text-[11px] font-semibold text-slate-500">
            <span>Suggestions ({results.length})</span>
            <span className="text-[10px] text-blue-600 font-mono">Pinpoint Places</span>
          </div>

          <ul className="max-h-[300px] overflow-y-auto divide-y divide-slate-100">
            {results.map((item, idx) => {
              const { icon: CategoryIcon, badgeClass, iconClass } = getCategoryIconAndStyle(
                item.category
              );
              const isHighlighted = idx === highlightedIndex;

              return (
                <li key={item.id || item.placeId || idx}>
                  <button
                    type="button"
                    onMouseDown={(e) => handleSelect(item, e)}
                    onMouseEnter={() => setHighlightedIndex(idx)}
                    className={`w-full px-4 py-2.5 flex items-start gap-3 text-left transition-colors cursor-pointer ${
                      isHighlighted ? 'bg-blue-50/80' : 'hover:bg-slate-50'
                    }`}
                  >
                    <div className={`mt-0.5 p-2 rounded-xl border flex-shrink-0 shadow-sm ${badgeClass}`}>
                      <CategoryIcon className={`w-4 h-4 ${iconClass}`} />
                    </div>

                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span className="text-xs font-bold text-slate-900 truncate block">
                          {item.name}
                        </span>
                        {item.categoryLabel && (
                          <span
                            className={`text-[9px] font-semibold px-1.5 py-0.2 rounded-full border ${badgeClass}`}
                          >
                            {item.categoryLabel}
                          </span>
                        )}
                      </div>

                      <span className="text-[11px] text-slate-500 block truncate mt-0.5">
                        {item.address}
                      </span>

                      {item.lat != null && item.lng != null && !isNaN(Number(item.lat)) && (
                        <span className="text-[9px] font-mono text-slate-400 block mt-0.5">
                          {Number(item.lat).toFixed(5)}, {Number(item.lng).toFixed(5)}
                        </span>
                      )}
                    </div>
                  </button>
                </li>
              );
            })}
          </ul>
        </div>
      )}
    </div>
  );
};
