import basics from './basics.js';
import logic from './logic.js';
import data from './data.js';
import quality from './quality.js';
import speed from './speed.js';
import security from './security.js';
import distributed from './distributed.js';
import design from './design.js';

export const challenges = [...basics, ...logic, ...data, ...quality, ...speed, ...security, ...distributed, ...design];
export const findChallenge = (id) => challenges.find((c) => c.id === id);
