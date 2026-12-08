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

const shortRussianWords = new Set('в во на к ко с со у о об обо от до из за под над при по про без для через и а но или либо что чтобы как не ни'.split(' '));

function preventWidowedRussianWords(root) {
  let changed;
  do {
    changed = false;
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    let textNode;
    while ((textNode = walker.nextNode())) {
      if (!textNode.nodeValue.trim() || !textNode.parentElement?.getClientRects().length || textNode.parentElement.closest('script,style,noscript,.design-panel')) continue;
      const source = textNode.nodeValue;
      const expression = /(^|[^\p{L}])([\p{Script=Cyrillic}]+)([ \t]+)([\p{L}\d])/gu;
      const replacements = [];
      let match;
      while ((match = expression.exec(source))) {
        if (!shortRussianWords.has(match[2].toLocaleLowerCase('ru'))) continue;
        const wordStart = match.index + match[1].length;
        const spaceStart = wordStart + match[2].length;
        const nextStart = spaceStart + match[3].length;
        const firstWord = document.createRange();
        firstWord.setStart(textNode, wordStart);
        firstWord.setEnd(textNode, spaceStart);
        const nextWord = document.createRange();
        nextWord.setStart(textNode, nextStart);
        nextWord.setEnd(textNode, nextStart + 1);
        if (nextWord.getBoundingClientRect().top > firstWord.getBoundingClientRect().top + 1) {
          replacements.push({ start: spaceStart, length: match[3].length });
        }
      }
      for (const replacement of replacements.reverse()) {
        textNode.replaceData(replacement.start, replacement.length, '\u00a0');
        changed = true;
      }
    }
  } while (changed);
}

function makeGalleryOpenable(gallery, label) {
  const panels = gallery.querySelectorAll('.design-panel');
  const targets = panels.length ? panels : [gallery];
  targets.forEach(target => {
    target.tabIndex = 0;
    target.setAttribute('role', 'button');
    target.setAttribute('aria-label', `Увеличить изображение: ${label}`);
    target.dataset.imageViewer = '';
    target.dataset.viewerLabel = label;
  });
}

function showImageViewerNotice(message) {
  let notice = document.querySelector('.image-viewer-notice');
  if (!notice) {
    notice = element('div', 'image-viewer-notice');
    notice.setAttribute('role', 'status');
    notice.setAttribute('aria-live', 'polite');
    document.body.append(notice);
  }
  notice.textContent = message;
  notice.classList.add('is-visible');
  clearTimeout(notice.hideTimer);
  notice.hideTimer = setTimeout(() => notice.classList.remove('is-visible'), 5000);
}

