# Probe 1: Steering

An exploratory proof of concept from the research project [Native Interactions](https://native-interactions.github.io/): films that you steer by dragging and by typing.

**Open the probe: <https://native-interactions.github.io/probe1-steering/>** (it needs a wide screen)

Type a title, a plot you half remember, a person, a mood, or a direction like "darker". What the probe is sure of happens at once and can be undone. A guess is shown first, and you can correct it in your own words. It is an experiment and not a product. It does not measure or prove anything. [What is this?](https://native-interactions.github.io/probe1-steering/about/) says more.

## What it builds on

- **Sherlock**, by Felix Kalkuhl and Paul Schwarz (FH Potsdam, 2023)
- **Movie Tuner**, by Jesse Vig, Shilad Sen and John Riedl, described in [The Tag Genome](https://doi.org/10.1145/2362394.2362395) (2012)
- [Who Does the Translating?](https://nativeui.substack.com/p/who-does-the-translating), the first essay of Native Interactions, and the work it credits

## Data and pictures

This application uses TMDB and the TMDB APIs but is not endorsed, certified, or otherwise approved by TMDB. Film pictures are loaded from TMDB and are not in this repository. The scores of the films are a language model's estimates.

## Run it on your computer

Needs Node 22 or newer.

```bash
npm install
npm run dev
```

Titles, names and directions work without anything else. Plots and moods need the relay in `worker/`, which runs on Cloudflare.

## Reuse

The concept is public to read and not licensed for reuse.
