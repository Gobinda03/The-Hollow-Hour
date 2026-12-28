/**
 * main.js
 * Application entry point for THE HOLLOW HOUR.
 */

import './styles/tokens.css';
import './styles/global.css';
import './styles/menus.css';
import './styles/hud.css';
import './styles/puzzles.css';

import { GameEngine } from './core/GameEngine.js';
import { UIManager } from './ui/UIManager.js';

const canvas = document.getElementById('game-canvas');
const uiRoot = document.getElementById('ui-root');

const engine = new GameEngine(canvas);
const ui = new UIManager(uiRoot, engine);

// Expose clean debug handle for QA inspection if needed
window.__HOLLOW_HOUR__ = { engine, ui };

// Prevent accidental double-tap zoom / context menu on mobile gameplay
document.addEventListener('contextmenu', (e) => {
  if (engine.mode === 'playing') e.preventDefault();
});