function openImageViewer(source, label) {
  const viewer = window.open('', '_blank');
  if (!viewer) {
    showImageViewerNotice('Браузер заблокировал новую вкладку. Разрешите всплывающие окна и попробуйте ещё раз.');
    return;
  }

  try {
    const sourceBounds = source.getBoundingClientRect();
    const width = Math.max(1, sourceBounds.width);
    const height = Math.max(1, sourceBounds.height);
    const viewerDocument = viewer.document;
    viewerDocument.open();
    viewerDocument.write('<!doctype html><html lang="ru"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title></title></head><body></body></html>');
    viewerDocument.close();
    viewer.opener = null;
    viewerDocument.title = `${label} — Яна Дергунова`;

    const base = viewerDocument.createElement('base');
    base.href = new URL('.', location.href).href;
    viewerDocument.head.append(base);
    const stylesheet = viewerDocument.createElement('link');
    stylesheet.rel = 'stylesheet';
    stylesheet.href = new URL('styles.css', location.href).href;
    viewerDocument.head.append(stylesheet);

    const viewerStyles = viewerDocument.createElement('style');
    viewerStyles.textContent = `
      html, body { width: 100%; height: 100%; margin: 0; overflow: hidden; }
      .image-viewer-page { display: flex; flex-direction: column; min-height: 100%; color: #fff; background: #171716; }
      .image-viewer-toolbar { position: relative; z-index: 1; display: flex; flex: 0 0 auto; align-items: center; justify-content: center; gap: 8px; min-height: 64px; padding: 8px 16px; background: #242423; }
      .image-viewer-title { position: absolute; left: 20px; max-width: 35vw; overflow: hidden; color: #fff; font-size: 14px; text-overflow: ellipsis; white-space: nowrap; }
      .image-viewer-toolbar button { min-width: 44px; min-height: 44px; padding: 8px 12px; border: 1px solid #5b5b59; border-radius: 8px; color: #fff; background: #333332; font: inherit; cursor: pointer; }
      .image-viewer-toolbar button:hover { background: #454544; }
      .image-viewer-toolbar button:focus-visible { outline: 2px solid #fff; outline-offset: 2px; }
      .image-viewer-scale { min-width: 54px !important; }
      .image-viewer-stage { flex: 1; min-height: 0; overflow: auto; overscroll-behavior: contain; }
      .image-viewer-canvas { position: relative; margin: 16px auto; }
      .image-viewer-artwork { position: absolute; top: 50%; left: 50%; max-width: none !important; margin: 0 !important; transform-origin: center; pointer-events: none; }
      .image-viewer-artwork img { max-width: none; }
      @media (max-width: 680px) {
        .image-viewer-toolbar { justify-content: flex-end; gap: 4px; padding: 8px; }
        .image-viewer-title { left: 8px; max-width: 28vw; font-size: 12px; }
        .image-viewer-toolbar button { min-width: 40px; min-height: 40px; padding: 6px 8px; }
      }
    `;
    viewerDocument.head.append(viewerStyles);
    viewerDocument.body.className = 'image-viewer-page';

    const toolbar = viewerDocument.createElement('header');
    toolbar.className = 'image-viewer-toolbar';
    const title = viewerDocument.createElement('span');
    title.className = 'image-viewer-title';
    title.textContent = label;
    toolbar.append(title);
    const stage = viewerDocument.createElement('main');
    stage.className = 'image-viewer-stage';
    stage.setAttribute('aria-label', 'Увеличенное изображение');
    const canvas = viewerDocument.createElement('div');
    canvas.className = 'image-viewer-canvas';
    const artwork = viewerDocument.importNode(source, true);
    artwork.classList.add('image-viewer-artwork');
    artwork.removeAttribute('role');
    artwork.removeAttribute('tabindex');
    artwork.removeAttribute('data-image-viewer');
    artwork.style.width = `${width}px`;
    artwork.style.height = `${height}px`;
    artwork.querySelectorAll('a').forEach(link => {
      link.removeAttribute('href');
      link.removeAttribute('target');
    });
    artwork.querySelectorAll('[data-image-viewer]').forEach(target => {
      target.removeAttribute('role');
      target.removeAttribute('tabindex');
      target.removeAttribute('data-image-viewer');
      target.removeAttribute('aria-label');
    });
    artwork.querySelectorAll('.image-hint').forEach(hint => hint.remove());
    const accessibleArtwork = viewerDocument.createElement('div');
    accessibleArtwork.setAttribute('role', 'img');
    accessibleArtwork.setAttribute('aria-label', `Увеличенное изображение: ${label}`);
    accessibleArtwork.append(artwork);
    canvas.append(accessibleArtwork);
    stage.append(canvas);
    viewerDocument.body.append(toolbar, stage);

    let scale = 1;
    let fitScale = 1;
    const scaleLabel = viewerDocument.createElement('span');
    scaleLabel.className = 'image-viewer-scale';
    scaleLabel.setAttribute('aria-live', 'polite');
    const updateScale = nextScale => {
      scale = Math.min(5, Math.max(.1, nextScale));
      canvas.style.width = `${width * scale + 32}px`;
      canvas.style.height = `${height * scale + 32}px`;
      artwork.style.transform = `translate(-50%, -50%) scale(${scale})`;
      scaleLabel.textContent = `${Math.round(scale * 100)}%`;
    };
    const addButton = (text, accessibleName, onClick) => {
      const button = viewerDocument.createElement('button');
      button.type = 'button';
      button.textContent = text;
      button.setAttribute('aria-label', accessibleName);
      button.addEventListener('click', onClick);
      toolbar.append(button);
      return button;
    };
    addButton('−', 'Уменьшить', () => updateScale(scale / 1.25));
    toolbar.append(scaleLabel);
    addButton('+', 'Увеличить', () => updateScale(scale * 1.25));
    addButton('Вписать', 'Вписать изображение в окно', () => updateScale(fitScale));
    addButton('1:1', 'Показать изображение в масштабе 1 к 1', () => updateScale(1));
    addButton('Закрыть', 'Закрыть вкладку с изображением', () => viewer.close());

    const fitArtwork = () => {
      fitScale = Math.min(1, (stage.clientWidth - 48) / width, (stage.clientHeight - 48) / height);
      updateScale(fitScale);
    };
    stylesheet.addEventListener('load', () => viewer.requestAnimationFrame(fitArtwork), { once: true });
    viewer.addEventListener('resize', fitArtwork);
    stage.addEventListener('wheel', event => {
      if (!event.ctrlKey) return;
      event.preventDefault();
      updateScale(scale * (event.deltaY < 0 ? 1.1 : 1 / 1.1));
    }, { passive: false });
    viewerDocument.addEventListener('keydown', event => {
      if (event.key === '+' || event.key === '=') updateScale(scale * 1.25);
      else if (event.key === '-') updateScale(scale / 1.25);
      else if (event.key === '0') updateScale(fitScale);
      else if (event.key === '1') updateScale(1);
      else if (event.key === 'Escape') viewer.close();
    });
    viewer.requestAnimationFrame(fitArtwork);
  } catch (error) {
    console.error('Could not open the project image viewer:', error);
    viewer.close();
    showImageViewerNotice('Не удалось открыть изображение. Закройте вкладку и попробуйте ещё раз.');
  }
}

