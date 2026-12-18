# Day2Day

Day2Day is dashboard that displays current data such as the current weather, stocks, and recent news articles. It also has a word of the day to sharpen your vocabulary.

## Description

For this project, the goal was to create a dashboard with multiple different widgets for users to view/interact with. Day2Day is mobile responsive.

## Usage

To navigate to the web application in your browser, click [here](https://anthonyjohnson101.github.io/recent-events-dashboard/)

![screenshot of web application](./assets/images/screenshot_of_website_desktop.jpg)
![screenshot of mobile application](./assets/images/screenshot_of_website_mobile.jpg)

## Credits

Collaborators include:

- [Anthony Johnson](https://github.com/AnthonyJohnson101)
- [Beatriz Rivard](https://github.com/Beatriz-Rivard)
- [Nikki Dallich](https://github.com/ndallich1)

## Features

Features for Day2Day include the following:

- "Tech Stocks" widget with an open and close price for:
  - AAPL
  - MSFT
- "Your Stocks" widget that includes search bars for the users to search for (3) of their favorite stocks. The stocks searched for will save to local storage and persist whenever the page is refreshed. These stocks will also have an open and close price displayed.
- "Word of the day" widget that includes a randomly generated word along with:
  - The type of word (noun, pronoun, verb, adjective)
  - Definition
- Weather data widget based on location that includes:
  - Current weather
  - "Feels like" temperature
  - High/low temperatures
- "Breaking News" widget that displays (3) recent news articles with links to navigate to the source webpage and read the full article

APIs used:

- Stocks: https://polygon.io/
- Word of the day: https://www.wordnik.com/
- Weather and city search: https://open-meteo.com/ (no API key required for this noncommercial dashboard)
- News: BBC News US & Canada RSS, with NPR News as a fallback, converted for browser access by https://rss2json.com/ (no API key required for basic requests)
- Geolocation API: browser based
