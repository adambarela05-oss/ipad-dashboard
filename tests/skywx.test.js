/* Forecast words -> what moves in the window (js/skywx.js). */
test('forecast words become the right weather', function () {
  function k(d, p) { var s = skyWeather(d, p); return s.kind + s.clouds + (s.wind ? 'w' : ''); }
  eq(k('Sunny'), 'clear0'); eq(k('Clear'), 'clear0'); eq(k('Mostly Sunny'), 'clear1'); eq(k('Partly Cloudy'), 'clear1');
  eq(k('Mostly Cloudy'), 'cloudy2'); eq(k('Cloudy'), 'cloudy3'); eq(k('Sunny and Breezy'), 'clear0w');
  eq(k('Rain Showers', 80), 'rain3'); eq(k('Showers And Thunderstorms Likely', 65), 'storm3'); eq(k('Light Snow', 90), 'snow3');
  eq(k('Patchy Fog'), 'fog0'); eq(k('Areas Of Blowing Dust'), 'fog0w'); eq(k(''), 'clear0'); eq(k(undefined), 'clear0');
});
test('a small chance of rain shows clouds, not rain', function () {
  eq(skyWeather('Slight Chance Rain Showers', 20).kind, 'cloudy'); eq(skyWeather('Chance Showers And Thunderstorms', 40).kind, 'cloudy');
  eq(skyWeather('Chance Rain Showers', 55).kind, 'rain');
});
