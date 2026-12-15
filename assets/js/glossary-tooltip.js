// Shows a glossary definition in a small popup when the reader hovers, focuses or
// taps a link to a glossary entry (href="#g-..."). The definition is read from
// the glossary table row that holds the target anchor.
(function () {
  'use strict';

  const links = Array.from(document.querySelectorAll('.post-content a[href^="#g-"]'));
  if (!links.length) return;

  const tip = document.createElement('div');
  tip.className = 'glossary-tip';
  tip.id = 'glossary-tip';
  tip.setAttribute('role', 'tooltip');
  tip.hidden = true;
  document.body.appendChild(tip);

  let current = null;
  let hideTimer = null;

  function definitionFor(link) {
    const anchor = document.getElementById(link.getAttribute('href').slice(1));
    const row = anchor && anchor.closest('tr');
    if (!row || row.cells.length < 2) return null;
    return { term: row.cells[0].textContent.trim(), html: row.cells[1].innerHTML };
  }

  function place(link) {
    const r = link.getBoundingClientRect();
    const gap = 8;
    tip.style.left = '0px';
    tip.style.top = '0px';
    const w = tip.offsetWidth;
    const h = tip.offsetHeight;
    const left = Math.min(Math.max(8, r.left), document.documentElement.clientWidth - w - 8);
    const below = r.bottom + gap + h <= window.innerHeight;
    const top = below ? r.bottom + gap : r.top - gap - h;
    tip.style.left = (left + window.scrollX) + 'px';
    tip.style.top = (Math.max(8, top) + window.scrollY) + 'px';
  }

  function show(link) {
    clearTimeout(hideTimer);
    const def = definitionFor(link);
    if (!def) return;
    if (current && current !== link) current.removeAttribute('aria-describedby');
    current = link;
    tip.innerHTML = '<strong class="glossary-tip-term"></strong><div class="glossary-tip-body"></div>';
    tip.firstChild.textContent = def.term;
    tip.lastChild.innerHTML = def.html;
    tip.hidden = false;
    link.setAttribute('aria-describedby', tip.id);
    place(link);
  }

  function hide() {
    tip.hidden = true;
    if (current) current.removeAttribute('aria-describedby');
    current = null;
  }

  // A short delay lets the pointer move from the term into the popup.
  function hideSoon() {
    clearTimeout(hideTimer);
    hideTimer = setTimeout(hide, 150);
  }

  links.forEach(function (link) {
    if (!definitionFor(link)) return;
    link.classList.add('glossary-term');
    link.addEventListener('mouseenter', function () { show(link); });
    link.addEventListener('mouseleave', hideSoon);
    link.addEventListener('focus', function () { show(link); });
    link.addEventListener('blur', hideSoon);
    // Stay on the page: a click or tap shows the definition instead of jumping to the glossary.
    link.addEventListener('click', function (event) {
      event.preventDefault();
      show(link);
    });
  });

  tip.addEventListener('mouseenter', function () { clearTimeout(hideTimer); });
  tip.addEventListener('mouseleave', hideSoon);

  document.addEventListener('keydown', function (event) {
    if (event.key === 'Escape' && !tip.hidden) hide();
  });
  document.addEventListener('click', function (event) {
    if (!tip.hidden && !tip.contains(event.target) && !event.target.closest('.glossary-term')) hide();
  });
  window.addEventListener('resize', function () { if (current && !tip.hidden) place(current); });
})();
