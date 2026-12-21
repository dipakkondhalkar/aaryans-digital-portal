import { useEffect, useMemo, useRef, useState } from "react";
import { Search, ChevronDown, X } from "lucide-react";

export default function SearchableSelectWithButton({
  id,
  name,
  value = "",
  onChange,
  options = [],
  placeholder = "Type or select...",
  emptyText = "No matching option found",
  required = false,
  disabled = false,
  inputClassName = "",
}) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState(value || "");
  const containerRef = useRef(null);

  const normalizedOptions = useMemo(() => {
    return (Array.isArray(options) ? options : [])
      .map((item, index) => {
        if (typeof item === "string") {
          return { key: `${item}-${index}`, label: item, value: item };
        }
        const label = String(
          item?.name ?? item?.label ?? item?.title ?? "",
        ).trim();
        return {
          key: item?.id ?? `${label}-${index}`,
          label,
          value: label,
        };
      })
      .filter((opt) => opt.label.length > 0);
  }, [options]);

  useEffect(() => {
    setQuery(value || "");
  }, [value]);

  useEffect(() => {
    const handleOutsideClick = (event) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(event.target)
      ) {
        setOpen(false);
      }
    };
    document.addEventListener("mousedown", handleOutsideClick);
    return () => document.removeEventListener("mousedown", handleOutsideClick);
  }, []);

  const filteredOptions = useMemo(() => {
    const q = String(query || "")
      .trim()
      .toLowerCase();
    if (!q) return normalizedOptions;
    return normalizedOptions.filter((opt) =>
      opt.label.toLowerCase().includes(q),
    );
  }, [normalizedOptions, query]);

  const handleSelect = (optionValue) => {
    setQuery(optionValue);
    onChange?.(optionValue);
    setOpen(false);
  };

  const handleClear = () => {
    setQuery("");
    onChange?.("");
    setOpen(true);
  };

  return (
    <div ref={containerRef} className="relative w-full">
      <div className="flex items-stretch overflow-hidden rounded-xl border border-slate-300 bg-white shadow-2xs transition duration-150 focus-within:border-[#5B1B20] focus-within:ring-3 focus-within:ring-[#5B1B20]/15">
        <span className="flex items-center pl-3 text-[#5B1B20]/75">
          <Search className="h-3.5 w-3.5" />
        </span>

        <input
          id={id}
          name={name}
          type="text"
          value={query}
          disabled={disabled}
          required={required && !value}
          autoComplete="off"
          placeholder={placeholder}
          onFocus={() => setOpen(true)}
          onChange={(e) => {
            const nextText = e.target.value;
            setQuery(nextText);
            onChange?.(nextText);
            setOpen(true);
          }}
          className={
            inputClassName ||
            "w-full bg-transparent px-2.5 py-2.5 text-sm font-medium text-slate-900 placeholder:text-slate-400 focus:outline-none"
          }
        />

        {query && !disabled && (
          <button
            type="button"
            onClick={handleClear}
            aria-label="Clear selection"
            className="flex items-center justify-center px-2 text-slate-400 transition hover:text-slate-700"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        )}

        <button
          type="button"
          disabled={disabled}
          onClick={() => setOpen((prev) => !prev)}
          aria-label={`Toggle ${name || "options"}`}
          className="flex shrink-0 items-center justify-center border-l border-slate-200 bg-slate-50 px-2.5 py-2 text-[#5B1B20] transition hover:bg-slate-100 disabled:opacity-50"
        >
          <ChevronDown
            className={`h-3.5 w-3.5 transition-transform duration-150 ${
              open ? "rotate-180" : ""
            }`}
          />
        </button>
      </div>

      {open && !disabled && (
        <div className="absolute left-0 right-0 z-40 mt-1.5 max-h-52 overflow-y-auto rounded-xl border border-slate-200 bg-white py-1 shadow-lg">
          {filteredOptions.length > 0 ? (
            filteredOptions.map((opt) => {
              const isSelected =
                String(value || "").toLowerCase() === opt.label.toLowerCase();
              return (
                <button
                  key={opt.key}
                  type="button"
                  onClick={() => handleSelect(opt.value)}
                  className={`flex w-full items-center justify-between px-3.5 py-2 text-left text-sm transition ${
                    isSelected
                      ? "bg-[#5B1B20]/10 font-semibold text-[#5B1B20]"
                      : "text-slate-700 hover:bg-slate-100"
                  }`}
                >
                  <span>{opt.label}</span>
                  {isSelected && (
                    <span className="text-[11px] font-bold text-[#5B1B20]">
                      Selected
                    </span>
                  )}
                </button>
              );
            })
          ) : (
            <div className="px-3.5 py-2.5 text-xs text-slate-500">
              {emptyText}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
