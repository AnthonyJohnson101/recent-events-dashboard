// stocks API key ZIxeNYptpyEx7ttuoFfptrcihI53Y_lo
// word of the day API key 3f822b6b-4ac4-4981-8976-890864d87cb8

function savedStock(key) {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

function saveStock(key, ticker) {
  try {
    localStorage.setItem(key, ticker);
  } catch {
    // Stock prices can still display when browser storage is unavailable.
  }
}

//Stock API setup
function aaplStockData() {
  let aaplOpen = document.querySelector("#aaplOpen");
  let aaplClose = document.querySelector("#aaplClose");
  let ticker = "AAPL"; //make input

  let stockUrl = `https://api.polygon.io/v2/aggs/ticker/${ticker}/prev?adjusted=true&apiKey=ZIxeNYptpyEx7ttuoFfptrcihI53Y_lo`;
  fetch(stockUrl)
    .then(function (response) {
      return response.json();
    })

    .then(function (data) {
      console.log(data);

      aaplOpen.textContent = "Open: " + "$" + data.results[0].o;
      aaplClose.textContent = "Close: " + "$" + data.results[0].c;
    });
}

aaplStockData();

function msftStockData() {
  let msftOpen = document.querySelector("#msftOpen");
  let msftClose = document.querySelector("#msftClose");
  let ticker = "MSFT"; //make input

  let stockUrl = `https://api.polygon.io/v2/aggs/ticker/${ticker}/prev?adjusted=true&apiKey=ZIxeNYptpyEx7ttuoFfptrcihI53Y_lo`;
  fetch(stockUrl)
    .then(function (response) {
      return response.json();
    })

    .then(function (data) {
      console.log(data);

      msftOpen.textContent = "Open: " + "$" + data.results[0].o;
      msftClose.textContent = "Close: " + "$" + data.results[0].c;
    });
}

msftStockData();

//Your stocks API setup

//1st Your Stock Setup
let yourStockName1 = document.querySelector("#yourStockName1");
let yourOpen1 = document.querySelector("#yourOpen1");
let yourClose1 = document.querySelector("#yourClose1");

let searchButton1 = document.querySelector("#searchButton1");
let input1 = document.querySelector("#input1");

searchButton1.addEventListener("click", function (event) {
  let ticker = input1.value.toUpperCase();

  getStockData1(ticker);
});

function getStockData1(ticker) {
  let stockUrl = `https://api.polygon.io/v2/aggs/ticker/${ticker}/prev?adjusted=true&apiKey=ZIxeNYptpyEx7ttuoFfptrcihI53Y_lo`;
  fetch(stockUrl)
    .then(function (response) {
      return response.json();
    })

    .then(function (data) {
      console.log(data);

      if (data.resultsCount === 0) {
        yourStockName1.textContent = "Stock Not Found";

        yourOpen1.textContent = "";

        yourClose1.textContent = "";
      } else {
        yourStockName1.textContent = data.ticker;

        yourOpen1.textContent = "Open: " + "$" + data.results[0].o;

        yourClose1.textContent = "Close: " + "$" + data.results[0].c;

        saveStock("stock1", data.ticker);
      }
    });
}

let ticker1 = savedStock("stock1");
if (ticker1 != null) {
  getStockData1(ticker1);
}

//2nd Your Stock
let yourStockName2 = document.querySelector("#yourStockName2");
let yourOpen2 = document.querySelector("#yourOpen2");
let yourClose2 = document.querySelector("#yourClose2");

let searchButton2 = document.querySelector("#searchButton2");
let input2 = document.querySelector("#input2");

searchButton2.addEventListener("click", function (event) {
  let ticker = input2.value.toUpperCase();
  getStockData2(ticker);
});

function getStockData2(ticker) {
  let stockUrl = `https://api.polygon.io/v2/aggs/ticker/${ticker}/prev?adjusted=true&apiKey=ZIxeNYptpyEx7ttuoFfptrcihI53Y_lo`;
  fetch(stockUrl)
    .then(function (response) {
      return response.json();
    })

    .then(function (data) {
      console.log(data);

      if (data.resultsCount === 0) {
        yourStockName2.textContent = "Stock Not Found";

        yourOpen2.textContent = "";

        yourClose2.textContent = "";
      } else {
        yourStockName2.textContent = data.ticker;

        yourOpen2.textContent = "Open: " + "$" + data.results[0].o;

        yourClose2.textContent = "Close: " + "$" + data.results[0].c;

        saveStock("stock2", data.ticker);
      }
    });
}

let ticker2 = savedStock("stock2");
if (ticker2 != null) {
  getStockData2(ticker2);
}

let yourStockName3 = document.querySelector("#yourStockName3");
let yourOpen3 = document.querySelector("#yourOpen3");
let yourClose3 = document.querySelector("#yourClose3");

let searchButton3 = document.querySelector("#searchButton3");
let input3 = document.querySelector("#input3");

searchButton3.addEventListener("click", function (event) {
  let ticker = input3.value.toUpperCase();
  getStockData3(ticker);
});

function getStockData3(ticker) {
  let stockUrl = `https://api.polygon.io/v2/aggs/ticker/${ticker}/prev?adjusted=true&apiKey=ZIxeNYptpyEx7ttuoFfptrcihI53Y_lo`;
  fetch(stockUrl)
    .then(function (response) {
      return response.json();
    })

    .then(function (data) {
      console.log(data);

      if (data.resultsCount === 0) {
        yourStockName3.textContent = "Stock Not Found";

        yourOpen3.textContent = "";

        yourClose3.textContent = "";
      } else {
        yourStockName3.textContent = data.ticker;

        yourOpen3.textContent = "Open: " + "$" + data.results[0].o;

        yourClose3.textContent = "Close: " + "$" + data.results[0].c;

        saveStock("stock3", data.ticker);
      }
    });
}
let ticker3 = savedStock("stock3");
if (ticker3 != null) {
  getStockData3(ticker3);
}

//dictionary API setup

let word = document.querySelector("#word");
let wordType = document.querySelector("#wordType");
let definition = document.querySelector("#definition");
function randomWordData() {
  let randomWordUrl = `https://api.wordnik.com/v4/words.json/wordOfTheDay?api_key=zzy79quh09ugrg1shgdd2vkt6snleh2tr68h1qp7dma0h9qdy`;

  fetch(randomWordUrl)
    .then(function (response) {
      return response.json();
    })

    .then(function (data) {
      console.log(data);

      word.textContent = data.word;
      wordType.textContent = data.definitions[0].partOfSpeech;
      definition.textContent = data.definitions[0].text;
    });
}

randomWordData();

// adds date to hero
let dayOfWeek = dayjs();
let date = dayjs();
$("#dayOfWeek").text(dayOfWeek.format("dddd"));
$("#date").text(date.format("MMMM D, YYYY"));