function makeImageViewerTrigger(target, label) {
  target.tabIndex = 0;
  target.setAttribute('role', 'button');
  target.setAttribute('aria-label', `Увеличить изображение: ${label}`);
  target.dataset.imageViewer = '';
  target.dataset.viewerLabel = label;
}

dialog.addEventListener('click', event => {
  const trigger = event.target.closest('[data-image-viewer]');
  if (!trigger || !dialog.contains(trigger)) return;
  openImageViewer(trigger, trigger.dataset.viewerLabel || trigger.getAttribute('aria-label'));
});

dialog.addEventListener('keydown', event => {
  if (event.key !== 'Enter' && event.key !== ' ') return;
  const trigger = event.target.closest('[data-image-viewer]');
  if (!trigger || !dialog.contains(trigger) || event.target !== trigger) return;
  event.preventDefault();
  openImageViewer(trigger, trigger.dataset.viewerLabel || trigger.getAttribute('aria-label'));
});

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
  if (project.logo || project.logoParts) {
    const logo = project.logoParts ? element('span', 'case-logo magnit-logo') : element('img', 'case-logo');
    if (project.logoParts) {
      logo.setAttribute('role', 'img');
      logo.setAttribute('aria-label', project.title);
      logo.style.width = project.logoWidth + 'px';
      logo.style.height = project.logoHeight + 'px';
      for (const [index, part] of project.logoParts.entries()) {
        const image = element('img', index === 0 ? 'magnit-logo-mark' : 'magnit-logo-word');
        Object.assign(image, { src: `assets/figma/${part}`, alt: '', width: index === 0 ? 13 : 53, height: index === 0 ? 13 : 9 });
        logo.append(image);
      }
    } else {
      Object.assign(logo, { src: `assets/figma/${project.logo}`, alt: '', width: project.logoWidth, height: project.logoHeight });
    }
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
    const imageLink = element('div', 'project-extra-image-link');
    makeImageViewerTrigger(imageLink, `${project.title} — айдентика`);
    const illustration = element('img', 'project-extra-image');
    Object.assign(illustration, { src: page.extraImage, alt: project.title + ' — айдентика', loading: 'lazy' });
    imageLink.append(illustration);
    body.append(imageLink);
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
    makeGalleryOpenable(gallery, page.alt || project.title);
    if (project.group === 'more') gallery.querySelectorAll('.design-panel').forEach(panel => { panel.dataset.trimVertical = 'true'; });
  } else {
  const imageLink = element('div', 'case-media-link');
  makeImageViewerTrigger(imageLink, page.alt || project.title);
  imageLink.dataset.viewerLabel = page.alt || project.title;
  const img = element('img', 'project-screen');
  Object.assign(img, { src: page.readingImage || page.image, alt: page.alt, width: page.readingWidth || 960, height: page.readingHeight || 1080, loading: chapterIndex > 0 ? 'lazy' : 'eager', decoding: 'async' });
  imageLink.append(img);
  imageLink.append(element('span', 'image-hint', 'Увеличить изображение'));
  gallery.append(imageLink);
  }
  chapter.append(gallery);
  article.append(chapter);
  });
  if (project.footerLinks?.length) {
    const footer = element('div', 'project-footer-links');
    project.footerLinks.forEach(link => {
      const anchor = element('a', 'project-external-link case-link', link.label);
      Object.assign(anchor, { href: link.href, target: '_blank', rel: 'noopener noreferrer' });
      footer.append(anchor);
    });
    article.append(footer);
  }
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
      if (!contentRect.width) continue;
      target.style.setProperty('--art-scale', contentRect.width / Number(target.dataset.designWidth));
      if (target.dataset.trimVertical === 'true' && target.dataset.trimmed !== 'true') trimArtworkVertically(target);
    }
  });
  dialog.querySelectorAll('.design-panel').forEach(panel => artworkObserver.observe(panel));
  if (!dialog.open) dialog.showModal();
  requestAnimationFrame(() => preventWidowedRussianWords(dialog));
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

