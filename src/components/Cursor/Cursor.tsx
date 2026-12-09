import { useEffect, useRef } from 'react';
import s from './Cursor.module.css';
import { useAppState } from '../../adapters/react/useAppState';
import { useBehavior } from '../../adapters/react/useBehavior';
import { createCustomCursor } from '../../behaviors/customCursor';

export function Cursor() {
  const el = useRef<HTMLDivElement>(null);
  const cur = useRef<ReturnType<typeof createCustomCursor> | null>(null);
  useBehavior(el, e => {
    const c = createCustomCursor(e, { label: k => k === 'foto' ? 'Fotos' : 'Ver' });
    return c;
  }, [], cur);
  const look = useAppState(st => st.runway.current), inDetail = useAppState(st => !!st.ui.detail);
  useEffect(() => cur.current?.refresh(), [look, inDetail]);
  return <div className={s.cur} ref={el} aria-hidden="true"></div>;
}
