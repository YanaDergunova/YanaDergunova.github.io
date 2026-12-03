const sections = [...document.querySelectorAll('[data-section-panel]')];
const navLinks = [...document.querySelectorAll('.nav-link')];
const dialog = document.querySelector('.case-dialog');
let returnCard = null;
let returnState = null;
let modalDepth = 0;
let closeRequested = false;
let titleObserver = null;
let artworkObserver = null;

function projectSection(id) {
  return projects[id]?.group || 'cases';
}

document.querySelectorAll('[data-case]').forEach(card => {
  card.href = `#case/${card.dataset.case}`;
  card.addEventListener('click', event => {
    if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    returnCard = card;
    returnState = { hash: location.hash, scroll: window.scrollY, fromCard: true };
  });
});

function element(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text) node.textContent = text;
  return node;
}

function routeLink(label, hash, direction) {
  const link = element('a', 'case-link');
  link.href = hash;
  if (direction === 'left') link.append(element('span', '', '←'));
  link.append(document.createTextNode(label));
  if (direction === 'right') link.append(element('span', '', '→'));
  link.querySelector('span')?.setAttribute('aria-hidden', 'true');
  return link;
}

function appendCopy(section, text) {
  // Figma supplies list breaks as line separator characters; preserve the list.
  const parts = text.split(/\n\n/);
  parts.forEach((part) => {
    const items = /[.:]\s+—\s/.test(part) ? part.split(/\s[—]\s(?=[А-ЯЁ])/u) : [part];
    if (items.length > 1) {
      if (items[0].trim()) section.append(element('p', '', items.shift().trim()));
      const list = element('ul');
      items.forEach((item) => list.append(element('li', '', item.trim())));
      section.append(list);
    } else section.append(element('p', '', part));
  });
}

function renderCase(id, pageIndex = 0) {
  titleObserver?.disconnect();
  const project = projects[id];
  const projectOrder = Object.keys(projects).filter(key => projectSection(key) === projectSection(id));
  const index = projectOrder.indexOf(id);
  if (!returnState?.fromCard) returnCard = document.querySelector(`[data-case="${id}"]`);
  const shell = element('div', 'case-shell');
  const top = element('div', 'modal-bar');
  top.append(element('span', 'modal-label', project.title));
  const close = element('button', 'modal-close', '×');
  close.type = 'button';
  close.setAttribute('aria-label', 'Закрыть кейс');
  close.addEventListener('click', closeCase);
  top.append(close);
  shell.append(top);
  const article = element('article', 'case-article');
  const scroll = element('div', 'modal-scroll');
  const header = element('header', 'case-header');
  if (project.logo) {
    const logo = element('img', 'case-logo');
    Object.assign(logo, { src: `assets/figma/${project.logo}`, alt: '', width: project.logoWidth, height: project.logoHeight });
    if (project.group) {
      const frame = element('div', 'project-logo-frame' + (id === 'taptop' ? ' taptop-logo-frame' : ''));
      frame.style.width = project.logoWidth + 'px';
      frame.style.height = project.logoHeight + 'px';
      frame.append(logo);
      header.append(frame);
    } else header.append(logo);
  }
  const title = element('h2', '', project.title);
  title.id = 'dialog-title';
  title.tabIndex = -1;
  header.append(title);
  header.append(element('p', 'case-subtitle', project.subtitle));
  const meta = element('p', 'case-tag');
  const dot = element('i');
  dot.setAttribute('aria-hidden', 'true');
  meta.append(element('span', '', project.type));
  if (project.year) meta.append(dot, element('span', '', project.year));
  header.append(meta);
  article.append(header);
  project.pages.forEach((page, chapterIndex) => {
  const chapter = element('section', 'case-chapter');
  chapter.id = `chapter-${chapterIndex + 1}`;
  const body = element('div', 'case-body');
  if (page.heading) body.append(element('h3', 'case-subheading', page.heading));
  const blocks = element('div', 'case-blocks');
  page.blocks.forEach((block) => {
    const section = element('section', 'case-block');
    if (block.title) section.append(element(page.heading ? 'h4' : 'h3', '', block.title));
    appendCopy(section, block.text);
    blocks.append(section);
  });
  body.append(blocks);
  for (const link of page.links || []) {
    const anchor = element('a', 'project-external-link', link.label);
    Object.assign(anchor, { href: link.href, target: '_blank', rel: 'noreferrer' });
    body.append(anchor);
  }
  if (page.extraImage) {
    const illustration = element('img', 'project-extra-image');
    Object.assign(illustration, { src: page.extraImage, alt: project.title + ' — айдентика', loading: 'lazy' });
    body.append(illustration);
  }
  if (page.highlight) {
    const highlight = element('div', 'case-highlight');
    page.highlight.forEach((line, i) => highlight.append(element(i < 2 ? 'strong' : 'span', '', line)));
    body.append(highlight);
  }
  if (page.note) body.append(element('p', 'case-note', page.note));
  chapter.append(body);
  const gallery = element('div', 'case-gallery');
  if (page.galleryHtml) {
    // Trusted, local artwork compiled from the supplied Figma design contexts.
    gallery.innerHTML = page.galleryHtml;
    gallery.setAttribute('role', 'group');
    gallery.setAttribute('aria-label', page.alt);
  } else {
  const imageLink = element('a', 'case-media-link');
  Object.assign(imageLink, { href: page.image, target: '_blank', rel: 'noreferrer' });
  imageLink.setAttribute('aria-label', 'Открыть изображение в полном размере в новой вкладке');
  const img = element('img', 'project-screen');
  Object.assign(img, { src: page.readingImage || page.image, alt: page.alt, width: page.readingWidth || 960, height: page.readingHeight || 1080, loading: chapterIndex > 0 ? 'lazy' : 'eager', decoding: 'async' });
  imageLink.append(img);
  imageLink.append(element('span', 'image-hint', 'Открыть изображение ↗'));
  gallery.append(imageLink);
  }
  chapter.append(gallery);
  article.append(chapter);
  });
  const pagination = element('nav', 'case-pagination');
  pagination.setAttribute('aria-label', 'Другие кейсы');
  if (index > 0) pagination.append(routeLink('предыдущий кейс', `#case/${projectOrder[index - 1]}`, 'left'));
  if (index < projectOrder.length - 1) pagination.append(routeLink('следующий кейс', `#case/${projectOrder[index + 1]}`, 'right'));
  const finish = element('button', 'case-link modal-finish', 'Закрыть кейс');
  finish.type = 'button';
  finish.addEventListener('click', closeCase);
  pagination.append(finish);
  article.append(pagination);
  scroll.append(article);
  shell.append(scroll);
  dialog.replaceChildren(shell);
  artworkObserver?.disconnect();
  artworkObserver = new ResizeObserver(entries => {
    for (const { target, contentRect } of entries) {
      target.style.setProperty('--art-scale', contentRect.width / Number(target.dataset.designWidth));
    }
  });
  dialog.querySelectorAll('.design-panel').forEach(panel => artworkObserver.observe(panel));
  if (!dialog.open) dialog.showModal();
  document.body.classList.add('case-open');
  scroll.scrollTop = 0;
  document.title = `${project.title} — Яна Дергунова`;
  title.focus({ preventScroll: true });
  titleObserver = new IntersectionObserver(([entry]) => {
    top.classList.toggle('has-scrolled-title', !entry.isIntersecting && entry.boundingClientRect.bottom <= entry.rootBounds.top);
  }, { root: scroll, threshold: 0 });
  titleObserver.observe(title);
  if (pageIndex > 0) {
    requestAnimationFrame(() => {
      const target = dialog.querySelector(`#chapter-${pageIndex + 1}`);
      scroll.scrollTop = target.getBoundingClientRect().top - scroll.getBoundingClientRect().top + scroll.scrollTop - 24;
    });
  }
}

