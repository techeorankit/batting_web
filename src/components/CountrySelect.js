'use client';

import { useState, useRef, useEffect } from 'react';
import { buildFlagImageUrl } from '@/lib/api';
import { useT } from '@/lib/translate';
export default function CountrySelect({
  value = '',
  onChange,
  options = [],
  className = '',
  theme = 'dark',
  invalid = false,
}) {
  const t = useT();
  const [isOpen, setIsOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const dropdownRef = useRef(null);
  const inputRef = useRef(null);

  const isDark = theme === 'dark';

  const selectedCountry = options.find((c) => c.name === value) || null;

  const filteredOptions = options.filter((country) =>
    country.name.toLowerCase().includes(searchQuery.toLowerCase())
  );

  useEffect(() => {
    const handleClickOutside = (event) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target)) {
        setIsOpen(false);
        setSearchQuery('');
      }
    };

    if (isOpen) {
      document.addEventListener('mousedown', handleClickOutside);
      // Focus search input when dropdown opens
      setTimeout(() => {
        if (inputRef.current) {
          inputRef.current.focus();
        }
      }, 100);
    }

    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, [isOpen]);

  const handleSelect = (country) => {
    onChange({
      target: {
        value: country.name,
      },
    });
    setIsOpen(false);
    setSearchQuery('');
  };

  const baseInputClass = isDark
    ? `w-full px-4 py-2.5 rounded-xl border text-sm text-white placeholder:text-white/35 outline-none cursor-pointer transition-colors ${
        invalid
          ? 'border-red-500/60 bg-white/5 focus:border-red-400 focus:ring-1 focus:ring-red-500/30'
          : 'border-purple-500/30 bg-white/5 focus:border-purple-400 focus:ring-1 focus:ring-purple-500/30'
      }`
    : `w-full px-4 py-2.5 rounded-xl border outline-none cursor-pointer ${
        invalid ? 'border-red-400 focus:border-red-500 focus:ring-2 focus:ring-red-200' : 'border-gray-200 focus:border-[#A78BFA] focus:ring-2 focus:ring-[#A78BFA]/25'
      }`;

  const dropdownClass = isDark
    ? 'absolute z-50 w-full mt-2 bg-[hsl(270_35%_14%)] border border-purple-500/25 rounded-xl shadow-2xl max-h-80 overflow-hidden backdrop-blur-xl'
    : 'absolute z-50 w-full mt-2 bg-white border border-gray-200 rounded-xl shadow-lg max-h-80 overflow-hidden';

  const optionClass = isDark
    ? 'px-4 py-3 flex items-center gap-3 hover:bg-gray-700/50 cursor-pointer transition-colors'
    : 'px-4 py-3 flex items-center gap-3 hover:bg-gray-50 cursor-pointer transition-colors';

  const selectedOptionClass = isDark
    ? 'px-4 py-3 flex items-center gap-3 bg-[#667EEA]/20 hover:bg-[#667EEA]/30 cursor-pointer transition-colors'
    : 'px-4 py-3 flex items-center gap-3 bg-purple-50 hover:bg-purple-100 cursor-pointer transition-colors';

  return (
    <div ref={dropdownRef} className={`relative ${className}`}>
      {/* Selected value display / Trigger */}
      <button
        type="button"
        onClick={() => setIsOpen(!isOpen)}
        className={`${baseInputClass} flex items-center justify-between ${
          isOpen && !invalid ? 'border-purple-400 ring-1 ring-purple-500/30' : ''
        } ${isOpen && invalid ? 'border-red-400 ring-1 ring-red-500/30' : ''}`}
      >
        <div className="flex items-center gap-3 flex-1 min-w-0">
          {selectedCountry ? (
            <>
              <img
                src={buildFlagImageUrl(selectedCountry.emoji)}
                alt={selectedCountry.name}
                className="w-6 h-4 shrink-0 object-cover rounded-sm border border-gray-600"
                onError={(e) => {
                  // Fallback to emoji if image fails to load
                  e.target.style.display = 'none';
                  const emojiSpan = e.target.nextElementSibling;
                  if (!emojiSpan || emojiSpan.textContent !== selectedCountry.emoji) {
                    const fallbackSpan = document.createElement('span');
                    fallbackSpan.className = 'text-xl shrink-0';
                    fallbackSpan.textContent = selectedCountry.emoji;
                    e.target.parentNode.insertBefore(fallbackSpan, e.target.nextSibling);
                  }
                }}
              />
              <span className="text-sm truncate">{selectedCountry.name}</span>
            </>
          ) : (
            <span className="text-sm text-gray-500">{t('select_your_country')}</span>
          )}
        </div>
        <svg
          className={`w-5 h-5 shrink-0 transition-transform ${isOpen ? 'rotate-180' : ''}`}
          fill="none"
          stroke="currentColor"
          viewBox="0 0 24 24"
        >
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
        </svg>
      </button>

      {/* Dropdown */}
      {isOpen && (
        <div className={dropdownClass}>
          {/* Search input */}
          <div className="p-2 border-b border-purple-500/20 sticky top-0 bg-[hsl(270_35%_12%)]">
            <input
              ref={inputRef}
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={t('search_countries')}
              className="w-full px-3 py-2 rounded-lg border border-purple-500/30 bg-white/5 text-white placeholder:text-white/35 focus:border-purple-400 focus:ring-1 focus:ring-purple-500/30 outline-none text-sm"
            />
          </div>

          {/* Options list */}
          <div className="overflow-y-auto max-h-64">
            {filteredOptions.length === 0 ? (
              <div className={`px-4 py-3 text-sm ${isDark ? 'text-gray-400' : 'text-gray-500'}`}>
                {t('no_countries_found')}
              </div>
            ) : (
              filteredOptions.map((country) => {
                const isSelected = country.name === value;
                return (
                  <div
                    key={country.name}
                    onClick={() => handleSelect(country)}
                    className={isSelected ? selectedOptionClass : optionClass}
                  >
                    <img
                      src={buildFlagImageUrl(country.emoji)}
                      alt={country.name}
                      className="w-6 h-4 shrink-0 object-cover rounded-sm border border-gray-600"
                      onError={(e) => {
                        // Fallback to emoji if image fails to load
                        e.target.style.display = 'none';
                        const emojiSpan = e.target.nextElementSibling;
                        if (!emojiSpan || emojiSpan.textContent !== country.emoji) {
                          const fallbackSpan = document.createElement('span');
                          fallbackSpan.className = 'text-xl shrink-0';
                          fallbackSpan.textContent = country.emoji;
                          e.target.parentNode.insertBefore(fallbackSpan, e.target.nextSibling);
                        }
                      }}
                    />
                    <span className={`text-sm flex-1 ${isDark ? 'text-white' : 'text-gray-900'}`}>
                      {country.name}
                    </span>
                    {isSelected && (
                      <svg
                        className="w-5 h-5 shrink-0 text-[#667EEA]"
                        fill="none"
                        stroke="currentColor"
                        viewBox="0 0 24 24"
                      >
                        <path
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          strokeWidth={2}
                          d="M5 13l4 4L19 7"
                        />
                      </svg>
                    )}
                  </div>
                );
              })
            )}
          </div>
        </div>
      )}
    </div>
  );
}
