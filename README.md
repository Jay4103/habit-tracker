# Habit tracker

A habit tracker and day planner in plain HTML, CSS and JavaScript modules, with no build step and no dependencies. It has a gray liquid-glass look with blue icons.

- **Today**: tap a habit picture (a glass of water, the moon, a bolt, a book) to log it. You also get a year of "habits on track" squares, a daily thought, a plan split into morning, afternoon and evening that you can drag between, a to-do list, and a box that sorts loose notes into your plan or to-do list.
- **Week**: a 7-day calendar. Drag activities onto it, move blocks, and pull a block's edge to resize it.
- **Goals**: a tree of yearly goals and their steps. Tap to add steps or mark them done, and drag to reorder.
- **Insights**: charts from a week to a year, plus a calendar of good days.
- **Habits & settings**: add, remove and reorder habits, and change daily goals.

This is a layout preview. It starts with sample data and keeps changes in memory only, so nothing is saved.

## Run it

Browsers don't load ES modules from `file://`, so serve the folder:

```
python -m http.server 8000
```

Then open http://localhost:8000.

## Make it yours

In `lib.js`:

- `WORK` and `FIXED` block out fixed hours on chosen weekdays. They are empty by default.
- `holidays(year)` returns your region's public holidays by date.
- `TIME_OFF` lists date ranges that are days off.
- `sample()` holds the starting habits, plans and goals.

When you change the scripts, bump `?v=` in the import map in `index.html` so browsers load the new files.

## Self-check

```
node test.mjs
```
