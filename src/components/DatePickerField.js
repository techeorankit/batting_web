import { useEffect, useMemo, useRef, useState } from 'react';
import * as Popover from '@radix-ui/react-popover';
import { CalendarDays, ChevronLeft, ChevronRight } from 'lucide-react';
import { cn } from '@/lib/utils';

// ── helpers ──────────────────────────────────────────────────────────────────

function toYmd(value) {
  if (!value || typeof value !== 'string') return '';
  const t = value.trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(t)) return t;
  const d = new Date(t);
  if (Number.isNaN(d.getTime())) return '';
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

function ymdToDate(ymd) {
  if (!ymd || !/^\d{4}-\d{2}-\d{2}$/.test(ymd)) return null;
  const d = new Date(`${ymd}T12:00:00`);
  return Number.isNaN(d.getTime()) ? null : d;
}

function formatDisplay(d) {
  if (!d) return '';
  return d.toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' });
}

function ymdFormat(d) {
  if (!d) return '';
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

const MONTHS = ['January','February','March','April','May','June','July','August','September','October','November','December'];
const DAYS   = ['Su','Mo','Tu','We','Th','Fr','Sa'];

function buildCalendar(year, month) {
  const first = new Date(year, month, 1).getDay();
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const daysInPrev  = new Date(year, month, 0).getDate();
  const cells = [];
  for (let i = first - 1; i >= 0; i--)
    cells.push({ day: daysInPrev - i, current: false, offset: -1 });
  for (let i = 1; i <= daysInMonth; i++)
    cells.push({ day: i, current: true, offset: 0 });
  let next = 1;
  while (cells.length % 7 !== 0)
    cells.push({ day: next++, current: false, offset: 1 });
  const weeks = [];
  for (let i = 0; i < cells.length; i += 7)
    weeks.push(cells.slice(i, i + 7));
  return weeks;
}

// ── component ─────────────────────────────────────────────────────────────────

export default function DatePickerField({
  id,
  value,
  onChange,
  className = '',
  disabled = false,
  placeholder = 'Select date',
  min,
  max,
  fromYear,
  toYear,
  align = 'start',
  sideOffset = 8,
  'aria-label': ariaLabel,
}) {
  const ymd      = useMemo(() => toYmd(value), [value]);
  const selected = useMemo(() => ymdToDate(ymd), [ymd]);
  const minDate  = useMemo(() => ymdToDate(toYmd(min)), [min]);
  const maxDate  = useMemo(() => ymdToDate(toYmd(max)), [max]);

  const today       = new Date();
  const currentYear = today.getFullYear();
  const fromY = Number.isFinite(fromYear) ? fromYear : 1800;
  const toY   = Number.isFinite(toYear)   ? toYear   : currentYear + 20;

  const initDate = selected || today;
  const [viewYear,  setViewYear]  = useState(initDate.getFullYear());
  const [viewMonth, setViewMonth] = useState(initDate.getMonth());
  const [open, setOpen] = useState(false);
  const [hovered, setHovered] = useState(null);
  const [navHov, setNavHov] = useState({ prev: false, next: false });
  const [yearMenuOpen, setYearMenuOpen] = useState(false);
  const yearMenuRef = useRef(null);
  const years = useMemo(
    () => Array.from({ length: toY - fromY + 1 }, (_, i) => fromY + i),
    [fromY, toY],
  );

  const weeks = buildCalendar(viewYear, viewMonth);

  useEffect(() => {
    if (!open) setYearMenuOpen(false);
  }, [open]);

  useEffect(() => {
    if (!yearMenuOpen) return undefined;
    const handleOutsideClick = (event) => {
      if (yearMenuRef.current && !yearMenuRef.current.contains(event.target)) {
        setYearMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutsideClick);
    return () => {
      document.removeEventListener('mousedown', handleOutsideClick);
    };
  }, [yearMenuOpen]);

  function prevMonth() {
    if (viewMonth === 0) { setViewMonth(11); setViewYear(y => y - 1); }
    else setViewMonth(m => m - 1);
  }
  function nextMonth() {
    if (viewMonth === 11) { setViewMonth(0); setViewYear(y => y + 1); }
    else setViewMonth(m => m + 1);
  }

  function cellKey(cell) {
    const rawM = viewMonth + cell.offset;
    const y = viewYear + (rawM < 0 ? -1 : rawM > 11 ? 1 : 0);
    const m = ((rawM % 12) + 12) % 12;
    return `${y}-${String(m + 1).padStart(2,'0')}-${String(cell.day).padStart(2,'0')}`;
  }

  function selectCell(cell) {
    const rawM = viewMonth + cell.offset;
    const y = viewYear + (rawM < 0 ? -1 : rawM > 11 ? 1 : 0);
    const m = ((rawM % 12) + 12) % 12;
    const d = new Date(y, m, cell.day, 12);
    if (minDate && d < minDate) return;
    if (maxDate && d > maxDate) return;
    onChange?.(ymdFormat(d));
    setOpen(false);
  }

  const displayed = selected ? formatDisplay(selected) : '';

  return (
    <Popover.Root open={open} onOpenChange={v => { if (!disabled) setOpen(v); }}>
      <Popover.Trigger asChild>
        <button
          id={id}
          type="button"
          disabled={disabled}
          aria-label={ariaLabel}
          className={cn(className)}
          style={{
            display: 'flex', alignItems: 'center', justifyContent: 'space-between',
            gap: 12, width: '100%', height: 48, borderRadius: 12,
            padding: '0 16px', cursor: disabled ? 'not-allowed' : 'pointer',
            border: open ? '1px solid rgba(176,38,255,0.65)' : '1px solid rgba(255,255,255,0.1)',
            background: open ? 'rgba(176,38,255,0.09)' : 'rgba(255,255,255,0.05)',
            boxShadow: open ? '0 0 0 3px rgba(176,38,255,0.12)' : 'none',
            transition: 'all 0.2s', opacity: disabled ? 0.5 : 1, outline: 'none',
          }}
        >
          <span style={{
            fontSize: 14, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap',
            color: displayed ? '#fff' : 'rgba(255,255,255,0.38)',
            fontWeight: displayed ? 500 : 400,
          }}>
            {displayed || placeholder}
          </span>
          <span style={{
            width: 32, height: 32, borderRadius: 8, flexShrink: 0,
            border: open ? '1px solid rgba(176,38,255,0.5)' : '1px solid rgba(255,255,255,0.1)',
            background: open ? 'rgba(176,38,255,0.22)' : 'rgba(255,255,255,0.05)',
            color: open ? '#E879F9' : 'rgba(255,255,255,0.5)',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            transition: 'all 0.2s',
          }}>
            <CalendarDays style={{ width: 16, height: 16 }} />
          </span>
        </button>
      </Popover.Trigger>

      <Popover.Portal>
        <Popover.Content
          align={align}
          side="bottom"
          sideOffset={sideOffset}
          collisionPadding={16}
          onOpenAutoFocus={e => e.preventDefault()}
          style={{
            width: 'min(calc(100vw - 2rem), 312px)',
            borderRadius: 20,
            border: '1px solid rgba(176,38,255,0.22)',
            background: 'linear-gradient(158deg, #1d0742 0%, #110229 100%)',
            boxShadow: '0 28px 72px rgba(0,0,0,0.72), 0 0 0 1px rgba(255,255,255,0.04) inset',
            backdropFilter: 'blur(28px)',
            overflow: 'hidden',
            outline: 'none',
            zIndex: 250,
          }}
        >
          {/* Top accent line */}
          <div style={{ height: 2, background: 'linear-gradient(90deg, transparent, #B026FF 35%, #E879F9 65%, transparent)' }} />

          {/* Selected card */}
          <div style={{ padding: '14px 14px 0' }}>
            <div style={{
              borderRadius: 12, padding: '10px 14px',
              border: '1px solid rgba(176,38,255,0.18)',
              background: 'rgba(176,38,255,0.07)',
              display: 'flex', alignItems: 'center', justifyContent: 'space-between',
            }}>
              <div>
                <div style={{ fontSize: 10, fontWeight: 700, letterSpacing: '0.1em', textTransform: 'uppercase', color: 'rgba(232,121,249,0.5)', marginBottom: 3 }}>
                  Selected Date
                </div>
                <div style={{ fontSize: 14, fontWeight: 600, color: selected ? '#fff' : 'rgba(255,255,255,0.28)' }}>
                  {selected ? formatDisplay(selected) : 'None chosen'}
                </div>
              </div>
              {selected && (
                <div style={{
                  width: 40, height: 40, borderRadius: 11, flexShrink: 0,
                  background: 'linear-gradient(135deg, #B026FF, #E879F9)',
                  display: 'flex', alignItems: 'center', justifyContent: 'center',
                  fontSize: 16, fontWeight: 800, color: '#fff',
                  boxShadow: '0 4px 16px rgba(176,38,255,0.42)',
                }}>
                  {selected.getDate()}
                </div>
              )}
            </div>
          </div>

          {/* Divider */}
          <div style={{ height: 1, background: 'rgba(255,255,255,0.05)', margin: '12px 14px' }} />

          {/* Calendar body */}
          <div style={{ padding: '0 14px 16px' }}>

            {/* Nav row */}
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 14 }}>
              {/* Prev */}
              <button
                type="button"
                onClick={prevMonth}
                onMouseEnter={() => setNavHov(h => ({ ...h, prev: true }))}
                onMouseLeave={() => setNavHov(h => ({ ...h, prev: false }))}
                style={{
                  width: 32, height: 32, borderRadius: 9, cursor: 'pointer',
                  border: '1px solid rgba(255,255,255,0.1)',
                  background: navHov.prev ? 'rgba(176,38,255,0.18)' : 'rgba(255,255,255,0.05)',
                  color: navHov.prev ? '#E879F9' : 'rgba(255,255,255,0.55)',
                  display: 'flex', alignItems: 'center', justifyContent: 'center',
                  transition: 'all 0.15s', outline: 'none',
                }}
              >
                <ChevronLeft style={{ width: 15, height: 15 }} />
              </button>

              {/* Dropdowns */}
              <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
                <select
                  value={viewMonth}
                  onChange={e => setViewMonth(Number(e.target.value))}
                  style={{
                    height: 28, borderRadius: 8, padding: '0 8px',
                    border: '1px solid rgba(255,255,255,0.1)',
                    background: 'rgba(255,255,255,0.06)',
                    color: 'rgba(255,255,255,0.9)', fontSize: 12, fontWeight: 600,
                    outline: 'none', cursor: 'pointer', appearance: 'none',
                  }}
                >
                  {MONTHS.map((m, i) => <option key={m} value={i} style={{ background: '#1d0742' }}>{m}</option>)}
                </select>
                <div ref={yearMenuRef} style={{ position: 'relative' }}>
                  <button
                    type="button"
                    onClick={() => setYearMenuOpen(v => !v)}
                    style={{
                      height: 28, minWidth: 74, borderRadius: 8, padding: '0 7px',
                      border: '1px solid rgba(255,255,255,0.1)',
                      background: 'rgba(255,255,255,0.06)',
                      color: 'rgba(255,255,255,0.9)', fontSize: 12, fontWeight: 600,
                      outline: 'none', cursor: 'pointer',
                    }}
                  >
                    {viewYear}
                  </button>
                  {yearMenuOpen && (
                    <div
                      style={{
                        position: 'absolute',
                        top: 32,
                        left: 0,
                        width: 84,
                        maxHeight: 176,
                        overflowY: 'auto',
                        borderRadius: 10,
                        border: '1px solid rgba(255,255,255,0.12)',
                        background: '#1d0742',
                        boxShadow: '0 12px 24px rgba(0,0,0,0.45)',
                        zIndex: 10,
                        padding: 4,
                      }}
                    >
                      {years.map((y) => (
                        <button
                          key={y}
                          type="button"
                          onClick={() => {
                            setViewYear(y);
                            setYearMenuOpen(false);
                          }}
                          style={{
                            width: '100%',
                            height: 26,
                            borderRadius: 7,
                            border: 'none',
                            cursor: 'pointer',
                            background: y === viewYear ? 'rgba(176,38,255,0.22)' : 'transparent',
                            color: 'rgba(255,255,255,0.9)',
                            fontSize: 12,
                            fontWeight: y === viewYear ? 700 : 500,
                          }}
                        >
                          {y}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              </div>

              {/* Next */}
              <button
                type="button"
                onClick={nextMonth}
                onMouseEnter={() => setNavHov(h => ({ ...h, next: true }))}
                onMouseLeave={() => setNavHov(h => ({ ...h, next: false }))}
                style={{
                  width: 32, height: 32, borderRadius: 9, cursor: 'pointer',
                  border: '1px solid rgba(255,255,255,0.1)',
                  background: navHov.next ? 'rgba(176,38,255,0.18)' : 'rgba(255,255,255,0.05)',
                  color: navHov.next ? '#E879F9' : 'rgba(255,255,255,0.55)',
                  display: 'flex', alignItems: 'center', justifyContent: 'center',
                  transition: 'all 0.15s', outline: 'none',
                }}
              >
                <ChevronRight style={{ width: 15, height: 15 }} />
              </button>
            </div>

            {/* Weekday labels */}
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(7, 1fr)', marginBottom: 4 }}>
              {DAYS.map(d => (
                <div key={d} style={{
                  textAlign: 'center', fontSize: 10, fontWeight: 700,
                  letterSpacing: '0.06em', textTransform: 'uppercase',
                  color: 'rgba(176,38,255,0.5)', padding: '2px 0 6px',
                }}>
                  {d}
                </div>
              ))}
            </div>

            {/* Day cells */}
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(7, 1fr)', gap: 3 }}>
              {weeks.flat().map((cell, idx) => {
                const key = cellKey(cell);
                const cellDate = ymdToDate(key);
                const isSelected = ymd === key;
                const isToday = key === ymdFormat(today);
                const isOutside = !cell.current;
                const isDisabled = !!(cellDate && ((minDate && cellDate < minDate) || (maxDate && cellDate > maxDate)));
                const isHov = hovered === key;

                return (
                  <button
                    key={idx}
                    type="button"
                    disabled={isDisabled}
                    onMouseEnter={() => !isDisabled && setHovered(key)}
                    onMouseLeave={() => setHovered(null)}
                    onClick={() => selectCell(cell)}
                    style={{
                      display: 'flex', alignItems: 'center', justifyContent: 'center',
                      height: 36, borderRadius: 9, fontSize: 13, outline: 'none',
                      fontWeight: isSelected ? 700 : 500,
                      cursor: isDisabled ? 'not-allowed' : 'pointer',
                      transition: 'all 0.13s',
                      border: isSelected
                        ? '1px solid transparent'
                        : isToday
                        ? '1px solid rgba(176,38,255,0.5)'
                        : isHov
                        ? '1px solid rgba(176,38,255,0.22)'
                        : '1px solid transparent',
                      background: isSelected
                        ? 'linear-gradient(135deg, #B026FF 0%, #E879F9 100%)'
                        : isHov
                        ? 'rgba(176,38,255,0.14)'
                        : 'transparent',
                      color: isSelected
                        ? '#fff'
                        : isOutside
                        ? 'rgba(255,255,255,0.18)'
                        : isDisabled
                        ? 'rgba(255,255,255,0.15)'
                        : isToday
                        ? '#E879F9'
                        : 'rgba(255,255,255,0.82)',
                      boxShadow: isSelected ? '0 4px 14px rgba(176,38,255,0.38)' : 'none',
                      opacity: isDisabled ? 0.4 : 1,
                    }}
                  >
                    {cell.day}
                  </button>
                );
              })}
            </div>
          </div>
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  );
}