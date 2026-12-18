// News and weather work on static hosts without API keys or a build step.
(() => {
  "use strict";

  const NEWS_CACHE_KEY = "day2day.news.v1";
  const WEATHER_LOCATION_KEY = "day2day.weather-location.v1";
  const NEWS_CACHE_TTL = 15 * 60 * 1000;
  const NEWS_FEEDS = [
    "https://feeds.bbci.co.uk/news/world/us_and_canada/rss.xml",
    "https://feeds.npr.org/1001/rss.xml",
  ];
  const placeholderImage = new URL("./images/news-placeholder.svg", document.currentScript.src).href;

  // Storage can be unavailable in private windows or when cookies are blocked.
  function readStored(key) {
    try {
      return JSON.parse(localStorage.getItem(key));
    } catch {
      return null;
    }
  }

  function writeStored(key, value) {
    try {
      localStorage.setItem(key, JSON.stringify(value));
    } catch {
      // A storage failure must not prevent a successful API response rendering.
    }
  }

  async function fetchJSON(url, signal) {
    const controller = new AbortController();
    const cancel = () => controller.abort();
    if (signal?.aborted) controller.abort();
    signal?.addEventListener("abort", cancel, { once: true });
    const timeout = setTimeout(cancel, 12000);
    try {
      const response = await fetch(url, { signal: controller.signal });
      if (!response.ok) throw new Error(`Request failed (${response.status}).`);
      return await response.json();
    } finally {
      clearTimeout(timeout);
      signal?.removeEventListener("abort", cancel);
    }
  }

  function setStatus(element, message, isError = false) {
    element.textContent = message;
    element.classList.toggle("has-text-danger", isError);
  }

  function safeURL(value, image = false) {
    if (typeof value !== "string" || !value.trim()) return "";
    try {
      const url = new URL(value);
      if (!["https:", "http:"].includes(url.protocol)) return "";
      if (image && url.protocol === "http:") url.protocol = "https:";
      return url.href;
    } catch {
      return "";
    }
  }

  const newsStatus = document.querySelector("#newsStatus");
  const newsRefresh = document.querySelector("#newsRefresh");
  const newsCards = [1, 2, 3].map((number) => ({
    image: document.querySelector(`#thumbnail${number}`),
    title: document.querySelector(`#title${number}`),
    link: document.querySelector(`#articleUrl${number}`),
    source: document.querySelector(`#source${number}`),
    column: document.querySelector(`#title${number}`).closest(".column"),
  }));

  function usableArticles(articles) {
    if (!Array.isArray(articles)) return [];
    const seen = new Set();
    return articles.filter((article) => {
      const url = safeURL(article?.url);
      if (typeof article?.title !== "string" || !article.title.trim() || !url || seen.has(url)) return false;
      seen.add(url);
      return true;
    }).slice(0, newsCards.length);
  }

  function renderNews(articles) {
    newsCards.forEach((card, index) => {
      const article = articles[index];
      card.column.hidden = !article;
      if (!article) return;
      card.title.textContent = article.title;
      card.link.href = safeURL(article.url);
      card.source.textContent = article.source || "News";
      card.image.onerror = () => {
        card.image.onerror = null;
        card.image.src = placeholderImage;
      };
      card.image.src = safeURL(article.image, true) || placeholderImage;
      card.image.alt = "Article thumbnail";
    });
  }

  function cachedNews() {
    const cached = readStored(NEWS_CACHE_KEY);
    if (!Number.isFinite(cached?.fetchedAt) || cached.fetchedAt <= 0 || cached.fetchedAt > Date.now()) return null;
    const articles = usableArticles(cached.articles);
    return articles.length ? { fetchedAt: cached.fetchedAt, articles } : null;
  }

  function cacheMessage(cached) {
    return `Showing saved headlines from ${new Date(cached.fetchedAt).toLocaleString()}.`;
  }

  async function loadNews(force = false) {
    if (newsRefresh.disabled) return;
    const cached = cachedNews();
    if (cached) renderNews(cached.articles);
    if (!force && cached && Date.now() - cached.fetchedAt < NEWS_CACHE_TTL) {
      setStatus(newsStatus, cacheMessage(cached));
      return;
    }
    newsRefresh.disabled = true;
    setStatus(newsStatus, "Loading headlines…");
    try {
      for (const feed of NEWS_FEEDS) {
        try {
          const url = new URL("https://api.rss2json.com/v1/api.json");
          url.searchParams.set("rss_url", feed);
          const data = await fetchJSON(url);
          if (data?.status !== "ok" || !Array.isArray(data.items)) throw new Error("Invalid news response.");
          const articles = usableArticles(data.items.map((item) => ({
            title: item?.title,
            url: item?.link,
            image: item?.thumbnail || item?.enclosure?.thumbnail,
            source: data.feed?.title,
          })));
          if (!articles.length) throw new Error("No headlines available.");
          renderNews(articles);
          writeStored(NEWS_CACHE_KEY, { fetchedAt: Date.now(), articles });
          setStatus(newsStatus, "Latest available headlines. Feeds may be delayed.");
          return;
        } catch {
          // Try the next publisher if this feed is empty or unavailable.
        }
      }
      if (cached) {
        setStatus(newsStatus, `Couldn't refresh news. ${cacheMessage(cached)}`, true);
      } else {
        renderNews([]);
        setStatus(newsStatus, "News is temporarily unavailable. Try Refresh news again shortly.", true);
      }
    } finally {
      newsRefresh.disabled = false;
    }
  }

  newsRefresh.addEventListener("click", () => loadNews(true));
  loadNews();

  const weatherStatus = document.querySelector("#weatherStatus");
  const weatherHeading = document.querySelector("#current-weather");
  const weatherDetails = document.querySelector("#weatherDetails");
  const cityInput = document.querySelector("#weatherCity");
  let weatherRequest = 0;
  let weatherController;

  function validLocation(location) {
    return Number.isFinite(location?.latitude) && Math.abs(location.latitude) <= 90 &&
      Number.isFinite(location?.longitude) && Math.abs(location.longitude) <= 180 &&
      typeof location?.name === "string" && location.name.trim().length > 0;
  }

  function startWeather(message) {
    weatherController?.abort();
    weatherController = new AbortController();
    weatherRequest += 1;
    weatherHeading.textContent = "Current Weather";
    weatherDetails.hidden = true;
    setStatus(weatherStatus, message);
    return { id: weatherRequest, signal: weatherController.signal };
  }

  function weatherCondition(code, isDay) {
    if (code === 0) return [isDay ? "☀️" : "🌙", "Clear sky"];
    if ([1, 2].includes(code)) return [isDay ? "🌤️" : "☁️", "Partly cloudy"];
    if (code === 3) return ["☁️", "Overcast"];
    if ([45, 48].includes(code)) return ["🌫️", "Fog"];
    if ([51, 53, 55].includes(code)) return ["🌦️", "Drizzle"];
    if ([56, 57, 66, 67].includes(code)) return ["🌧️", "Freezing rain or drizzle"];
    if ([61, 63, 65, 80, 81, 82].includes(code)) return ["🌧️", "Rain"];
    if ([71, 73, 75, 77, 85, 86].includes(code)) return ["🌨️", "Snow"];
    if ([95, 96, 99].includes(code)) return ["⛈️", "Thunderstorm"];
    return ["🌡️", "Current conditions"];
  }

  async function showWeather(location, request, remember = false) {
    if (request.id !== weatherRequest) return;
    if (!validLocation(location)) throw new Error("Invalid location.");
    const url = new URL("https://api.open-meteo.com/v1/forecast");
    url.search = new URLSearchParams({
      latitude: location.latitude,
      longitude: location.longitude,
      current: "temperature_2m,apparent_temperature,weather_code,is_day",
      daily: "temperature_2m_max,temperature_2m_min",
      temperature_unit: "fahrenheit",
      timezone: "auto",
      forecast_days: "1",
    }).toString();
    const data = await fetchJSON(url, request.signal);
    if (request.id !== weatherRequest) return;
    const values = [data?.current?.temperature_2m, data?.current?.apparent_temperature,
      data?.daily?.temperature_2m_max?.[0], data?.daily?.temperature_2m_min?.[0]];
    if (data?.error || !values.every(Number.isFinite)) throw new Error("Incomplete weather response.");
    ["temp", "feelsLike", "tempMax", "tempMin"].forEach((id, index) => {
      document.getElementById(id).textContent = `${Math.round(values[index])}°F`;
    });
    const [symbol, description] = weatherCondition(data.current.weather_code, data.current.is_day);
    const icon = document.querySelector("#weatherIcon");
    icon.textContent = symbol;
    icon.setAttribute("aria-label", description);
    document.querySelector("#weatherDescription").textContent = description;
    weatherHeading.textContent = `Current Weather for ${location.name}`;
    weatherDetails.hidden = false;
    setStatus(weatherStatus, "High and low are today's forecast.");
    if (remember) writeStored(WEATHER_LOCATION_KEY, location);
  }

  function weatherFailed(request) {
    if (request.id !== weatherRequest) return;
    setStatus(weatherStatus, "Weather is temporarily unavailable. Search again or use your location to retry.", true);
  }

  document.querySelector("#weatherSearch").addEventListener("submit", async (event) => {
    event.preventDefault();
    const name = cityInput.value.trim();
    const request = startWeather("Finding city…");
    if (name.length < 2) {
      setStatus(weatherStatus, "Enter a city name with at least two characters.", true);
      return;
    }
    try {
      const url = new URL("https://geocoding-api.open-meteo.com/v1/search");
      url.search = new URLSearchParams({ name, count: "1", language: "en", format: "json" }).toString();
      const data = await fetchJSON(url, request.signal);
      if (request.id !== weatherRequest) return;
      if (data?.error) throw new Error("Location service unavailable.");
      const match = data?.results?.[0];
      if (!match) {
        setStatus(weatherStatus, "City not found. Try a nearby city or add a state or country.", true);
        return;
      }
      const location = { latitude: match.latitude, longitude: match.longitude,
        name: [match.name, match.admin1, match.country].filter(Boolean).join(", ") };
      setStatus(weatherStatus, "Loading weather…");
      await showWeather(location, request, true);
    } catch {
      weatherFailed(request);
    }
  });

  function useMyLocation() {
    const request = startWeather("Allow location access, or search for a city above.");
    if (!navigator.geolocation || !window.isSecureContext) {
      setStatus(weatherStatus, "Location access is unavailable here. Search for a city above.");
      return;
    }
    try {
      navigator.geolocation.getCurrentPosition(async (position) => {
        if (request.id !== weatherRequest) return;
        setStatus(weatherStatus, "Loading weather…");
        try {
          await showWeather({ latitude: position.coords.latitude, longitude: position.coords.longitude,
            name: "your location" }, request);
        } catch {
          weatherFailed(request);
        }
      }, (error) => {
        if (request.id !== weatherRequest) return;
        const message = error.code === 1 ? "Location permission was denied." :
          error.code === 3 ? "Location lookup timed out." : "Couldn't determine your location.";
        setStatus(weatherStatus, `${message} Search for a city above.`, true);
      }, { timeout: 10000, maximumAge: 300000, enableHighAccuracy: false });
    } catch {
      setStatus(weatherStatus, "Location access is unavailable here. Search for a city above.");
    }
  }

  document.querySelector("#useMyLocation").addEventListener("click", useMyLocation);
  const savedLocation = readStored(WEATHER_LOCATION_KEY);
  if (validLocation(savedLocation)) {
    const request = startWeather("Loading weather for your saved city…");
    cityInput.value = savedLocation.name;
    showWeather(savedLocation, request).catch(() => weatherFailed(request));
  } else {
    useMyLocation();
  }
})();
