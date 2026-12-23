import { useState, type FormEvent } from 'react';
import s from './Admin.module.css';
import { CLAVE_MAX, CLAVE_MIN, USUARIO_OK, type AdminApi } from '../../core/admin/pedidos';

const ERR = {
  credenciales: 'Usuario o contraseña incorrectos.',
  pendiente: 'Tu cuenta aún no está aprobada. Pide a un administrador que la apruebe.',
  ocupado: 'Ese usuario ya existe. Elige otro.',
  limite: 'Demasiados intentos. Espera un minuto y vuelve a probar.',
  error: 'No se pudo completar. Revisa tu conexión e inténtalo de nuevo.',
};

/** Inicio de sesión y registro. Una cuenta nueva no entra hasta que un administrador la aprueba. */
export function Acceso({ api, onDone }: { api: AdminApi; onDone(): void }) {
  const [isNew, setIsNew] = useState(false), [busy, setBusy] = useState(false), [err, setErr] = useState(''), [note, setNote] = useState('');
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (busy) return;
    const f = new FormData(e.currentTarget), usuario = String(f.get('usuario')).trim().toLowerCase(), clave = String(f.get('clave'));
    setErr(''); setNote('');
    if (isNew) {
      if (!USUARIO_OK.test(usuario)) { setErr('El usuario debe tener de 3 a 30 letras sin tilde, números, punto o guion.'); return; }
      if (clave.length < CLAVE_MIN) { setErr(`La contraseña debe tener al menos ${CLAVE_MIN} caracteres.`); return; }
      if (clave !== f.get('clave2')) { setErr('Las contraseñas no coinciden.'); return; }
    }
    setBusy(true);
    const r = await (isNew ? api.registrar(usuario, clave) : api.entrar(usuario, clave));
    if (r === 'ok' && !isNew) { onDone(); return; }
    setBusy(false);
    if (r === 'ok') { setIsNew(false); setNote('Cuenta creada. Podrás entrar cuando un administrador la apruebe.'); } else setErr(ERR[r]);
  }
  return (
    <main className={s.login}>
      <form className={s.card} method="post" key={String(isNew)} noValidate={isNew} onSubmit={submit}>
        <p className="cond logo">BELVÉ</p>
        <h1 className="lab">{isNew ? 'Crear cuenta' : 'Administración'}</h1>
        {note && <p className={s.done} role="status">{note}</p>}
        <label className={s.fld}><span className="sm">Usuario</span><input name="usuario" autoComplete="username" autoCapitalize="none" spellCheck={false} required maxLength={30} autoFocus /></label>
        <label className={s.fld}><span className="sm">Contraseña{isNew && ` (mínimo ${CLAVE_MIN} caracteres)`}</span>
          <input name="clave" type="password" autoComplete={isNew ? 'new-password' : 'current-password'} required maxLength={CLAVE_MAX} /></label>
        {isNew && <label className={s.fld}><span className="sm">Repite la contraseña</span><input name="clave2" type="password" autoComplete="new-password" required maxLength={CLAVE_MAX} /></label>}
        <p className={s.err} role="alert">{err}</p>
        <button className="btn k wide" disabled={busy}>{busy ? 'Un momento…' : isNew ? 'Registrarme' : 'Iniciar sesión'}</button>
        <button type="button" className={s.link} disabled={busy} onClick={() => { setIsNew(!isNew); setErr(''); setNote(''); }}>{isNew ? 'Ya tengo cuenta' : 'Crear una cuenta'}</button>
      </form>
    </main>
  );
}
