import { Children, isValidElement, useEffect, useRef, useState, type ReactNode } from "react";
import { Check, ChevronDown } from "lucide-react";

type Props = { id?: string; value: string; disabled?: boolean; className?: string; children: ReactNode; onChange: (event: { target: { value: string } }) => void };
export function WorkspaceSelect({ id, value, disabled, children, onChange }: Props) {
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const options: { value: string; label: ReactNode }[] = [];
  function collect(nodes: ReactNode) {
    Children.forEach(nodes, node => {
      if (!isValidElement<{ value?: string; children?: ReactNode }>(node)) return;
      if (node.type === "option") options.push({ value: node.props.value ?? "", label: node.props.children });
      else collect(node.props.children);
    });
  }
  collect(children);
  useEffect(() => {
    if (!open) return;
    const close = (event: PointerEvent) => { if (!root.current?.contains(event.target as Node)) setOpen(false); };
    document.addEventListener("pointerdown", close);
    (root.current?.querySelector<HTMLButtonElement>('[aria-checked="true"]') ?? root.current?.querySelector<HTMLButtonElement>('[role="menuitemradio"]'))?.focus();
    return () => document.removeEventListener("pointerdown", close);
  }, [open]);
  return <div className="workspace-select" ref={root} onBlur={e => { if (!e.currentTarget.contains(e.relatedTarget)) setOpen(false); }} onKeyDown={e => {
    if (e.key === "Escape") { e.stopPropagation(); setOpen(false); trigger.current?.focus(); }
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault(); if (!open) { setOpen(true); return; }
      const buttons = Array.from(root.current?.querySelectorAll<HTMLButtonElement>('[role="menuitemradio"]') ?? []);
      if (!buttons.length) return;
      const index = buttons.indexOf(document.activeElement as HTMLButtonElement);
      buttons[(index + (e.key === "ArrowDown" ? 1 : -1) + buttons.length) % buttons.length]?.focus();
    }
  }}>
    <button id={id} ref={trigger} type="button" disabled={disabled} aria-haspopup="menu" aria-expanded={open} className="workspace-select-trigger" onClick={() => setOpen(v => !v)}>{options.find(o => o.value === value)?.label ?? value}<ChevronDown size={13} /></button>
    {open && <div role="menu" className="workspace-select-menu">{options.map(option => <button key={option.value} type="button" role="menuitemradio" aria-checked={option.value === value} onClick={() => { onChange({ target: { value: option.value } }); setOpen(false); trigger.current?.focus(); }}><span>{option.label}</span>{option.value === value && <Check size={14} />}</button>)}</div>}
  </div>;
}
