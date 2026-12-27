import { useEffect, useRef, useState } from "react";
import { ChevronDown, Check, Plus } from "lucide-react";

export default function SearchableCombobox({
  id,
  label,
  value,
  options = [],
  placeholder = "Type or select",
  required = false,
  onChange,
}) {
  const [open, setOpen] = useState(false);
  const boxRef = useRef(null);

  useEffect(() => {
    const onOutside = (e) => {
      if (boxRef.current && !boxRef.current.contains(e.target)) {
        setOpen(false);
      }
    };
    document.addEventListener("mousedown", onOutside);
    return () => document.removeEventListener("mousedown", onOutside);
  }, []);

  const query = String(value || "").trim().toLowerCase();
  const filtered = query
    ? options.filter((opt) => opt.toLowerCase().includes(query))
    : options;
  const exactMatch = options.some((opt) => opt.toLowerCase() === query);

  return (
    <div ref={boxRef} className="relative">
      <label htmlFor={id} className="block text-xs font-medium text-[#1D1D1F] mb-1">
        {label}
        {required && <span className="text-[#D70015] ml-0.5" aria-hidden="true">*</span>}
      </label>

      <div className="relative">
        <input
          id={id}
          required={required}
          autoComplete="off"
          value={value}
          onFocus={() => setOpen(true)}
          onChange={(e) => {
            onChange(e.target.value);
            setOpen(true);
          }}
          placeholder={placeholder}
          className="w-full px-3.5 py-2.5 pr-9 rounded-[12px] border border-black/15 text-sm bg-white focus:outline-none focus:border-[#0071E3]"
        />
        <button
          type="button"
          aria-label={`Toggle ${label} options`}
          onClick={() => setOpen((v) => !v)}
          className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-[#6E6E73] hover:text-[#1D1D1F] cursor-pointer"
        >
          <ChevronDown className={`h-4 w-4 transition-transform duration-200 ${open ? "rotate-180" : ""}`} />
        </button>
      </div>

      {open && (
        <div className="absolute left-0 right-0 mt-1.5 max-h-60 overflow-y-auto rounded-[14px] border border-black/10 bg-white shadow-xl py-1.5 z-40">
          {String(value || "").trim() && !exactMatch && (
            <button
              type="button"
              onClick={() => {
                onChange(String(value).trim());
                setOpen(false);
              }}
              className="w-full px-3.5 py-2 text-left text-sm font-medium text-[#0071E3] hover:bg-[#F5F5F7] flex items-center gap-2 cursor-pointer"
            >
              <Plus className="h-3.5 w-3.5" />
              Use &ldquo;{String(value).trim()}&rdquo;
            </button>
          )}

          {filtered.length === 0 && !String(value || "").trim() ? (
            <p className="px-3.5 py-2 text-xs text-[#6E6E73]">
              No preset options — type a custom value.
            </p>
          ) : (
            filtered.map((opt) => {
              const selected = query === opt.toLowerCase();
              return (
                <button
                  key={opt}
                  type="button"
                  onClick={() => {
                    onChange(opt);
                    setOpen(false);
                  }}
                  className={`w-full px-3.5 py-2 text-left text-sm flex items-center justify-between hover:bg-[#F5F5F7] cursor-pointer ${
                    selected ? "font-semibold text-[#0071E3] bg-[#0071E3]/5" : "text-[#1D1D1F]"
                  }`}
                >
                  <span>{opt}</span>
                  {selected && <Check className="h-3.5 w-3.5 text-[#0071E3]" />}
                </button>
              );
            })
          )}
        </div>
      )}
    </div>
  );
}