function closeCase() {
  if (closeRequested) return;
  closeRequested = true;
  if (returnState?.fromCard && modalDepth > 0) history.go(-modalDepth);
  else {
    const id = location.hash.split('/')[1];
    history.replaceState(null, '', `#${projectSection(id)}`);
    applyRoute();
  }
}

function applyRoute() {
  closeRequested = false;
  const match = location.hash.match(/^#case\/([a-z]+)(?:\/(\d+))?$/);
  const project = match && projects[match[1]];
  const pageIndex = match ? Number(match[2] || 1) - 1 : -1;
  if (project && project.pages[pageIndex]) {
    const savedDepth = history.state?.portfolioModalDepth;
    modalDepth = Number.isInteger(savedDepth) ? savedDepth : (returnState?.fromCard ? (dialog.open ? modalDepth + 1 : 1) : 0);
    history.replaceState({ ...history.state, portfolioModalDepth: modalDepth }, '', location.href);
    renderCase(match[1], pageIndex);
    return;
  }
  const wasOpen = dialog.open;
  if (wasOpen) {
    titleObserver?.disconnect();
    artworkObserver?.disconnect();
    dialog.close();
    modalDepth = 0;
    document.body.classList.remove('case-open');
  }
  document.title = 'Яна Дергунова — продуктовый дизайнер';
  if (location.hash === '#process') history.replaceState(null, '', '#more');
  if (location.hash === '#skills') history.replaceState(null, '', '#contacts');
  if (location.hash.startsWith('#case/')) history.replaceState(null, '', '#cases');
  const target = document.getElementById(location.hash.slice(1));
  if (wasOpen && returnState) {
    window.scrollTo({ top: returnState.scroll, behavior: 'instant' });
    returnCard?.focus({ preventScroll: true });
  } else {
    if (target && sections.includes(target)) target.scrollIntoView({ behavior: 'instant' });
    if (wasOpen) returnCard?.focus({ preventScroll: true });
  }
  updateNavigation();
}

dialog.addEventListener('cancel', (event) => {
  event.preventDefault();
  closeCase();
});
let pointerStartedOutside = false;
const isOutside = event => {
  const rect = dialog.getBoundingClientRect();
  return event.clientX < rect.left || event.clientX > rect.right || event.clientY < rect.top || event.clientY > rect.bottom;
};
dialog.addEventListener('pointerdown', event => { pointerStartedOutside = event.target === dialog && isOutside(event); });
dialog.addEventListener('pointerup', event => {
  if (pointerStartedOutside && event.target === dialog && isOutside(event)) closeCase();
  pointerStartedOutside = false;
});
window.addEventListener('hashchange', applyRoute);

function updateNavigation() {
  const readingLine = innerWidth <= 900 ? 180 : Math.min(innerHeight * .35, 240);
  const current = sections.filter((section) => section.getBoundingClientRect().top <= readingLine).at(-1) || sections[0];
  navLinks.forEach((link) => {
    const active = link.dataset.section === current.id;
    link.classList.toggle('is-active', active);
    if (active) link.setAttribute('aria-current', 'location');
    else link.removeAttribute('aria-current');
  });
}
let scrollQueued = false;
window.addEventListener('scroll', () => {
  if (scrollQueued) return;
  scrollQueued = true;
  requestAnimationFrame(() => { updateNavigation(); scrollQueued = false; });
}, { passive: true });
window.addEventListener('resize', updateNavigation);
applyRoute();
