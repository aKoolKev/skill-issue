// The app's name, in one place: the header and every browser tab title.
export const APP_NAME = 'Skill Issue';

// Every page's tab title ends with the app's name, e.g. "Sign in · My App";
// with nothing given it's just the name.
/** @param {...string} parts most specific first */
export const pageTitle = (...parts) => [...parts, APP_NAME].join(' · ');
