const byId = id => document.getElementById(id);
const feed = byId('feed');
const years = byId('years');
const viewer = byId('viewer');
const large = byId('large');
let photos = [];
let current = 0;

function element(tag, className, text) {
  const node = document.createElement(tag);
  node.className = className;
  if (text) node.textContent = text;
  return node;
}

function formatDate(value) {
  if (!value) return '';
  const suffix = value.length === 4 ? '-01-01' : value.length === 7 ? '-01' : '';
  const date = new Date(value + suffix + 'T00:00:00Z');
  if (Number.isNaN(date.getTime())) return value;
  const options = { year: 'numeric', timeZone: 'UTC' };
  if (value.length >= 7) options.month = 'long';
  if (value.length === 10) options.day = 'numeric';
  return date.toLocaleDateString('en-US', options);
}

function showPhoto(index) {
  current = (index + photos.length) % photos.length;
  const { post, photo } = photos[current];
  byId('event-title').textContent = post.title;
  byId('count').textContent = (current + 1) + ' / ' + photos.length;
  byId('caption').textContent = photo.caption || photo.alt || post.title;
  byId('place').textContent = [formatDate(post.date), post.location].filter(Boolean).join(' · ');
  byId('original').href = photo.src;
  large.alt = photo.alt || post.title;
  large.src = photo.preview || photo.src;

  // The overview only downloads previews. Replace the active image once its original loads.
  if (photo.preview) {
    const full = new Image();
    full.onload = () => {
      if (viewer.open && photos[current].photo === photo) large.src = full.src;
    };
    full.src = photo.src;
  }
}

byId('close').onclick = () => viewer.close();
byId('prev').onclick = () => showPhoto(current - 1);
byId('next').onclick = () => showPhoto(current + 1);
viewer.addEventListener('keydown', event => {
  if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
    event.preventDefault();
    showPhoto(current + (event.key === 'ArrowLeft' ? -1 : 1));
  }
});
viewer.addEventListener('click', event => {
  if (event.target !== viewer) return;
  const box = viewer.getBoundingClientRect();
  if (event.clientX < box.left || event.clientX > box.right ||
      event.clientY < box.top || event.clientY > box.bottom) viewer.close();
});
viewer.addEventListener('close', () => large.removeAttribute('src'));

let start = null;
large.addEventListener('touchstart', event => {
  start = event.touches.length === 1 ? event.touches[0] : null;
}, { passive: true });
large.addEventListener('touchend', event => {
  if (!start) return;
  const dx = event.changedTouches[0].clientX - start.clientX;
  const dy = event.changedTouches[0].clientY - start.clientY;
  start = null;
  if (Math.abs(dx) > 45 && Math.abs(dx) > Math.abs(dy) * 1.5) showPhoto(current + (dx < 0 ? 1 : -1));
}, { passive: true });

function album(post) {
  const article = element('article', 'event');
  const header = element('header', 'event-header');
  const meta = [formatDate(post.date), post.city || post.location].filter(Boolean).join(' · ');
  header.append(element('h2', '', post.title), element('p', 'meta', meta));
  const row = element('div', 'photos');
  post.images.forEach(photo => {
    const index = photos.push({ post, photo }) - 1;
    const button = element('button', 'photo');
    button.type = 'button';
    button.setAttribute('aria-haspopup', 'dialog');
    button.style.setProperty('--ratio', photo.width && photo.height ? photo.width / photo.height : 1);
    const img = element('img', '');
    img.loading = index < 3 ? 'eager' : 'lazy';
    img.decoding = 'async';
    img.alt = photo.alt || post.title;
    if (photo.preview) img.addEventListener('error', () => { img.src = photo.src; }, { once: true });
    img.src = photo.preview || photo.src;
    button.append(img);
    button.onclick = () => {
      showPhoto(index);
      viewer.showModal();
    };
    row.append(button);
  });
  article.append(header, row);
  if (post.caption) article.append(element('p', 'story', post.caption));
  return article;
}

function render(posts) {
  const yearOf = post => (post.date || '').slice(0, 4);
  const choices = [...new Set(posts.map(yearOf).filter(Boolean))];
  function filter(year) {
    photos = [];
    const visible = posts.filter(post => !year || yearOf(post) === year);
    feed.replaceChildren(...visible.map(album));
    for (const button of years.children) button.setAttribute('aria-pressed', String(button.value === year));
    byId('prev').hidden = byId('next').hidden = photos.length < 2;
  }
  if (choices.length > 1) {
    for (const year of ['', ...choices]) {
      const button = element('button', '', year || 'All');
      button.type = 'button';
      button.value = year;
      button.onclick = () => filter(year);
      years.append(button);
    }
  }
  filter('');
}

async function loadGallery() {
  const status = byId('status');
  status.textContent = 'Loading photos…';
  try {
    const response = await fetch('posts.json', { cache: 'no-cache' });
    if (!response.ok) throw new Error('HTTP ' + response.status);
    const data = await response.json();
    const posts = data.filter(post => post && post.published !== false &&
      post.title && Array.isArray(post.images) && post.images.length);
    posts.sort((a, b) => String(b.date || '').localeCompare(String(a.date || '')));
    render(posts);
    status.textContent = posts.length ? '' : 'Photographs will be added here soon.';
  } catch (error) {
    console.error('Gallery could not be loaded:', error);
    status.textContent = 'The gallery could not be loaded. Please try again later.';
  }
}
loadGallery();
