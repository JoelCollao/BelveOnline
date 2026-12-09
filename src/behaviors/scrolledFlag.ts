/** body.scrolled cuando scrollY > innerHeight*.45 */
export function createScrolledFlag() {
  const on = () => document.body.classList.toggle('scrolled', scrollY > innerHeight * .45);
  addEventListener('scroll', on, { passive: true }); on();
  return { destroy() { removeEventListener('scroll', on); document.body.classList.remove('scrolled'); } };
}
