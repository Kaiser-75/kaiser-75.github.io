const feed = document.getElementById('feed');
const status = document.getElementById('status');
const viewer = document.getElementById('viewer');
const viewerImage = document.getElementById('viewer-image');
const viewerCaption = document.getElementById('viewer-caption');
const viewerCount = document.getElementById('viewer-count');
const viewerPrev = document.getElementById('viewer-prev');
const viewerNext = document.getElementById('viewer-next');
const viewerClose = document.getElementById('viewer-close');
const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
let activePost = null;
let viewerIndex = 0;
let opener = null;

function createElement(tag, className, content) {
  const element = document.createElement(tag);
  if (className) element.className = className;
  if (content !== undefined) element.textContent = content;
  return element;
}

function createButton(className, label, content) {
  const button = createElement('button', className, content);
  button.type = 'button';
  button.setAttribute('aria-label', label);
  return button;
}

function formatDate(value) {
  if (!value) return '';
  const date = new Date(value + (value.length === 4 ? '-01-01' : value.length === 7 ? '-01' : '') + 'T00:00:00Z');
  if (Number.isNaN(date.getTime())) return value;
  const options = { year: 'numeric', timeZone: 'UTC' };
  if (value.length >= 7) options.month = 'long';
  if (value.length === 10) options.day = 'numeric';
  return new Intl.DateTimeFormat('en-US', options).format(date);
}

function updateViewer() {
  const photo = activePost.images[viewerIndex];
  viewerImage.src = photo.src;
  viewerImage.alt = photo.alt || activePost.title;
  viewerCaption.textContent = photo.caption || '';
  viewerCaption.hidden = !photo.caption;
  viewerCount.textContent = `${viewerIndex + 1} / ${activePost.images.length}`;
  viewerPrev.disabled = viewerIndex === 0;
  viewerNext.disabled = viewerIndex === activePost.images.length - 1;
}

function moveViewer(offset) {
  if (!activePost) return;
  const index = viewerIndex + offset;
  if (index < 0 || index >= activePost.images.length) return;
  viewerIndex = index;
  updateViewer();
}

function openViewer(post, index, button) {
  activePost = post;
  viewerIndex = index;
  opener = button;
  updateViewer();
  viewer.showModal();
  viewerClose.focus();
}

viewerClose.addEventListener('click', () => viewer.close());
viewerPrev.addEventListener('click', () => moveViewer(-1));
viewerNext.addEventListener('click', () => moveViewer(1));
viewer.addEventListener('click', event => {
  if (event.target === viewer) {
    const bounds = viewer.getBoundingClientRect();
    if (event.clientX < bounds.left || event.clientX > bounds.right || event.clientY < bounds.top || event.clientY > bounds.bottom) viewer.close();
  }
});
viewer.addEventListener('keydown', event => {
  if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
    event.preventDefault();
    moveViewer(event.key === 'ArrowLeft' ? -1 : 1);
  }
});
viewer.addEventListener('close', () => {
  if (opener) opener.focus({ preventScroll: true });
  activePost = null;
  opener = null;
  viewerImage.removeAttribute('src');
});

function renderPost(post) {
  const article = createElement('article', 'post');
  const header = createElement('header', 'post-header');
  header.append(createElement('h2', '', post.title));
  const meta = [formatDate(post.date), post.location].filter(Boolean).join(' · ');
  if (meta) header.append(createElement('p', 'post-meta', meta));
  const photoArea = createElement('div', 'photo-area');
  const track = createElement('div', 'photo-track');
  track.setAttribute('aria-label', `Photographs from ${post.title}`);
  const body = createElement('div', 'post-body');
  const photoCaption = createElement('p', 'photo-caption');
  const dots = createElement('div', 'dots');
  const previous = createButton('arrow arrow-prev', 'Previous photograph', '‹');
  const next = createButton('arrow arrow-next', 'Next photograph', '›');
  const count = createElement('span', 'photo-count');
  count.setAttribute('aria-live', 'polite');
  const dotButtons = [];
  let currentIndex = 0;

  function updateIndex(index) {
    currentIndex = index;
    count.textContent = `${index + 1} / ${post.images.length}`;
    previous.disabled = index === 0;
    next.disabled = index === post.images.length - 1;
    photoCaption.textContent = post.images[index].caption || '';
    photoCaption.hidden = !post.images[index].caption;
    dotButtons.forEach((button, position) => button.setAttribute('aria-current', String(position === index)));
  }

  function goTo(index) {
    if (index < 0 || index >= post.images.length) return;
    track.scrollTo({ left: index * track.clientWidth, behavior: reducedMotion.matches ? 'instant' : 'smooth' });
  }

  post.images.forEach((photo, index) => {
    const figure = createElement('figure', 'photo');
    const button = createButton('photo-button', `Open photograph ${index + 1} of ${post.images.length}`);
    const image = createElement('img');
    image.src = photo.src;
    image.alt = photo.alt || post.title;
    image.loading = 'lazy';
    image.decoding = 'async';
    button.append(image);
    button.addEventListener('click', () => openViewer(post, index, button));
    figure.append(button);
    track.append(figure);
    const dot = createButton('dot', `Show photograph ${index + 1}`);
    dot.addEventListener('click', () => goTo(index));
    dotButtons.push(dot);
    dots.append(dot);
  });

  photoArea.append(track);
  if (post.images.length > 1) {
    photoArea.append(previous, next, count);
    body.append(dots);
    previous.addEventListener('click', () => goTo(currentIndex - 1));
    next.addEventListener('click', () => goTo(currentIndex + 1));
    track.addEventListener('scroll', () => {
      if (!track.clientWidth) return;
      const index = Math.max(0, Math.min(post.images.length - 1, Math.round(track.scrollLeft / track.clientWidth)));
      if (index !== currentIndex) updateIndex(index);
    }, { passive: true });
    track.addEventListener('keydown', event => {
      if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
        event.preventDefault();
        goTo(currentIndex + (event.key === 'ArrowLeft' ? -1 : 1));
      }
    });
  }
  body.append(photoCaption);
  if (post.caption) body.append(createElement('p', 'post-caption', post.caption));
  updateIndex(0);
  article.append(header, photoArea, body);
  return article;
}

async function loadGallery() {
  try {
    const response = await fetch('posts.json', { cache: 'no-cache' });
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    const data = await response.json();
    if (!Array.isArray(data)) throw new Error('Expected a list of posts');
    const posts = data.filter(post => post && post.published !== false && typeof post.title === 'string' && Array.isArray(post.images) && post.images.length > 0);
    posts.sort((a, b) => String(b.date || '').localeCompare(String(a.date || '')));
    if (!posts.length) {
      status.textContent = 'Photographs will be added here soon.';
      return;
    }
    feed.append(...posts.map(renderPost));
    status.hidden = true;
  } catch (error) {
    console.error('Gallery could not be loaded:', error);
    status.textContent = 'The gallery could not be loaded. Please try again later.';
  }
}

loadGallery();
