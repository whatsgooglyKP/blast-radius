// Entry points referenced from manifest.yml.
export { handler } from './resolvers';
export { settingsHandler } from './resolvers/settings';
export { run as mergeCheck } from './mergeCheck';
