import { useEffect, useId, useRef, useState } from 'react';
import { Check, ChevronDown } from 'lucide-react';

export default function EditorialDropdown({
  value,
  options = [],
  onChange,
  icon: Icon = null,
  ariaLabel,
  align = 'left',
  buttonClassName = '',
  menuMinWidth = 'min-w-[180px]',
}) {
  const [open, setOpen] = useState(false);
  const [highlightedIdx, setHighlightedIdx] = useState(-1);
  const containerRef = useRef(null);
  const buttonRef = useRef(null);
  const listboxId = useId();

  const selectedOption = options.find((opt) => opt.value === value) || options[0];

  useEffect(() => {
    if (!open) return undefined;

    const handleOutside = (event) => {
      if (containerRef.current && !containerRef.current.contains(event.target)) {
        setOpen(false);
      }
    };
    const handleKey = (event) => {
      if (event.key === 'Escape') {
        setOpen(false);
        buttonRef.current?.focus();
      }
    };

    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('keydown', handleKey);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('keydown', handleKey);
    };
  }, [open]);

  const toggleOpen = () => {
    setOpen((prev) => {
      const next = !prev;
      if (next) {
        const idx = options.findIndex((o) => o.value === value);
        setHighlightedIdx(idx >= 0 ? idx : 0);
      }
      return next;
    });
  };

  const selectValue = (nextValue) => {
    onChange?.(nextValue);
    setOpen(false);
    buttonRef.current?.focus();
  };

  const handleButtonKeyDown = (e) => {
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      if (!open) {
        const idx = options.findIndex((o) => o.value === value);
        setHighlightedIdx(idx >= 0 ? idx : 0);
        setOpen(true);
        return;
      }
      setHighlightedIdx((prev) => {
        if (options.length === 0) return -1;
        if (e.key === 'ArrowDown') return (prev + 1) % options.length;
        return (prev - 1 + options.length) % options.length;
      });
    } else if ((e.key === 'Enter' || e.key === ' ') && open && highlightedIdx >= 0) {
      e.preventDefault();
      const target = options[highlightedIdx];
      if (target) selectValue(target.value);
    }
  };

  return (
    <div ref={containerRef} className="relative inline-block">
      <button
        ref={buttonRef}
        type="button"
        onClick={toggleOpen}
        onKeyDown={handleButtonKeyDown}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={open ? listboxId : undefined}
        aria-label={ariaLabel}
        className={`inline-flex items-center justify-between gap-2 rounded-xl border px-3 py-1.5 text-xs font-medium whitespace-nowrap transition-all duration-150 focus:outline-none ${
          open
            ? 'border-[#AC8E4C] bg-white text-[#192231] ring-2 ring-[#AC8E4C]/20 shadow-sm'
            : 'border-[#E4DFD5] bg-[#F4F2ED] text-[#192231] hover:border-[#AC8E4C]/70 hover:bg-white'
        } ${buttonClassName}`}
      >
        <span className="inline-flex items-center gap-1.5">
          {Icon && <Icon className="h-3.5 w-3.5 shrink-0 text-[#AC8E4C]" aria-hidden="true" />}
          <span>{selectedOption?.label}</span>
        </span>
        <ChevronDown
          className={`h-3.5 w-3.5 shrink-0 text-[#787C85] transition-transform duration-150 ${
            open ? 'rotate-180 text-[#AC8E4C]' : ''
          }`}
          aria-hidden="true"
        />
      </button>

      {open && (
        <div
          id={listboxId}
          role="listbox"
          aria-label={ariaLabel}
          className={`absolute top-full mt-1.5 z-40 ${menuMinWidth} rounded-xl border border-[#E6E1D6] bg-white p-1.5 shadow-[0_14px_36px_rgba(25,34,49,0.12)] ${
            align === 'right' ? 'right-0' : 'left-0'
          }`}
        >
          {options.map((opt, idx) => {
            const isSelected = opt.value === value;
            const isHighlighted = idx === highlightedIdx;
            return (
              <button
                key={opt.value}
                type="button"
                role="option"
                aria-selected={isSelected}
                onMouseEnter={() => setHighlightedIdx(idx)}
                onClick={() => selectValue(opt.value)}
                className={`flex w-full items-center justify-between gap-3 rounded-lg px-2.5 py-2 text-left text-xs transition-colors ${
                  isSelected
                    ? 'bg-[#FAF6EC] font-semibold text-[#192231]'
                    : isHighlighted
                    ? 'bg-[#F6F4EF] text-[#192231]'
                    : 'text-[#4A505C] hover:bg-[#F6F4EF] hover:text-[#192231]'
                }`}
              >
                <span className="truncate">{opt.label}</span>
                {isSelected && (
                  <Check className="h-3.5 w-3.5 shrink-0 text-[#AC8E4C]" aria-hidden="true" />
                )}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
