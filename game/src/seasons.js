// Petalbrook — seasons and weather. One job: the calendar, the sky palette per
// season, and the nightly weather roll.
import { DAYS_PER_SEASON, RAIN_CHANCE } from './config.js';
import { chance } from './random.js';

export const SEASONS = [
  {
    id: 'spring', name: 'Spring', color: '#7bc96f', dark: '#4a9e4f',
    skyTop: '#aee3f5', skyBottom: '#e8f7d9', sun: '#ffd93b',
    soilDry: '#b08954', soilMoist: '#7d5a33', soilWet: '#5d4126',
    grass: '#79c25f', grassDark: '#5da347',
  },
  {
    id: 'summer', name: 'Summer', color: '#f2b705', dark: '#d18f00',
    skyTop: '#7ec8f7', skyBottom: '#fdf3c4', sun: '#ffcf3d',
    soilDry: '#b98a4e', soilMoist: '#8a5f30', soilWet: '#684423',
    grass: '#6fbf4a', grassDark: '#55a336',
  },
  {
    id: 'autumn', name: 'Autumn', color: '#e07840', dark: '#b85c28',
    skyTop: '#f7c489', skyBottom: '#fbeed3', sun: '#ffb347',
    soilDry: '#a97a48', soilMoist: '#7d5530', soilWet: '#5f3f22',
    grass: '#c9a24b', grassDark: '#a9853a',
  },
  {
    id: 'winter', name: 'Winter', color: '#7fb3d5', dark: '#5b8db0',
    skyTop: '#c3d9ec', skyBottom: '#eef4f8', sun: '#fff3c4',
    soilDry: '#9a8a72', soilMoist: '#6f5f49', soilWet: '#544736',
    grass: '#a8b89a', grassDark: '#8a9a7d',
  },
];

export function seasonOfDay(day) {
  // day is 1-based, 1..28. Season changes every 7 days.
  return SEASONS[Math.min(SEASONS.length - 1, Math.floor((day - 1) / DAYS_PER_SEASON))];
}

export function seasonIndexOfDay(day) {
  return Math.min(SEASONS.length - 1, Math.floor((day - 1) / DAYS_PER_SEASON));
}

export function dayInSeason(day) {
  return ((day - 1) % DAYS_PER_SEASON) + 1;
}

// Roll the night's weather. Returns 'rain' or 'clear'.
export function rollWeather(rng, seasonId) {
  return chance(rng, RAIN_CHANCE[seasonId] ?? 0.15) ? 'rain' : 'clear';
}

// Short label for the calendar strip, e.g. "Day 3 · Summer".
export function dayLabel(day) {
  const s = seasonOfDay(day);
  return `Day ${day} · ${s.name}`;
}