function trimArtworkVertically(panel) {
  const designWidth = Number(panel.dataset.designWidth);
  const designHeight = Number(panel.dataset.designHeight || 1080);
  const scale = panel.clientWidth / designWidth;
  const inner = panel.querySelector('.design-panel-inner');
  if (!inner || !scale) return;
  const innerRect = inner.getBoundingClientRect();
  let top = designHeight;
  let bottom = 0;
  const candidates = [...inner.querySelectorAll('img,p,li,[style*="background"],[style*="border-width"]')];
  for (const candidate of candidates) {
    let rect = candidate.getBoundingClientRect();
    for (let ancestor = candidate.parentElement; ancestor && ancestor !== inner; ancestor = ancestor.parentElement) {
      const overflow = getComputedStyle(ancestor).overflow;
      if (overflow === 'hidden' || overflow === 'clip') {
        const clip = ancestor.getBoundingClientRect();
        rect = {
          top: Math.max(rect.top, clip.top),
          bottom: Math.min(rect.bottom, clip.bottom)
        };
      }
    }
    if (rect.bottom <= rect.top) continue;
    if (candidate.matches('[style*="background"],[style*="border-width"]')) {
      const box = candidate.getBoundingClientRect();
      if (box.width >= designWidth * scale * .95 && box.height >= designHeight * scale * .95) continue;
    }
    top = Math.min(top, (rect.top - innerRect.top) / scale);
    bottom = Math.max(bottom, (rect.bottom - innerRect.top) / scale);
  }
  if (bottom <= top) return;
  const margin = 32;
  top = Math.max(0, top - margin);
  bottom = Math.min(designHeight, bottom + margin);
  inner.style.top = `${-top}px`;
  panel.style.aspectRatio = `${designWidth} / ${bottom - top}`;
  panel.dataset.trimmed = 'true';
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
  const current = sections.filter(section => section.getBoundingClientRect().top <= readingLine).at(-1) || sections[0];
  navLinks.forEach(link => {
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

window.addEventListener('resize', () => {
  requestAnimationFrame(() => preventWidowedRussianWords(document.body));
});
applyRoute();
document.fonts.ready.then(() => preventWidowedRussianWords(document.body));
