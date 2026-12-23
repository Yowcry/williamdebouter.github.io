/* Opening transition – William de Bouter
   Load in <head> WITHOUT defer so the page is locked before it paints.
   Plays once per browser session; Esc/Enter skips it. */
(function () {
  var root = document.documentElement;

  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  try { if (sessionStorage.getItem('introSeen')) return; sessionStorage.setItem('introSeen', '1'); } catch (e) {}

  root.classList.add('intro-lock');

  function start() {
    var title =
      '<span class="name"><i>William</i></span>' +
      '<span class="name second"><i>de Bouter</i></span>' +
      '<div class="role">IT &amp; System Administrator</div>';

    var intro = document.createElement('div');
    intro.id = 'intro';
    intro.className = 'live';
    intro.setAttribute('aria-hidden', 'true');
    intro.innerHTML =
      '<div class="half top"><div class="stage">' + title + '</div></div>' +
      '<div class="half bot"><div class="stage">' + title + '</div></div>';
    document.body.appendChild(intro);

    var done = false;
    function open() {
      if (done) return;
      done = true;
      intro.classList.add('go');
      intro.classList.remove('live');
      root.classList.remove('intro-lock');
      setTimeout(function () { root.classList.add('intro-done'); }, 500);   // hook for your own animations
      setTimeout(function () { intro.remove(); }, 1300);
    }
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape' || e.key === 'Enter') open(); });
    setTimeout(open, 2600);
  }

  if (document.body) start(); else document.addEventListener('DOMContentLoaded', start);
})();
