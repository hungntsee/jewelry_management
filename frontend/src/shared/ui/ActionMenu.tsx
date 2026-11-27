import { useEffect, useId, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { MoreHorizontal } from 'lucide-react';
import { Button } from './Button';

export function ActionMenu({
  label,
  items,
}: {
  label: string;
  items: { label: string; to: string }[];
}) {
  const id = useId();
  const trigger = useRef<HTMLButtonElement>(null);
  const menu = useRef<HTMLDivElement>(null);
  const firstFocus = useRef<'first' | 'last'>('first');
  const [open, setOpen] = useState(false);
  const [position, setPosition] = useState({ top: 0, left: 0 });

  function place() {
    const bounds = trigger.current?.getBoundingClientRect();
    if (!bounds) return;
    const height = items.length * 44 + 10;
    setPosition({
      top:
        bounds.bottom + height + 8 <= innerHeight
          ? bounds.bottom + 4
          : Math.max(8, bounds.top - height - 4),
      left: Math.max(8, Math.min(innerWidth - 200, bounds.right - 192)),
    });
  }

  useEffect(() => {
    if (!open) return;
    const close = () => menu.current?.hidePopover();
    window.addEventListener('resize', close);
    window.addEventListener('scroll', close, true);
    return () => {
      window.removeEventListener('resize', close);
      window.removeEventListener('scroll', close, true);
    };
  }, [open]);

  return (
    <>
      <Button
        ref={trigger}
        variant="quiet"
        className="min-w-11 px-3"
        aria-label={`Actions for ${label}`}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={id}
        popoverTarget={id}
        onClick={() => {
          firstFocus.current = 'first';
          place();
        }}
        onKeyDown={(event) => {
          if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') return;
          event.preventDefault();
          firstFocus.current = event.key === 'ArrowUp' ? 'last' : 'first';
          place();
          menu.current?.showPopover();
        }}
      >
        <MoreHorizontal size={20} aria-hidden="true" />
      </Button>
      <div
        ref={menu}
        id={id}
        popover="auto"
        role="menu"
        aria-label={`Actions for ${label}`}
        className="action-menu"
        style={position}
        onToggle={(event) => {
          const shown = event.newState === 'open';
          setOpen(shown);
          if (shown) {
            const links = menu.current?.querySelectorAll<HTMLElement>('[role="menuitem"]');
            links?.[firstFocus.current === 'last' ? links.length - 1 : 0]?.focus();
          }
        }}
        onKeyDown={(event) => {
          if (event.key === 'Escape') {
            event.preventDefault();
            menu.current?.hidePopover();
            trigger.current?.focus();
            return;
          }
          if (event.key === 'Tab') {
            menu.current?.hidePopover();
            return;
          }
          if (!['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(event.key)) return;
          event.preventDefault();
          const links = Array.from(
            menu.current?.querySelectorAll<HTMLElement>('[role="menuitem"]') || [],
          );
          const current = links.indexOf(document.activeElement as HTMLElement);
          const next =
            event.key === 'Home'
              ? 0
              : event.key === 'End'
                ? links.length - 1
                : (current + (event.key === 'ArrowDown' ? 1 : -1) + links.length) % links.length;
          links[next]?.focus();
        }}
      >
        {items.map((item) => (
          <Link
            key={item.to}
            role="menuitem"
            tabIndex={-1}
            to={item.to}
            className="flex min-h-11 items-center rounded-control px-3 text-sm hover:bg-canvas focus:bg-canvas"
            onClick={() => menu.current?.hidePopover()}
          >
            {item.label}
          </Link>
        ))}
      </div>
    </>
  );
}
