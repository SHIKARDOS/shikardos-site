(() => {
  const mapElement = document.querySelector('#world-map');
  const form = document.querySelector('[data-world-search]');
  if (!mapElement || !form) return;

  const isEnglish = String(document.documentElement.lang || '').toLowerCase().startsWith('en');
  const locale = isEnglish ? 'en' : 'ru';
  const t = (ru, en) => (isEnglish ? en : ru);

  const apiHosts = [
    'https://de1.api.radio-browser.info',
    'https://de2.api.radio-browser.info',
    'https://nl1.api.radio-browser.info',
  ];
  const curatedCatalogPaths = [
    'assets/data/global-verified-browser.json?v=20260720-3',
    'assets/data/russia-verified.json?v=20260720-3',
    'assets/data/flac-verified-browser.json?v=20260720-3',
  ];
  const mapStyle = {
    version: 8,
    name: 'SHIKARDOS Satellite Globe',
    projection: { type: 'globe' },
    glyphs: 'https://demotiles.maplibre.org/font/{fontstack}/{range}.pbf',
    sources: {
      satellite: {
        type: 'raster',
        tiles: ['https://tiles.maps.eox.at/wmts/1.0.0/s2cloudless-2020_3857/default/g/{z}/{y}/{x}.jpg'],
        tileSize: 256,
        maxzoom: 14,
        attribution: 'Sentinel-2 cloudless — EOX IT Services GmbH',
      },
      geography: {
        type: 'vector',
        url: 'https://demotiles.maplibre.org/tiles/tiles.json',
        attribution: 'Geographic boundaries — MapLibre demo tiles',
      },
    },
    sky: {
      'atmosphere-blend': ['interpolate', ['linear'], ['zoom'], 0, 1, 5, 0.92, 8, 0],
    },
    layers: [
      {
        id: 'space',
        type: 'background',
        paint: { 'background-color': '#010307' },
      },
      {
        id: 'earth-satellite',
        type: 'raster',
        source: 'satellite',
        paint: {
          'raster-saturation': 0.12,
          'raster-contrast': 0.16,
          'raster-brightness-min': 0.03,
          'raster-brightness-max': 0.98,
          'raster-fade-duration': 260,
        },
      },
      {
        id: 'country-borders',
        type: 'line',
        source: 'geography',
        'source-layer': 'countries',
        paint: {
          'line-color': 'rgba(240, 190, 70, 0.9)',
          'line-width': ['interpolate', ['linear'], ['zoom'], 0, 0.55, 3, 0.9, 7, 1.6],
          'line-opacity': ['interpolate', ['linear'], ['zoom'], 0, 0.72, 5, 0.9],
        },
      },
      {
        id: 'russia-label',
        type: 'symbol',
        source: 'geography',
        'source-layer': 'centroids',
        filter: ['any', ['==', ['get', 'ADM0_A3'], 'RUS'], ['==', ['get', 'NAME'], 'Russia']],
        layout: {
          'text-field': 'RUSSIA',
          'text-font': ['Open Sans Semibold'],
          'text-size': ['interpolate', ['linear'], ['zoom'], 0, 10, 3, 14, 6, 18],
          'text-letter-spacing': 0,
          'text-allow-overlap': true,
        },
        paint: {
          'text-color': '#f5f4ed',
          'text-halo-color': 'rgba(1, 3, 7, 0.98)',
          'text-halo-width': 1.6,
          'text-halo-blur': 0.35,
        },
      },
      {
        id: 'country-labels',
        type: 'symbol',
        source: 'geography',
        'source-layer': 'centroids',
        filter: ['all', ['!=', ['get', 'ADM0_A3'], 'RUS'], ['!=', ['get', 'NAME'], 'Russia']],
        minzoom: 1.1,
        layout: {
          'text-field': [
            'case',
            ['any', ['==', ['get', 'ADM0_A3'], 'RUS'], ['==', ['get', 'NAME'], 'Russia']], 'RUSSIA',
            isEnglish ? ['get', 'NAME'] : ['coalesce', ['get', 'NAME_RU'], ['get', 'NAME']],
          ],
          'text-font': ['Open Sans Semibold'],
          'text-size': ['interpolate', ['linear'], ['zoom'], 1, 9, 3, 11, 6, 15],
          'text-max-width': 9,
          'text-letter-spacing': 0,
        },
        paint: {
          'text-color': '#f5f4ed',
          'text-halo-color': 'rgba(1, 3, 7, 0.96)',
          'text-halo-width': 1.35,
          'text-halo-blur': 0.35,
        },
      },
    ],
  };
  const regionNames = typeof Intl.DisplayNames === 'function'
    ? new Intl.DisplayNames([locale], { type: 'region' })
    : null;
  const elements = {
    query: form.elements.query,
    country: document.querySelector('[data-country-filter]'),
    genre: document.querySelector('[data-genre-filter]'),
    codec: document.querySelector('[data-codec-filter]'),
    results: document.querySelector('[data-world-results]'),
    closeResults: document.querySelector('[data-close-results]'),
    list: document.querySelector('[data-station-list]'),
    status: document.querySelector('[data-world-status]'),
    resultCount: document.querySelector('[data-result-count]'),
    resultContext: document.querySelector('[data-result-context]'),
    geolocate: document.querySelector('[data-geolocate]'),
    random: document.querySelector('[data-random-station]'),
    player: document.querySelector('[data-world-player]'),
    audio: document.querySelector('[data-world-audio]'),
    playerToggle: document.querySelector('[data-player-toggle]'),
    playerFavorite: document.querySelector('[data-player-favorite]'),
    playerName: document.querySelector('[data-player-name]'),
    playerCountry: document.querySelector('[data-player-country]'),
    playerMeta: document.querySelector('[data-player-meta]'),
    playerMessage: document.querySelector('[data-player-message]'),
    capture: document.querySelector('[data-world-capture]'),
    captureTitle: document.querySelector('[data-capture-title]'),
    mapCount: document.querySelector('[data-map-count]'),
    artistButton: document.querySelector('[data-artist-stations]'),
  };
  // Станции одного исполнителя живут в ТОМ ЖЕ списке и том же проигрывателе,
  // что и весь глобус: пункт «Один исполнитель» в жанрах (Юрий, 15.09.2026:
  // «зачем разный интерфейс и разный функционал в одном приложении?»).
  const artistTag = '__artist';
  // «Любимые» — станции с сердечком, тем же списком (Юрий, 15.09.2026: «где
  // рубрика любимые? нажимаешь на сердечко — ничего не происходит»).
  const favoritesTag = '__favorites';
  const initialParameters = new URLSearchParams(window.location.search);
  const requestedCodec = String(initialParameters.get('codec') || '').toUpperCase();
  const requestedView = initialParameters.get('view') === 'list' ? 'list' : 'globe';
  const shouldStartAtGelendzhik = requestedView === 'globe' && !requestedCodec;
  const gelendzhikCenter = [38.0767, 44.5613];
  if (['FLAC', 'AAC', 'MP3'].includes(requestedCodec)) elements.codec.value = requestedCodec;

  const state = {
    stations: [],
    current: null,
    map: null,
    mapReady: false,
    requestId: 0,
    hostOffset: 0,
    catalog: [],
    catalogPromise: null,
    playAttemptId: 0,
    playbackWatchdog: 0,
    failedStationUrls: new Set(JSON.parse(sessionStorage.getItem('shikardos_world_radio_failed') || '[]')),
    favorites: new Set(JSON.parse(localStorage.getItem('shikardos_world_radio_favorites') || '[]')),
    // Сама станция целиком: по одному номеру список любимых не показать.
    favoriteStations: (() => {
      try {
        return JSON.parse(localStorage.getItem('shikardos_world_radio_favorite_stations') || '{}') || {};
      } catch (_) {
        return {};
      }
    })(),
    visibleStationCount: window.matchMedia('(max-width: 620px)').matches ? 20 : 60,
    captureArmed: false,
    captureTimer: 0,
    captureToken: 0,
    gelendzhikStarted: false,
    waitingForPlaybackGesture: false,
  };

  const maximumVerificationAge = 72 * 60 * 60 * 1000;
  const browserCodecs = new Set(['MP3', 'AAC', 'AAC+', 'OGG', 'OPUS', 'FLAC']);

  function refreshIcons() {
    if (window.lucide) window.lucide.createIcons();
  }

  function setStatus(message) {
    elements.status.textContent = message;
  }

  function setCaptureState(mode, title, detail) {
    if (!elements.capture) return;
    elements.capture.dataset.state = mode;
    elements.captureTitle.textContent = title;
    if (detail) elements.mapCount.textContent = detail;
  }

  function countryName(country) {
    const code = String(country.iso_3166_1 || '').trim().toUpperCase();
    if (!code || code === 'XX') return '';
    try {
      return regionNames?.of(code) || String(country.name || '').trim();
    } catch (_) {
      return String(country.name || '').trim();
    }
  }

  function stationId(station) {
    return station.stationuuid || station.url_resolved || station.url || station.name;
  }

  function stationUrl(station) {
    return station.url_resolved || station.url || '';
  }

  function repairMojibake(value) {
    const text = String(value || '');
    if (!/[ÃÂâ]/.test(text)) return text;
    try {
      const bytes = Uint8Array.from(text, (character) => character.charCodeAt(0));
      const repaired = new TextDecoder('utf-8', { fatal: true }).decode(bytes);
      return repaired.includes('\uFFFD') ? text : repaired;
    } catch (_) {
      return text;
    }
  }

  function normalizeStation(station) {
    const latitude = station.geo_lat === null || station.geo_lat === ''
      ? Number.NaN
      : Number(station.geo_lat);
    const longitude = station.geo_long === null || station.geo_long === ''
      ? Number.NaN
      : Number(station.geo_long);
    return {
      stationuuid: station.stationuuid || '',
      name: repairMojibake(station.name || 'Без названия').trim(),
      country: String(station.country || '').trim(),
      countrycode: String(station.countrycode || '').trim().toUpperCase(),
      state: String(station.state || '').trim(),
      tags: Array.isArray(station.tags) ? station.tags.join(',') : String(station.tags || '').trim(),
      genre: String(station.genre || '').trim(),
      codec: String(station.codec || '').trim().toUpperCase(),
      bitrate: Number(station.bitrate) || 0,
      bit_depth: Number(station.bit_depth) || 0,
      sample_rate_hz: Number(station.sample_rate_hz) || 0,
      channels: Number(station.channels) || 0,
      geo_lat: latitude,
      geo_long: longitude,
      favicon: String(station.favicon || '').trim(),
      url: String(station.url || '').trim(),
      url_resolved: String(station.url_resolved || station.url || '').trim(),
      clickcount: Number(station.clickcount) || 0,
      hls: Number(station.hls) || 0,
      lastcheckok: Number(station.lastcheckok) || 0,
      lastcheckoktime: String(station.lastcheckoktime_iso8601 || station.lastchecktime_iso8601 || '').trim(),
      verified_at: String(station.verified_at || '').trim(),
      checks_passed: Number(station.checks_passed) || 0,
      ssl_error: Number(station.ssl_error) || 0,
    };
  }

  function hasCoordinates(station) {
    return Number.isFinite(station.geo_lat) && Number.isFinite(station.geo_long) && Math.abs(station.geo_lat) <= 90 && Math.abs(station.geo_long) <= 180;
  }

  function isBrowserCompatible(station) {
    const url = stationUrl(station).toLowerCase();
    return url.startsWith('https://') && !/\.(m3u8?|pls|asx)(?:$|[?#])/i.test(url) && browserCodecs.has(station.codec);
  }

  function wasRecentlyVerified(station) {
    const checkedAt = Date.parse(station.lastcheckoktime);
    return station.lastcheckok === 1 && station.ssl_error === 0 && station.hls === 0 && Number.isFinite(checkedAt) && Date.now() - checkedAt <= maximumVerificationAge;
  }

  function rememberFailedStation(station) {
    const url = stationUrl(station);
    if (!url || state.failedStationUrls.has(url)) return;
    state.failedStationUrls.add(url);
    sessionStorage.setItem('shikardos_world_radio_failed', JSON.stringify([...state.failedStationUrls]));
    state.stations = state.stations.filter((item) => stationUrl(item) !== url);
    elements.resultCount.textContent = t(`${state.stations.length} найдено`, `${state.stations.length} found`);
    renderStationList();
    updateMapStations();
  }

  function clearPlaybackWatchdog() {
    window.clearTimeout(state.playbackWatchdog);
    state.playbackWatchdog = 0;
  }

  function startPlaybackWatchdog(station) {
    clearPlaybackWatchdog();
    state.playbackWatchdog = window.setTimeout(() => {
      if (state.current !== station || elements.audio.paused) return;
      elements.audio.pause();
      rememberFailedStation(station);
      elements.playerMessage.textContent = t('Поток не ответил и удалён из текущей выдачи', 'The stream did not respond and was removed from the results');
      setPlayerIcon('play');
    }, 15000);
  }

  async function apiFetch(path, params = {}) {
    const query = new URLSearchParams(params);
    let lastError;
    for (let index = 0; index < apiHosts.length; index += 1) {
      const host = apiHosts[(state.hostOffset + index) % apiHosts.length];
      try {
        const response = await fetch(`${host}${path}?${query}`, { headers: { Accept: 'application/json' } });
        if (!response.ok) throw new Error(`HTTP ${response.status}`);
        state.hostOffset = (state.hostOffset + index) % apiHosts.length;
        return await response.json();
      } catch (error) {
        lastError = error;
      }
    }
    throw lastError || new Error(t('Каталог временно недоступен', 'The catalog is temporarily unavailable'));
  }

  async function loadCuratedCatalog() {
    if (state.catalogPromise) return state.catalogPromise;
    state.catalogPromise = Promise.allSettled(curatedCatalogPaths.map(async (path) => {
      const response = await fetch(path, { headers: { Accept: 'application/json' }, cache: 'no-cache' });
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      const payload = await response.json();
      return Array.isArray(payload) ? payload : payload.stations || [];
    })).then((results) => {
      const seen = new Set();
      state.catalog = results
        .filter((result) => result.status === 'fulfilled')
        .flatMap((result) => result.value)
        .map(normalizeStation)
        .filter((station) => {
          const url = stationUrl(station);
          if (!station.name || station.name === 'Без названия' || !url || seen.has(url) || !isBrowserCompatible(station)) return false;
          seen.add(url);
          return true;
        });
      return state.catalog;
    });
    return state.catalogPromise;
  }

  async function loadArtistStations() {
    if (state.artistPromise) return state.artistPromise;
    state.artistPromise = fetch('named-stations.json', { headers: { Accept: 'application/json' }, cache: 'no-cache' })
      .then((response) => {
        if (!response.ok) throw new Error(`HTTP ${response.status}`);
        return response.json();
      })
      .then((payload) => {
        const all = Array.isArray(payload.stations) ? payload.stations : [];
        const playable = all.filter((item) => item.browser && item.url);
        // Станции без https браузер со страницы https не пустит — не прячем
        // их молча, а называем число в пояснении.
        state.artistAppOnly = all.length - playable.length;
        return playable.map((item) => {
          const station = normalizeStation({
            name: item.artist,
            tags: item.name,
            codec: item.codec,
            bitrate: item.kbps,
            url: item.url,
            countrycode: item.area === 'russia' ? 'RU' : '',
          });
          station.placeLabel = t('Один исполнитель', 'Single artist');
          station.external = true;
          return station;
        });
      })
      .catch((error) => {
        state.artistPromise = null;
        throw error;
      });
    return state.artistPromise;
  }

  function currentQuery() {
    return {
      query: elements.query.value.trim(),
      countrycode: elements.country.value,
      tag: elements.genre.value,
      codec: elements.codec.value,
    };
  }

  async function loadCountries() {
    try {
      const catalog = await loadCuratedCatalog();
      const counts = catalog.reduce((result, station) => {
        if (station.countrycode) result.set(station.countrycode, (result.get(station.countrycode) || 0) + 1);
        return result;
      }, new Map());
      [...counts.entries()]
        .map(([iso_3166_1, stationcount]) => ({ iso_3166_1, stationcount, displayName: countryName({ iso_3166_1 }) }))
        .filter((country) => country.displayName)
        .sort((a, b) => a.displayName.localeCompare(b.displayName, locale))
        .forEach((country) => {
          const option = document.createElement('option');
          option.value = country.iso_3166_1;
          option.textContent = `${country.displayName} · ${country.stationcount}`;
          elements.country.append(option);
        });
    } catch (_) {
      // The station search remains fully usable without the country selector.
    }
  }

  function queryLabel(filters) {
    const parts = [];
    if (filters.query) parts.push(t(`«${filters.query}»`, `“${filters.query}”`));
    if (filters.countrycode) parts.push(elements.country.selectedOptions[0]?.textContent.split(' · ')[0]);
    if (filters.tag) parts.push(elements.genre.selectedOptions[0]?.textContent);
    if (filters.codec) parts.push(filters.codec);
    return parts.filter(Boolean).join(' · ') || t('Недавно проверенные станции мира', 'Recently verified stations of the world');
  }

  async function loadStations({ openResults = false } = {}) {
    const requestId = ++state.requestId;
    const filters = currentQuery();
    setStatus(t('Ищем работающие эфиры…', 'Looking for live streams…'));
    elements.resultContext.textContent = queryLabel(filters);
    if (openResults) elements.results.classList.add('is-open');

    try {
      const artistMode = filters.tag === artistTag;
      const favoritesMode = filters.tag === favoritesTag;
      const rawStations = favoritesMode
        ? Object.values(state.favoriteStations)
        : artistMode ? await loadArtistStations() : await loadCuratedCatalog();
      if (requestId !== state.requestId) return;
      const seen = new Set();
      state.stations = rawStations
        .filter((station) => {
          const haystack = `${station.name} ${station.country} ${station.state} ${station.tags} ${station.genre}`.toLocaleLowerCase(locale);
          const matchesQuery = !filters.query || haystack.includes(filters.query.toLocaleLowerCase(locale));
          const matchesCountry = !filters.countrycode || station.countrycode === filters.countrycode;
          const matchesTag = !filters.tag || artistMode || favoritesMode || haystack.includes(filters.tag.toLocaleLowerCase(locale));
          const matchesCodec = !filters.codec || station.codec === filters.codec;
          const url = stationUrl(station);
          if (!matchesQuery || !matchesCountry || !matchesTag || !matchesCodec || state.failedStationUrls.has(url) || seen.has(url)) return false;
          seen.add(url);
          return true;
        });
      state.visibleStationCount = window.matchMedia('(max-width: 620px)').matches ? 20 : 60;
      elements.resultCount.textContent = t(`${state.stations.length} найдено`, `${state.stations.length} found`);
      setStatus(favoritesMode && !Object.keys(state.favoriteStations).length
        ? t('Пока пусто. Включи станцию и нажми ♥ в полосе проигрывателя внизу — она появится здесь.', 'Nothing here yet. Play a station and press ♥ in the player bar below — it will appear here.')
        : !state.stations.length
        ? t('По этому запросу проверенные станции не найдены. Попробуй изменить фильтры.', 'No verified stations match this search. Try other filters.')
        : favoritesMode
          ? t('Станции, отмеченные сердечком. Они хранятся в этом браузере.', 'Stations you marked with a heart. They are kept in this browser.')
        : artistMode
          ? t(`Круглые сутки играет один исполнитель. Ещё ${state.artistAppOnly || 0} таких станций браузер не пускает (нет защищённого соединения) — они играют в приложении.`,
            `One artist around the clock. ${state.artistAppOnly || 0} more such stations are blocked by browsers (no secure connection) — they play in the app.`)
          : t('Показаны потоки, прошедшие серию контрольных запусков. При включении станция проверяется ещё раз.', 'These streams passed a series of test starts. Each station is checked again when you turn it on.'));
      renderStationList();
      updateMapStations();
      if (state.stations.length && filters.countrycode) fitStations();
      startAtGelendzhik();
    } catch (error) {
      if (requestId !== state.requestId) return;
      state.stations = [];
      elements.resultCount.textContent = t('Нет соединения', 'No connection');
      setStatus(t('Проверенный каталог временно не загрузился. Обнови страницу или повтори попытку позже.', 'The verified catalog did not load. Reload the page or try again later.'));
      renderStationList();
      updateMapStations();
    }
  }

  function stationMeta(station) {
    const localizedCountry = countryName({
      iso_3166_1: station.countrycode,
      name: station.country,
    }) || station.country;
    const place = station.placeLabel || [station.state, localizedCountry].filter(Boolean).join(', ') || t('Мир', 'World');
    const sampleRate = station.sample_rate_hz
      ? `${Number.isInteger(station.sample_rate_hz / 1000) ? station.sample_rate_hz / 1000 : (station.sample_rate_hz / 1000).toFixed(1)} ${t('кГц', 'kHz')}`
      : '';
    const technical = [
      station.codec,
      station.bit_depth ? `${station.bit_depth} ${t('бит', 'bit')}` : '',
      sampleRate,
      station.bitrate ? `${station.bitrate} ${t('кбит/с', 'kbps')}` : '',
    ].filter(Boolean).join(' · ');
    return { place, technical: technical || t('Параметры определяет станция', 'Parameters are set by the station') };
  }

  function displayStationName(name, limit = 92) {
    const value = String(name || t('Без названия', 'Untitled')).trim();
    return value.length > limit ? `${value.slice(0, limit - 1).trimEnd()}…` : value;
  }

  function renderStationList() {
    elements.list.replaceChildren();
    const fragment = document.createDocumentFragment();
    const pageSize = window.matchMedia('(max-width: 620px)').matches ? 20 : 60;
    const visibleStations = state.stations.slice(0, state.visibleStationCount);
    visibleStations.forEach((station) => {
      const item = document.createElement('li');
      const button = document.createElement('button');
      const meta = stationMeta(station);
      button.type = 'button';
      button.className = `world-station-row${state.current && stationId(state.current) === stationId(station) ? ' is-current' : ''}`;
      button.innerHTML = `<i><span data-lucide="radio"></span></i><span><strong></strong><small></small></span><em></em>`;
      button.querySelector('strong').textContent = displayStationName(station.name);
      button.title = station.name;
      button.querySelector('small').textContent = `${meta.place} · ${meta.technical}`;
      button.querySelector('em').textContent = station.codec || 'LIVE';
      button.addEventListener('click', () => selectStation(station, { play: true, fly: true }));
      const favorite = state.favorites.has(stationId(station));
      const heart = document.createElement('button');
      heart.type = 'button';
      heart.className = `world-row-heart${favorite ? ' is-active' : ''}`;
      const heartLabel = favorite ? t('Убрать из любимых', 'Remove from favorites') : t('В любимые', 'Add to favorites');
      heart.setAttribute('aria-label', `${heartLabel}: ${station.name}`);
      heart.setAttribute('aria-pressed', String(favorite));
      heart.title = heartLabel;
      heart.innerHTML = '<span data-lucide="heart" aria-hidden="true"></span>';
      heart.addEventListener('click', (event) => {
        event.stopPropagation();
        toggleFavorite(station);
      });
      item.append(button, heart);
      fragment.append(item);
    });
    if (visibleStations.length < state.stations.length) {
      const remaining = state.stations.length - visibleStations.length;
      const nextPageSize = Math.min(pageSize, remaining);
      const item = document.createElement('li');
      const button = document.createElement('button');
      const label = document.createElement('strong');
      const summary = document.createElement('small');
      item.className = 'world-station-more';
      button.type = 'button';
      button.className = 'world-load-more';
      label.textContent = t(`Показать ещё ${nextPageSize}`, `Show ${nextPageSize} more`);
      summary.textContent = t(`Показано ${visibleStations.length} из ${state.stations.length}`, `Showing ${visibleStations.length} of ${state.stations.length}`);
      button.append(label, summary);
      button.addEventListener('click', () => {
        state.visibleStationCount += pageSize;
        renderStationList();
      });
      item.append(button);
      fragment.append(item);
    }
    elements.list.append(fragment);
    refreshIcons();
  }

  function stationGeoJson() {
    return {
      type: 'FeatureCollection',
      features: state.stations.map((station, index) => ({ station, index }))
        .filter(({ station }) => hasCoordinates(station))
        .map(({ station, index }) => ({
        type: 'Feature',
        id: index,
        geometry: { type: 'Point', coordinates: [station.geo_long, station.geo_lat] },
        properties: { index, name: station.name, country: station.country, codec: station.codec },
      })),
    };
  }

  function updateMapStations() {
    if (!state.mapReady) return;
    const source = state.map.getSource('world-stations');
    if (source) source.setData(stationGeoJson());
    const plotted = state.stations.filter(hasCoordinates).length;
    elements.mapCount.textContent = plotted
      ? t(`На глобусе ${plotted} ${russianPoints(plotted)} из ${state.stations.length} найденных станций`,
        `${plotted} ${plotted === 1 ? 'point' : 'points'} on the globe out of ${state.stations.length} stations found`)
      : t('Для этих станций пока нет точных координат', 'These stations have no exact coordinates yet');
  }

  function russianPoints(count) {
    const tens = count % 100;
    const ones = count % 10;
    if (tens >= 11 && tens <= 14) return 'точек';
    if (ones === 1) return 'точка';
    if (ones >= 2 && ones <= 4) return 'точки';
    return 'точек';
  }

  function startAtGelendzhik() {
    if (!shouldStartAtGelendzhik || state.gelendzhikStarted || !state.mapReady || !state.stations.length) return;
    const station = state.stations.find((item) => /(?:радио\s+геленджик|radio\s+gelendzhik)/iu.test(item.name) && hasCoordinates(item));
    if (!station) return;

    state.gelendzhikStarted = true;
    state.captureArmed = false;
    state.captureToken += 1;
    window.clearTimeout(state.captureTimer);
    setCaptureState('locking', 'Летим в Геленджик…', displayStationName(station.name, 44));

    let finalized = false;
    const finalizeLanding = () => {
      if (finalized || state.current !== station) return;
      finalized = true;
      state.map.jumpTo({ center: [station.geo_long, station.geo_lat] });
      setCaptureState('locked', 'Эфир захвачен', displayStationName(station.name, 44));
    };

    state.map.once('moveend', finalizeLanding);
    state.map.flyTo({
      center: [station.geo_long, station.geo_lat],
      zoom: window.matchMedia('(max-width: 620px)').matches ? 6.8 : 7.6,
      duration: 1700,
      essential: true,
    });
    selectStation(station, { play: true });
    state.captureTimer = window.setTimeout(finalizeLanding, 2100);
  }

  function addStationLayers() {
    if (state.map.getSource('world-stations')) return;
    state.map.addSource('world-stations', {
      type: 'geojson',
      data: stationGeoJson(),
    });
    state.map.addLayer({
      id: 'world-station-points',
      type: 'circle',
      source: 'world-stations',
      paint: {
        'circle-color': ['match', ['get', 'codec'], 'FLAC', '#e4aa1b', 'AAC', '#00a3a3', '#f3f5f6'],
        'circle-radius': ['interpolate', ['linear'], ['zoom'], .5, 2.4, 3, 3.8, 7, 6.2, 10, 8],
        'circle-stroke-width': ['interpolate', ['linear'], ['zoom'], .5, .7, 5, 1.4],
        'circle-stroke-color': '#071014',
        'circle-opacity': .94,
      },
    });
    state.map.addLayer({
      id: 'world-station-selected-halo',
      type: 'circle',
      source: 'world-stations',
      filter: ['==', ['get', 'index'], -1],
      paint: {
        'circle-radius': ['interpolate', ['linear'], ['zoom'], .5, 12, 6, 19, 10, 25],
        'circle-color': 'rgba(255, 73, 61, .14)',
        'circle-stroke-width': ['interpolate', ['linear'], ['zoom'], .5, 1.5, 6, 2.5],
        'circle-stroke-color': 'rgba(255, 73, 61, .88)',
      },
    });
    state.map.addLayer({
      id: 'world-station-selected',
      type: 'circle',
      source: 'world-stations',
      filter: ['==', ['get', 'index'], -1],
      paint: {
        'circle-radius': ['interpolate', ['linear'], ['zoom'], .5, 5.5, 6, 8.5, 10, 11],
        'circle-color': '#ff493d',
        'circle-stroke-width': ['interpolate', ['linear'], ['zoom'], .5, 1.5, 6, 2.5],
        'circle-stroke-color': '#fff4e6',
        'circle-opacity': 1,
      },
    });
    state.map.on('click', 'world-station-points', (event) => {
      const index = Number(event.features?.[0]?.properties?.index);
      if (Number.isInteger(index) && state.stations[index]) selectStation(state.stations[index], { play: true });
    });
    ['world-station-points'].forEach((layer) => {
      state.map.on('mouseenter', layer, () => { state.map.getCanvas().style.cursor = 'pointer'; });
      state.map.on('mouseleave', layer, () => { state.map.getCanvas().style.cursor = ''; });
    });
  }

  function angularDistanceFromMapCenter(station) {
    const center = state.map.getCenter();
    const toRadians = (value) => value * Math.PI / 180;
    const latitude1 = toRadians(center.lat);
    const latitude2 = toRadians(station.geo_lat);
    const latitudeDelta = latitude2 - latitude1;
    const longitudeDelta = toRadians(station.geo_long - center.lng);
    const value = Math.sin(latitudeDelta / 2) ** 2
      + Math.cos(latitude1) * Math.cos(latitude2) * Math.sin(longitudeDelta / 2) ** 2;
    return 2 * Math.asin(Math.min(1, Math.sqrt(value))) * 180 / Math.PI;
  }

  function nearestStationToReticle() {
    if (!state.mapReady) return null;
    const canvas = state.map.getCanvas();
    const target = { x: canvas.clientWidth / 2, y: canvas.clientHeight / 2 };
    const threshold = window.matchMedia('(max-width: 620px)').matches ? 58 : 88;
    let nearest = null;

    state.stations.filter(hasCoordinates).forEach((station) => {
      if (angularDistanceFromMapCenter(station) > 92) return;
      const point = state.map.project([station.geo_long, station.geo_lat]);
      if (!Number.isFinite(point.x) || !Number.isFinite(point.y)) return;
      if (point.x < 0 || point.y < 0 || point.x > canvas.clientWidth || point.y > canvas.clientHeight) return;
      const distance = Math.hypot(point.x - target.x, point.y - target.y);
      if (distance <= threshold && (!nearest || distance < nearest.distance)) nearest = { station, distance };
    });
    return nearest;
  }

  function captureNearestStation() {
    window.clearTimeout(state.captureTimer);
    state.captureArmed = false;
    const candidate = nearestStationToReticle();
    if (!candidate) {
      setCaptureState('idle', t('Радар эфира', 'Station radar'), elements.mapCount.textContent);
      return;
    }

    const { station } = candidate;
    const token = ++state.captureToken;
    state.captureArmed = false;
    setCaptureState('locking', t('Захватываем эфир…', 'Locking on…'), displayStationName(station.name, 44));
    let captureFinalized = false;
    const finalizeCapture = () => {
      if (captureFinalized || token !== state.captureToken || state.current !== station) return;
      captureFinalized = true;
      // A final correction removes projection/inertia rounding and puts the chosen
      // station exactly under the reticle before the UI declares a lock.
      state.map.jumpTo({ center: [station.geo_long, station.geo_lat] });
      setCaptureState('locked', t('Эфир захвачен', 'Station locked'), displayStationName(station.name, 44));
    };
    state.map.once('moveend', finalizeCapture);
    state.map.easeTo({
      center: [station.geo_long, station.geo_lat],
      duration: 620,
      easing: (time) => 1 - (1 - time) ** 3,
    });
    selectStation(station, { play: true });
    state.captureTimer = window.setTimeout(() => {
      finalizeCapture();
    }, 900);
  }

  function armCapture() {
    state.captureArmed = true;
    state.captureToken += 1;
    window.clearTimeout(state.captureTimer);
    setCaptureState('seeking', t('Ищем ближайший эфир…', 'Looking for the nearest station…'), t('Отпусти глобус рядом с точкой станции', 'Release the globe near a station point'));
  }

  function scheduleCapture() {
    if (!state.captureArmed) return;
    window.clearTimeout(state.captureTimer);
    state.captureTimer = window.setTimeout(captureNearestStation, 140);
  }

  const NO_GLOBE = t('На этом устройстве 3D-глобус недоступен. Каталог и проигрыватель продолжают работать.', 'The 3D globe is not available on this device. The catalog and the player still work.');

  function initializeMap() {
    const probeCanvas = document.createElement('canvas');
    const hasWebGl = Boolean(
      probeCanvas.getContext('webgl2') ||
      probeCanvas.getContext('webgl') ||
      probeCanvas.getContext('experimental-webgl')
    );
    if (!window.maplibregl || !hasWebGl) {
      document.body.classList.add('is-list-view');
      elements.results.classList.add('is-open');
      setStatus(NO_GLOBE);
      return;
    }
    try {
      const compactGlobe = window.matchMedia('(max-width: 620px)').matches;
      state.map = new window.maplibregl.Map({
        container: mapElement,
        style: mapStyle,
        center: compactGlobe ? [76, 52] : [82, 48],
        zoom: compactGlobe ? .64 : 1.34,
        minZoom: .35,
        maxZoom: 12,
        attributionControl: true,
      });
    } catch (_) {
      document.body.classList.add('is-list-view');
      elements.results.classList.add('is-open');
      setStatus(NO_GLOBE);
      return;
    }
    state.map.addControl(new window.maplibregl.NavigationControl({ showCompass: false }), 'bottom-left');
    state.map.on('style.load', () => {
      state.map.setProjection({ type: 'globe' });
    });
    state.map.on('load', () => {
      state.mapReady = true;
      addStationLayers();
      updateMapStations();
      startAtGelendzhik();
    });
    state.map.on('dragstart', (event) => {
      if (event.originalEvent) armCapture();
    });
    state.map.on('rotatestart', (event) => {
      if (event.originalEvent) armCapture();
    });
    state.map.on('zoomstart', (event) => {
      if (event.originalEvent) armCapture();
    });
    // moveend fires only after drag/rotation inertia has completely stopped.
    state.map.on('moveend', scheduleCapture);
    state.map.on('error', () => {
      if (!state.mapReady) {
        document.body.classList.add('is-list-view');
        elements.results.classList.add('is-open');
      }
    });
  }

  function fitStations() {
    if (!state.mapReady || !state.stations.length) return;
    const bounds = new window.maplibregl.LngLatBounds();
    state.stations.filter(hasCoordinates).forEach((station) => bounds.extend([station.geo_long, station.geo_lat]));
    if (!bounds.isEmpty()) state.map.fitBounds(bounds, { padding: 100, maxZoom: 5, duration: 900 });
  }

  // Одно «любимое да/нет» для сердечка в полосе и сердечек в строках списка
  // (Юрий, 15.09.2026: «в окошке нужна возможность сердечко снять»).
  function toggleFavorite(station) {
    const id = stationId(station);
    if (state.favorites.has(id)) {
      state.favorites.delete(id);
      delete state.favoriteStations[id];
    } else {
      state.favorites.add(id);
      state.favoriteStations[id] = station;
    }
    try {
      localStorage.setItem('shikardos_world_radio_favorites', JSON.stringify([...state.favorites]));
      localStorage.setItem('shikardos_world_radio_favorite_stations', JSON.stringify(state.favoriteStations));
    } catch (_) {
      // Приватное окно может не дать записать — сердечко работает до закрытия страницы.
    }
    updateFavoriteButton();
    if (elements.genre.value === favoritesTag) loadStations({ openResults: true });
    else renderStationList();
  }

  function updateFavoriteButton() {
    if (!state.current) return;
    const favorite = state.favorites.has(stationId(state.current));
    elements.playerFavorite.classList.toggle('is-active', favorite);
    const label = favorite ? t('Убрать из любимых', 'Remove from favorites') : t('В любимые', 'Add to favorites');
    elements.playerFavorite.setAttribute('aria-label', label);
    elements.playerFavorite.title = label;
    elements.playerFavorite.setAttribute('aria-pressed', String(favorite));
    elements.playerFavorite.innerHTML = '<i data-lucide="heart" aria-hidden="true"></i>';
    refreshIcons();
  }

  function setPlayerIcon(name) {
    elements.playerToggle.innerHTML = `<i data-lucide="${name}" aria-hidden="true"></i>`;
    refreshIcons();
  }

  async function selectStation(station, { play = false, fly = false } = {}) {
    clearPlaybackWatchdog();
    state.playAttemptId += 1;
    state.current = station;
    if (state.mapReady && state.map.getLayer('world-station-selected')) {
      const selectedIndex = state.stations.indexOf(station);
      const selectedFilter = ['==', ['get', 'index'], selectedIndex];
      state.map.setFilter('world-station-selected-halo', selectedFilter);
      state.map.setFilter('world-station-selected', selectedFilter);
    }
    const meta = stationMeta(station);
    elements.player.hidden = false;
    document.body.classList.add('has-world-player');
    elements.playerName.textContent = station.name;
    elements.playerCountry.textContent = meta.place;
    elements.playerMeta.textContent = meta.technical;
    elements.playerMessage.textContent = t('Готово к воспроизведению', 'Ready to play');
    elements.audio.src = stationUrl(station);
    updateFavoriteButton();
    renderStationList();
    if (fly && state.mapReady && hasCoordinates(station)) state.map.flyTo({ center: [station.geo_long, station.geo_lat], zoom: 5, duration: 1100 });
    if (play) await playCurrent();
  }

  async function playCurrent() {
    if (!state.current) return;
    const station = state.current;
    const attemptId = ++state.playAttemptId;
    elements.player.classList.add('is-loading');
    elements.playerMessage.textContent = t('Подключение к прямому эфиру…', 'Connecting to the live stream…');
    setPlayerIcon('loader-circle');
    try {
      await Promise.race([
        elements.audio.play(),
        new Promise((_, reject) => window.setTimeout(() => reject(new Error('STREAM_TIMEOUT')), 12000)),
      ]);
      if (attemptId !== state.playAttemptId || station !== state.current) return;
    } catch (error) {
      if (attemptId !== state.playAttemptId || station !== state.current) return;
      elements.player.classList.remove('is-loading');
      const blockedByBrowser = error?.name === 'NotAllowedError';
      state.waitingForPlaybackGesture = blockedByBrowser;
      if (!blockedByBrowser) rememberFailedStation(station);
      elements.playerMessage.textContent = blockedByBrowser
        ? t(`${station.name} выбрано. Нажми воспроизведение — браузер ждёт первого касания`, `${station.name} is selected. Press play — the browser is waiting for your first tap`)
        : station.external
          ? t('Станция не ответила', 'The station did not respond')
          : t('Поток не ответил и удалён из текущей выдачи', 'The stream did not respond and was removed from the results');
      setPlayerIcon('play');
    }
  }

  function resumePlaybackAfterGesture(event) {
    if (!state.waitingForPlaybackGesture || !state.current || !elements.audio.paused) return;
    // Касание в рубрике «станции одного исполнителя» — это выбор ТАМ, а не
    // «разбуди глобус». Иначе заигрывали обе станции разом (Юрий, 15.09.2026).
    if (event?.target?.closest?.('[data-named]')) return;
    state.waitingForPlaybackGesture = false;
    playCurrent();
  }

  function toggleView(view) {
    document.body.classList.toggle('is-list-view', view === 'list');
    document.querySelectorAll('[data-view]').forEach((button) => {
      const active = button.dataset.view === view;
      button.classList.toggle('is-active', active);
      button.setAttribute('aria-pressed', String(active));
    });
    elements.results.classList.toggle('is-open', view === 'list');
    if (view === 'globe' && state.map) setTimeout(() => state.map.resize(), 50);
  }

  let searchTimer;
  form.addEventListener('submit', (event) => {
    event.preventDefault();
    loadStations({ openResults: true });
  });
  elements.query.addEventListener('input', () => {
    clearTimeout(searchTimer);
    searchTimer = setTimeout(() => loadStations({ openResults: Boolean(elements.query.value.trim()) }), 450);
  });
  [elements.country, elements.genre, elements.codec].forEach((select) => select.addEventListener('change', () => loadStations({ openResults: true })));
  document.querySelectorAll('[data-view]').forEach((button) => button.addEventListener('click', () => toggleView(button.dataset.view)));
  elements.closeResults.addEventListener('click', () => {
    elements.results.classList.remove('is-open');
    document.body.classList.remove('is-list-view');
  });
  elements.artistButton?.addEventListener('click', () => {
    elements.genre.value = artistTag;
    elements.query.value = '';
    loadStations({ openResults: true });
  });
  document.querySelector('[data-favorite-stations]')?.addEventListener('click', () => {
    elements.genre.value = favoritesTag;
    elements.country.value = '';
    elements.codec.value = '';
    elements.query.value = '';
    loadStations({ openResults: true });
  });
  // «Случайная» крутилась на 2–4 станциях (Юрий, 15.09.2026): брала только
  // текущий список — а в «Любимых» или узком фильтре их единицы — и могла
  // выдать ту же станцию. Короткий список — берём весь проверенный каталог;
  // играющую и последние выпавшие не повторяем.
  const recentRandomUrls = [];
  elements.random.addEventListener('click', async () => {
    let pool = state.stations;
    if (pool.length < 20) {
      try {
        pool = await loadCuratedCatalog();
      } catch (_) {
        // Каталог не загрузился — остаёмся с тем, что есть.
      }
    }
    pool = pool.filter((item) => !state.failedStationUrls.has(stationUrl(item)));
    if (!pool.length) return;
    const currentUrl = state.current ? stationUrl(state.current) : '';
    const fresh = pool.filter((item) => {
      const url = stationUrl(item);
      return url !== currentUrl && !recentRandomUrls.includes(url);
    });
    const choices = fresh.length ? fresh : pool;
    const station = choices[Math.floor(Math.random() * choices.length)];
    recentRandomUrls.push(stationUrl(station));
    if (recentRandomUrls.length > 10) recentRandomUrls.shift();
    selectStation(station, { play: true, fly: true });
  });
  elements.geolocate.addEventListener('click', () => {
    if (!navigator.geolocation || !state.mapReady) return;
    navigator.geolocation.getCurrentPosition(
      (position) => state.map.flyTo({ center: [position.coords.longitude, position.coords.latitude], zoom: 5, duration: 1200 }),
      () => setStatus(t('Не удалось определить местоположение. Поиск по названию страны остаётся доступен.', 'Could not detect your location. You can still search by country name.')),
      { enableHighAccuracy: false, timeout: 8000 },
    );
  });
  elements.playerToggle.addEventListener('click', () => {
    if (elements.audio.paused) playCurrent(); else elements.audio.pause();
  });
  elements.playerFavorite.addEventListener('click', () => {
    if (!state.current) return;
    toggleFavorite(state.current);
  });
  elements.audio.addEventListener('playing', () => {
    state.waitingForPlaybackGesture = false;
    clearPlaybackWatchdog();
    elements.player.classList.remove('is-loading');
    elements.playerMessage.textContent = t('Прямой эфир', 'Live');
    elements.playerToggle.setAttribute('aria-label', t('Приостановить', 'Pause'));
    setPlayerIcon('pause');
  });
  document.addEventListener('pointerdown', resumePlaybackAfterGesture, { capture: true });
  document.addEventListener('keydown', resumePlaybackAfterGesture, { capture: true });
  // На странице играет одна станция. Заиграл другой проигрыватель (рубрика
  // исполнителей) — глобус молчит и больше не ждёт касания.
  document.addEventListener('play', (event) => {
    if (event.target === elements.audio) return;
    state.waitingForPlaybackGesture = false;
    state.playAttemptId += 1;
    if (!elements.audio.paused) elements.audio.pause();
    // Полоса внизу должна показывать то, что звучит, а не прежний выбор на
    // глобусе (Юрий, 15.09.2026). Выберут станцию на глобусе — полоса вернётся.
    elements.player.hidden = true;
    document.body.classList.remove('has-world-player');
  }, true);
  elements.audio.addEventListener('pause', () => {
    clearPlaybackWatchdog();
    elements.player.classList.remove('is-loading');
    elements.playerMessage.textContent = t('Воспроизведение приостановлено', 'Paused');
    elements.playerToggle.setAttribute('aria-label', t('Воспроизвести', 'Play'));
    setPlayerIcon('play');
  });
  elements.audio.addEventListener('waiting', () => {
    elements.player.classList.add('is-loading');
    elements.playerMessage.textContent = t('Буферизация эфира…', 'Buffering…');
    if (state.current) startPlaybackWatchdog(state.current);
  });
  elements.audio.addEventListener('error', () => {
    clearPlaybackWatchdog();
    elements.player.classList.remove('is-loading');
    if (state.current) rememberFailedStation(state.current);
    elements.playerMessage.textContent = t('Поток недоступен и удалён из текущей выдачи', 'The stream is unavailable and was removed from the results');
    setPlayerIcon('play');
  });

  // ЖИВОЙ ПОТОК В ЦЕНТРЕ РАДАРА (Юрий, 15.09.2026: «чтобы человек видел, с
  // какой скоростью идёт поток радио»). Только свои замеры, ничего заявленного:
  // сколько байт эфира браузер реально отдал на воспроизведение за секунду
  // (Chrome, Edge, Opera — webkitAudioDecodedByteCount) и на сколько секунд
  // вперёд звук уже скачан. Где счётчика байт нет (Firefox, Safari) — честно
  // только запас.
  const meterFlow = document.querySelector('[data-meter-flow]');
  const meterReceive = document.querySelector('[data-meter-receive]');
  const meter = { timer: 0, bytes: 0, at: 0, flow: 0, bufferEnd: 0, bufferAt: 0, receive: 0 };

  function bufferEndSeconds() {
    const ranges = elements.audio.buffered;
    return ranges.length ? ranges.end(ranges.length - 1) : 0;
  }

  function formatKbps(value) {
    return Math.round(value).toLocaleString(isEnglish ? 'en-US' : 'ru-RU');
  }

  // Слева «ВЕС ПОТОКА» — сколько байт эфира браузер отдал на воспроизведение
  // за секунду. Справа «СКОРОСТЬ ПРИЁМА» — на сколько секунд звука вырос
  // скачанный запас за секунду, умноженное на вес потока: сеть успевает —
  // приём не ниже потока; не успевает — ниже, запас тает.
  function renderMeter() {
    if (!meterFlow || !meterReceive) return;
    const audio = elements.audio;
    if (typeof audio.webkitAudioDecodedByteCount !== 'number') return;
    const now = performance.now();
    const bytes = audio.webkitAudioDecodedByteCount;
    if (meter.at && bytes >= meter.bytes && now > meter.at) {
      const instant = ((bytes - meter.bytes) * 8) / 1000 / ((now - meter.at) / 1000);
      meter.flow = meter.flow ? meter.flow * 0.6 + instant * 0.4 : instant;
    }
    meter.bytes = bytes;
    meter.at = now;
    const end = bufferEndSeconds();
    if (meter.bufferAt && end >= meter.bufferEnd && now > meter.bufferAt && meter.flow > 0) {
      const growth = (end - meter.bufferEnd) / ((now - meter.bufferAt) / 1000);
      const instant = growth * meter.flow;
      meter.receive = meter.receive ? meter.receive * 0.6 + instant * 0.4 : instant;
    }
    meter.bufferEnd = end;
    meter.bufferAt = now;
    meterFlow.querySelector('b').textContent = meter.flow > 0 ? formatKbps(meter.flow) : '—';
    meterReceive.querySelector('b').textContent = meter.flow > 0 ? formatKbps(Math.max(0, meter.receive)) : '—';
    meterFlow.hidden = false;
    meterReceive.hidden = false;
  }

  function stopMeter() {
    window.clearInterval(meter.timer);
    meter.timer = 0;
    if (meterFlow) meterFlow.hidden = true;
    if (meterReceive) meterReceive.hidden = true;
  }

  function startMeter() {
    stopMeter();
    Object.assign(meter, { bytes: 0, at: 0, flow: 0, bufferEnd: 0, bufferAt: 0, receive: 0 });
    renderMeter();
    meter.timer = window.setInterval(renderMeter, 1000);
  }

  elements.audio.addEventListener('playing', startMeter);
  elements.audio.addEventListener('pause', stopMeter);
  elements.audio.addEventListener('error', stopMeter);
  elements.audio.addEventListener('emptied', stopMeter);

  // ОДНА ПОЛОСА НА ВСЮ СТРАНИЦУ (Юрий, 15.09.2026: «зачем разный интерфейс?
  // почему радио одного исполнителя нельзя обозначить как любимая?»).
  // Станции одного исполнителя играют через этот же проигрыватель — пауза,
  // сообщения и «любимая» у них общие с глобусом.
  window.shikardosRadio = {
    play(external) {
      const station = normalizeStation({
        name: external.name,
        codec: external.codec,
        bitrate: external.kbps,
        url: external.url,
        favicon: external.favicon || '',
      });
      station.placeLabel = external.place || '';
      station.external = true;
      return selectStation(station, { play: true, fly: false });
    },
    toggle() {
      if (!state.current) return;
      if (elements.audio.paused) playCurrent(); else elements.audio.pause();
    },
    currentUrl() {
      return state.current ? stationUrl(state.current) : '';
    },
    isPlaying() {
      return Boolean(state.current) && !elements.audio.paused;
    },
    audio: elements.audio,
  };

  refreshIcons();
  toggleView(requestedView);
  initializeMap();
  loadCountries();
  loadStations({ openResults: requestedView === 'list' });
})();
