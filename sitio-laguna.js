const menu = document.querySelector('#menu');
const navigation = document.querySelector('#navegacion');

function closeMenu() {
  menu.setAttribute('aria-expanded', 'false');
  navigation.classList.remove('open');
}

menu.addEventListener('click', () => {
  const open = navigation.classList.toggle('open');
  menu.setAttribute('aria-expanded', String(open));
});

navigation.querySelectorAll('a').forEach(link => link.addEventListener('click', closeMenu));
document.addEventListener('keydown', event => {
  if (event.key === 'Escape' && navigation.classList.contains('open')) {
    closeMenu();
    menu.focus();
  }
});

const routes = {
  centro: {
    text: 'Desde el centro, toma la carretera a Vigía Chico hacia la zona de Puerta al Mar.',
    origin: 'Centro, Felipe Carrillo Puerto, Quintana Roo',
    mode: 'driving'
  },
  campus: {
    text: 'Desde el acceso principal del TecNM, sigue el camino hacia Puerta al Mar. La Ruta BiciTec es una propuesta que requiere revisión de seguridad y autorización.',
    origin: 'Instituto Tecnológico Superior de Felipe Carrillo Puerto, Quintana Roo',
    mode: 'bicycling'
  }
};

const routeButtons = Array.from(document.querySelectorAll('[data-route]'));

function showRoute(key) {
  const route = routes[key];
  routeButtons.forEach(button => button.setAttribute('aria-pressed', String(button.dataset.route === key)));
  document.querySelector('#ruta-texto').textContent = route.text;
  const parameters = new URLSearchParams({
    api: '1',
    origin: route.origin,
    destination: '19.57985,-88.00645',
    travelmode: route.mode
  });
  document.querySelector('#ruta-enlace').href = 'https://www.google.com/maps/dir/?' + parameters;
}

routeButtons.forEach(button => button.addEventListener('click', () => showRoute(button.dataset.route)));
showRoute('centro');

const viewer = document.querySelector('#visor');
const photos = Array.from(document.querySelectorAll('[data-photo]'));
let currentPhoto = 0;
let photoTrigger;

function showPhoto(index) {
  currentPhoto = (index + photos.length) % photos.length;
  const photo = photos[currentPhoto];
  const source = photo.querySelector('img');
  const enlarged = viewer.querySelector('img');
  enlarged.src = source.currentSrc || source.src;
  enlarged.alt = source.alt;
  viewer.querySelector('#foto-titulo').textContent = photo.dataset.title;
}

photos.forEach((photo, index) => photo.addEventListener('click', () => {
  photoTrigger = photo;
  showPhoto(index);
  viewer.showModal();
}));

viewer.querySelector('.viewer-close').addEventListener('click', () => viewer.close());
viewer.querySelectorAll('[data-step]').forEach(button => {
  button.addEventListener('click', () => showPhoto(currentPhoto + Number(button.dataset.step)));
});
viewer.addEventListener('click', event => {
  if (event.target === viewer) viewer.close();
});
viewer.addEventListener('keydown', event => {
  if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
    showPhoto(currentPhoto + (event.key === 'ArrowLeft' ? -1 : 1));
  }
});
viewer.addEventListener('close', () => photoTrigger?.focus());

const tabs = Array.from(document.querySelectorAll('[data-tab]'));
function activateTab(selected) {
  for (const tab of tabs) {
    const active = tab === selected;
    tab.setAttribute('aria-selected', String(active));
    tab.tabIndex = active ? 0 : -1;
    document.getElementById(tab.getAttribute('aria-controls')).hidden = !active;
  }
}
tabs.forEach((tab, index) => {
  tab.addEventListener('click', () => activateTab(tab));
  tab.addEventListener('keydown', event => {
    const indexes = { ArrowLeft: (index + tabs.length - 1) % tabs.length, ArrowRight: (index + 1) % tabs.length, Home: 0, End: tabs.length - 1 };
    if (!(event.key in indexes)) return;
    event.preventDefault();
    const next = tabs[indexes[event.key]];
    activateTab(next);
    next.focus();
  });
});

const localCopy = location.protocol === 'file:';
const participationApi = location.hostname === 'julianchi.github.io'
  ? 'https://laguna-del-padre-fcp.workspace-352677.chatgpt.site/api/participacion/'
  : './api/participacion/';
const dateInput = document.querySelector('[name="fecha"]');
dateInput.min = new Intl.DateTimeFormat('en-CA', {
  year: 'numeric', month: '2-digit', day: '2-digit', timeZone: 'America/Cancun'
}).format(new Date());

function saveLocal(kind, draft) {
  const key = 'laguna-del-padre-registros';
  const records = JSON.parse(localStorage.getItem(key) || '[]');
  const folio = kind.slice(0, 3).toUpperCase() + '-' + draft.id.replaceAll('-', '').toUpperCase().slice(0, 10);
  records.push({ kind, folio, datos: draft.data, fecha: new Date().toISOString() });
  localStorage.setItem(key, JSON.stringify(records));
  return folio;
}

document.querySelectorAll('form[data-kind]').forEach(form => {
  let draft;
  const status = form.querySelector('.status');
  const submit = form.querySelector('button[type="submit"]');
  form.addEventListener('input', () => {
    draft = undefined;
    status.hidden = true;
  });

  form.addEventListener('submit', async event => {
    event.preventDefault();
    if (submit.disabled || !form.reportValidity()) return;

    const data = Object.fromEntries(new FormData(form));
    if (Object.values(data).some(value => typeof value === 'string' && value.length > 0 && !value.trim())) {
      status.textContent = 'Completa los campos con información válida.';
      status.classList.add('error');
      status.hidden = false;
      return;
    }

    const kind = form.dataset.kind;
    draft ??= { id: crypto.randomUUID(), data };
    submit.disabled = true;
    status.hidden = true;
    status.classList.remove('error');

    try {
      let folio;
      if (localCopy) {
        folio = saveLocal(kind, draft);
      } else {
        const response = await fetch(participationApi + kind, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(draft)
        });
        const body = await response.json();
        if (!response.ok) throw new Error(body.error || 'El envío no se pudo guardar. Intenta de nuevo.');
        folio = body.folio;
      }
      status.textContent = (localCopy ? 'Guardado en este navegador. Folio ' : 'Registro recibido. Folio ') + folio + '.';
      form.reset();
      draft = undefined;
    } catch (error) {
      status.textContent = localCopy
        ? 'El navegador bloqueó el guardado local. Usa el sitio publicado para registrar tu envío.'
        : (error instanceof SyntaxError || error instanceof TypeError ? 'No se pudo conectar. Revisa tu conexión e intenta de nuevo.' : error.message);
      status.classList.add('error');
    } finally {
      status.hidden = false;
      submit.disabled = false;
    }
  });
});
