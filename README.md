# 🧩 Block Puzzle

<p align="center">
  <img src="screenshots/menu.png" alt="Block Puzzle main menu over a game in progress" width="380">
</p>

A falling-block puzzle game with a dark, minimal design, built with HTML, CSS and vanilla JavaScript. No libraries, no audio files.

## Features
- Pieces fall one at a time and speed up as you play (every 8 lines or every 45 seconds)
- Three difficulty levels: Easy, Normal and Hard
- Main menu with New game, Records (top 5 scores), Difficulty and sound settings
- Animated spawns, lock pulses, line-clear bursts and a screen shake on hard drop
- Soundtrack and sound effects generated live with the Web Audio API
- Next-piece preview, ghost piece, pause and resume
- Works with keyboard and with on-screen buttons on phones
- Scores and settings saved in localStorage

## Controls
| Key | Action |
|-----|--------|
| ← → | Move |
| ↑ or X | Rotate |
| ↓ | Soft drop |
| Space | Hard drop |
| P or Esc | Pause |

## Play Online
https://roomanabbasi.github.io/block-puzzle/

## How to Run
Download the files into one folder and open `index.html` in your browser.

## Files
- `index.html` — layout
- `style.css` — dark theme and animations
- `app.js` — game logic, rendering, menu and audio

## Tech Stack
HTML5 Canvas · CSS3 · JavaScript · Web Audio API
