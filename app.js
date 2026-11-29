const sections = [...document.querySelectorAll('[data-section-panel]')];
const navLinks = [...document.querySelectorAll('.nav-link')];
const dialog = document.querySelector('.case-dialog');
const projectOrder = Object.keys(projects);
let returnCard = null;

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

function renderCase(id, pageIndex) {
  const project = projects[id];
  const page = project.pages[pageIndex];
  const index = projectOrder.indexOf(id);
  returnCard = document.querySelector(`[data-case="${id}"]`);
  const copy = element('div', 'case-copy');
  const top = element('div', 'case-top');
  top.append(routeLink('все кейсы', '#cases', 'left'), element('p', 'case-counter', `${pageIndex + 1} / ${project.pages.length}`));
  copy.append(top);
  const header = element('header', 'case-header');
  const logo = element('img', 'case-logo');
  Object.assign(logo, { src: `assets/figma/${project.logo}`, alt: '', width: project.logoWidth, height: project.logoHeight });
  const title = element('h2', '', project.title);
  title.id = 'dialog-title';
  title.tabIndex = -1;
  header.append(logo, title);
  if (pageIndex === 0) {
    header.append(element('p', 'case-subtitle', project.subtitle));
    const meta = element('p', 'case-tag');
    const dot = element('i');
    dot.setAttribute('aria-hidden', 'true');
    meta.append(element('span', '', project.type), dot, element('span', '', project.year));
    header.append(meta);
  }
  copy.append(header);
  const body = element('div', 'case-body');
  if (page.heading) body.append(element('h3', 'case-subheading', page.heading));
  const blocks = element('div', 'case-blocks');
  page.blocks.forEach((block) => {
    const section = element('section', 'case-block');
    if (block.title) section.append(element('h3', '', block.title));
    appendCopy(section, block.text);
    blocks.append(section);
  });
  body.append(blocks);
  if (page.highlight) {
    const highlight = element('div', 'case-highlight');
    page.highlight.forEach((line, i) => highlight.append(element(i < 2 ? 'strong' : 'span', '', line)));
    body.append(highlight);
  }
  if (page.note) body.append(element('p', 'case-note', page.note));
  copy.append(body);
  const pagination = element('nav', 'case-pagination');
  pagination.setAttribute('aria-label', 'Навигация по кейсам');
  if (pageIndex > 0) pagination.append(routeLink('назад', `#case/${id}/${pageIndex}`, 'left'));
  else if (index > 0) pagination.append(routeLink('предыдущий кейс', `#case/${projectOrder[index - 1]}/1`, 'left'));
  if (pageIndex < project.pages.length - 1) pagination.append(routeLink('вперёд', `#case/${id}/${pageIndex + 2}`, 'right'));
  else if (index < projectOrder.length - 1) pagination.append(routeLink('следующий кейс', `#case/${projectOrder[index + 1]}/1`, 'right'));
  else pagination.append(routeLink('все кейсы', '#cases', 'right'));
  copy.append(pagination);
  const gallery = element('div', 'case-gallery');
  const imageLink = element('a', 'case-media-link');
  Object.assign(imageLink, { href: page.image, target: '_blank', rel: 'noreferrer' });
  imageLink.setAttribute('aria-label', 'Открыть изображение в полном размере в новой вкладке');
  const img = element('img', 'project-screen');
  Object.assign(img, { src: page.image, alt: page.alt, width: 960, height: 1080 });
  imageLink.append(img, element('span', 'image-hint', 'Открыть изображение ↗'));
  gallery.append(imageLink);
  const layout = element('div', 'case-layout');
  layout.append(copy, gallery);
  dialog.replaceChildren(layout);
  if (!dialog.open) dialog.showModal();
  document.body.classList.add('case-open');
  dialog.scrollTop = 0;
  document.title = `${project.title}${page.heading ? ' · ' + page.heading : ''} — Яна Дергунова`;
  title.focus({ preventScroll: true });
  const next = project.pages[pageIndex + 1];
  if (next) {
    const preload = new Image();
    preload.src = next.image;
  }
}

function applyRoute() {
  const match = location.hash.match(/^#case\/([a-z]+)\/(\d+)$/);
  const project = match && projects[match[1]];
  const pageIndex = match ? Number(match[2]) - 1 : -1;
  if (project && project.pages[pageIndex]) {
    renderCase(match[1], pageIndex);
    return;
  }
  const wasOpen = dialog.open;
  if (wasOpen) {
    dialog.close();
    document.body.classList.remove('case-open');
  }
  document.title = 'Яна Дергунова — продуктовый дизайнер';
  if (location.hash.startsWith('#case/')) history.replaceState(null, '', '#cases');
  const target = document.getElementById(location.hash.slice(1));
  if (target && sections.includes(target)) target.scrollIntoView({ behavior: 'instant' });
  if (wasOpen) returnCard?.focus({ preventScroll: true });
  updateNavigation();
}

dialog.addEventListener('cancel', (event) => {
  event.preventDefault();
  location.hash = 'cases';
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
