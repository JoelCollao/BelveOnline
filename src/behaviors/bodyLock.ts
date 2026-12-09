/** body.lock con conteo de referencias (detalle y menú) */
let n = 0;
export function lockBody() {
  n++; document.body.classList.add('lock'); let done = false;
  return () => { if (done) return; done = true; n = Math.max(0, n - 1); if (!n) document.body.classList.remove('lock'); };
}
