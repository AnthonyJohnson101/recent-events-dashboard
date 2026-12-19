(() => {
  "use strict";
  const STOCK_API_KEY = "ZIxeNYptpyEx7ttuoFfptrcihI53Y_lo";
  const WORD_API_KEY = "zzy79quh09ugrg1shgdd2vkt6snleh2tr68h1qp7dma0h9qdy";
  const money = new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
  });
  const quoteCache = new Map();
  const pendingQuotes = new Map();
  const validTicker = (value) =>
    typeof value === "string" && /^[A-Z][A-Z0-9.-]{0,11}$/.test(value);
  const read = (key) => {
    try {
      return localStorage.getItem(key);
    } catch {
      return null;
    }
  };
  const save = (key, value) => {
    try {
      localStorage.setItem(key, value);
    } catch {}
  };
  const remove = (key) => {
    try {
      localStorage.removeItem(key);
    } catch {}
  };

  function updateDate() {
    const now = new Date();
    const date = document.getElementById("date");
    date.textContent = new Intl.DateTimeFormat(undefined, {
      weekday: "long",
      month: "long",
      day: "numeric",
    }).format(now);
    date.dateTime = [
      now.getFullYear(),
      String(now.getMonth() + 1).padStart(2, "0"),
      String(now.getDate()).padStart(2, "0"),
    ].join("-");
    document.getElementById("localClock").textContent =
      new Intl.DateTimeFormat(undefined, {
        hour: "numeric",
        minute: "2-digit",
      }).format(now) + " · Your local time";
  }
  updateDate();
  setInterval(updateDate, 30000);

  const themeButton = document.getElementById("themeToggle");
  function updateTheme(theme) {
    document.documentElement.dataset.theme = theme;
    document
      .getElementById("themeIcon")
      .setAttribute("href", theme === "dark" ? "#i-sun" : "#i-moon");
    themeButton.setAttribute(
      "aria-label",
      theme === "dark" ? "Switch to light mode" : "Switch to dark mode",
    );
    document.querySelector('meta[name="theme-color"]').content =
      theme === "dark" ? "#10151f" : "#f5f6f8";
  }
  updateTheme(document.documentElement.dataset.theme);
  themeButton.addEventListener("click", () => {
    const theme =
      document.documentElement.dataset.theme === "dark" ? "light" : "dark";
    updateTheme(theme);
    save("day2day.theme", theme);
  });

  function updateNavigation() {
    const hash = window.location.hash || "#overview";
    document.querySelectorAll(".nav-link").forEach((link) => {
      if (link.getAttribute("href") === hash)
        link.setAttribute("aria-current", "location");
      else link.removeAttribute("aria-current");
    });
  }
  window.addEventListener("hashchange", updateNavigation);
  updateNavigation();

  async function fetchJSON(url) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 12000);
    try {
      const response = await fetch(url, { signal: controller.signal });
      if (!response.ok) throw new Error("Service unavailable");
      return await response.json();
    } finally {
      clearTimeout(timer);
    }
  }

  async function quoteFor(ticker, force = false) {
    const cached = quoteCache.get(ticker);
    if (!force && cached && Date.now() - cached.fetchedAt < 60000)
      return cached.quote;
    if (pendingQuotes.has(ticker)) return pendingQuotes.get(ticker);
    const task = (async () => {
      const url = new URL(
        "https://api.polygon.io/v2/aggs/ticker/" +
          encodeURIComponent(ticker) +
          "/prev",
      );
      url.search = new URLSearchParams({
        adjusted: "true",
        apiKey: STOCK_API_KEY,
      }).toString();
      const data = await fetchJSON(url);
      if (data?.status === "ERROR" || data?.status === "NOT_AUTHORIZED")
        throw new Error("Service unavailable");
      if (data?.resultsCount === 0) throw new Error("Ticker not found");
      const result = data?.results?.[0];
      if (
        !Number.isFinite(result?.o) ||
        !Number.isFinite(result?.c) ||
        result.o <= 0 ||
        result.c < 0
      )
        throw new Error("Service unavailable");
      if (typeof data.ticker === "string" && data.ticker !== ticker)
        throw new Error("Service unavailable");
      const quote = { open: result.o, close: result.c, timestamp: result.t };
      quoteCache.set(ticker, { quote, fetchedAt: Date.now() });
      return quote;
    })();
    pendingQuotes.set(ticker, task);
    try {
      return await task;
    } finally {
      pendingQuotes.delete(ticker);
    }
  }

  function techView(prefix, ticker) {
    return {
      ticker,
      version: 0,
      open: document.getElementById(prefix + "Open"),
      close: document.getElementById(prefix + "Close"),
      change: document.getElementById(prefix + "Change"),
      status: document.getElementById(prefix + "Status"),
    };
  }
  const tech = [techView("aapl", "AAPL"), techView("msft", "MSFT")];
  const watches = [1, 2, 3].map((number) => {
    const stored = read("stock" + number)?.toUpperCase();
    const view = {
      number,
      version: 0,
      ticker: validTicker(stored) ? stored : null,
      name: document.getElementById("yourStockName" + number),
      input: document.getElementById("input" + number),
      open: document.getElementById("yourOpen" + number),
      close: document.getElementById("yourClose" + number),
      change: document.getElementById("yourChange" + number),
      status: document.getElementById("yourStatus" + number),
      prices: document.getElementById("yourPrices" + number),
      remove: document.querySelector('[data-remove-stock="' + number + '"]'),
      button: document.getElementById("searchButton" + number),
    };
    if (view.ticker) {
      view.input.value = view.ticker;
      view.name.textContent = view.ticker;
      view.remove.hidden = false;
    }
    document
      .getElementById("stockForm" + number)
      .addEventListener("submit", (event) => {
        event.preventDefault();
        const ticker = view.input.value.trim().toUpperCase();
        if (!validTicker(ticker)) {
          view.input.setAttribute("aria-invalid", "true");
          view.status.textContent =
            "Enter a valid ticker, such as AAPL or BRK.B.";
          view.status.dataset.error = "true";
          return;
        }
        view.input.removeAttribute("aria-invalid");
        view.input.value = ticker;
        loadQuote(view, ticker, true);
      });
    view.remove.addEventListener("click", () => {
      view.version += 1;
      view.ticker = null;
      remove("stock" + number);
      view.name.textContent = "Add a ticker";
      view.input.value = "";
      view.input.removeAttribute("aria-invalid");
      view.status.textContent = "";
      view.change.hidden = true;
      view.prices.hidden = true;
      view.remove.hidden = true;
      view.button.removeAttribute("aria-busy");
      updateWatchCount();
      view.input.focus();
    });
    return view;
  });

  function updateWatchCount() {
    document.getElementById("watchlistCount").textContent =
      watches.filter((view) => view.ticker).length + " / 3";
  }
  updateWatchCount();

  async function loadQuote(view, ticker, remember = false, force = false) {
    const version = ++view.version;
    view.status.dataset.error = "false";
    view.status.textContent = "Loading previous session…";
    view.open.textContent = "—";
    view.close.textContent = "—";
    view.change.hidden = true;
    if (view.number) {
      view.name.textContent = ticker;
      view.remove.hidden = false;
      view.prices.hidden = false;
      view.button.setAttribute("aria-busy", "true");
    }
    try {
      const quote = await quoteFor(ticker, force);
      if (view.version !== version) return;
      view.open.textContent = money.format(quote.open);
      view.close.textContent = money.format(quote.close);
      const change = ((quote.close - quote.open) / quote.open) * 100;
      const direction =
        change > 0.0001 ? "up" : change < -0.0001 ? "down" : "flat";
      view.change.dataset.direction = direction;
      view.change.textContent =
        (direction === "up" ? "+" : "") + change.toFixed(2) + "%";
      if (direction !== "flat") {
        const arrow = document.createElementNS(
          "http://www.w3.org/2000/svg",
          "svg",
        );
        arrow.setAttribute("class", "icon trend-icon");
        arrow.setAttribute("viewBox", "0 0 24 24");
        arrow.setAttribute("aria-hidden", "true");
        const use = document.createElementNS(
          "http://www.w3.org/2000/svg",
          "use",
        );
        use.setAttribute("href", "#i-external");
        arrow.append(use);
        view.change.prepend(arrow);
      }
      view.change.setAttribute(
        "aria-label",
        change.toFixed(2) + " percent change from open to close",
      );
      view.change.title = "Change from open to close in the previous session";
      view.change.hidden = false;
      view.status.textContent = Number.isFinite(quote.timestamp)
        ? new Intl.DateTimeFormat("en-US", {
            month: "short",
            day: "numeric",
            timeZone: "America/New_York",
          }).format(quote.timestamp) + " · Previous session"
        : "";
      if (view.number) {
        view.ticker = ticker;
        if (remember) save("stock" + view.number, ticker);
        updateWatchCount();
      }
    } catch (error) {
      if (view.version !== version) return;
      view.status.dataset.error = "true";
      view.status.textContent =
        error.message === "Ticker not found"
          ? "Ticker not found. Try another symbol."
          : "Quote unavailable. Try refreshing shortly.";
      if (view.number) view.prices.hidden = true;
    } finally {
      if (view.version === version) view.button?.removeAttribute("aria-busy");
    }
  }

  const marketsButton = document.getElementById("marketsRefresh");
  let marketTask;
  function loadMarkets(force = false) {
    if (marketTask) return marketTask;
    marketsButton.disabled = true;
    marketsButton.setAttribute("aria-busy", "true");
    const tasks = [
      ...tech.map((view) => loadQuote(view, view.ticker, false, force)),
      ...watches
        .filter((view) => view.ticker)
        .map((view) => loadQuote(view, view.ticker, false, force)),
    ];
    marketTask = Promise.allSettled(tasks).finally(() => {
      marketsButton.disabled = false;
      marketsButton.removeAttribute("aria-busy");
      marketTask = null;
    });
    return marketTask;
  }
  marketsButton.addEventListener("click", () => loadMarkets(true));
  loadMarkets();

  const wordButton = document.getElementById("wordRefresh");
  const wordStatus = document.getElementById("wordStatus");
  let wordTask;
  function loadWord() {
    if (wordTask) return wordTask;
    wordButton.disabled = true;
    wordButton.setAttribute("aria-busy", "true");
    wordStatus.textContent = "Finding today's word…";
    wordStatus.classList.remove("has-text-danger");
    wordTask = (async () => {
      try {
        const url = new URL(
          "https://api.wordnik.com/v4/words.json/wordOfTheDay",
        );
        url.searchParams.set("api_key", WORD_API_KEY);
        const data = await fetchJSON(url);
        const entry = data?.definitions?.find(
          (item) => typeof item?.text === "string" && item.text.trim(),
        );
        if (typeof data?.word !== "string" || !data.word.trim() || !entry)
          throw new Error("Word unavailable");
        document.getElementById("word").textContent = data.word;
        document.getElementById("wordType").textContent =
          entry.partOfSpeech || "word";
        document.getElementById("definition").textContent = entry.text;
        document.getElementById("wordLink").href =
          "https://www.wordnik.com/words/" + encodeURIComponent(data.word);
        document.getElementById("wordContent").hidden = false;
        wordStatus.textContent = "";
      } catch {
        const alreadyLoaded = !document.getElementById("wordContent").hidden;
        wordStatus.textContent = alreadyLoaded
          ? "Couldn't refresh. Showing the last word loaded."
          : "Today's word is taking a moment. Use refresh to try again.";
        wordStatus.classList.add("has-text-danger");
      } finally {
        wordButton.disabled = false;
        wordButton.removeAttribute("aria-busy");
        wordTask = null;
      }
    })();
    return wordTask;
  }
  wordButton.addEventListener("click", loadWord);
  loadWord();

  window.addEventListener("day2day:refresh", (event) => {
    event.detail.tasks.push(loadMarkets(true), loadWord());
  });
  const refreshButton = document.getElementById("refreshAll");
  refreshButton.addEventListener("click", async () => {
    refreshButton.disabled = true;
    refreshButton.setAttribute("aria-busy", "true");
    document.getElementById("refreshStatus").textContent =
      "Refreshing dashboard.";
    try {
      const detail = { tasks: [] };
      window.dispatchEvent(new CustomEvent("day2day:refresh", { detail }));
      await Promise.allSettled(detail.tasks);
      document.getElementById("refreshStatus").textContent =
        "Refresh finished. Check each section for its latest status.";
    } finally {
      refreshButton.disabled = false;
      refreshButton.removeAttribute("aria-busy");
    }
  });
})();
