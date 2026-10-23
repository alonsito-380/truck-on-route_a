// Pure logic of the GPS simulator: moves along a route path and yields positions, stops and
// pauses. The CLI (scripts/simulate-gps.js) does the timing and the HTTP calls.
import { lengthMeters, pointAt } from '../../src/services/eta/routeGeometry.js';

const toRadians = (d) => (d * Math.PI) / 180;

/** Compass bearing in whole degrees (0-359) from one [lng, lat] to another. */
export function bearing([lng1, lat1], [lng2, lat2]) {
  const y = Math.sin(toRadians(lng2 - lng1)) * Math.cos(toRadians(lat2));
  const x =
    Math.cos(toRadians(lat1)) * Math.sin(toRadians(lat2)) -
    Math.sin(toRadians(lat1)) * Math.cos(toRadians(lat2)) * Math.cos(toRadians(lng2 - lng1));
  return Math.round(((Math.atan2(y, x) * 180) / Math.PI + 360) % 360) % 360;
}

/**
 * Options: speedKmh, intervalS, stopEveryM (0 = never), stopSeconds, startAtPct, pauseAtPct
 * (once, to demo "Sin señal"), pauseSeconds, loop.
 * step(now) returns { type: 'position', ... } | { type: 'pause', seconds } | { type: 'done' }.
 */
export function createRoutePlayer(path, options = {}) {
  const {
    speedKmh = 20,
    intervalS = 5,
    stopEveryM = 300,
    stopSeconds = 20,
    startAtPct = 0,
    pauseAtPct = null,
    pauseSeconds = 400,
    loop = false,
  } = options;

  const totalM = lengthMeters(path);
  const metersPerStep = (speedKmh / 3.6) * intervalS;
  const pauseAtM = pauseAtPct === null ? null : (totalM * pauseAtPct) / 100;
  const firstStopAfter = (progress) =>
    stopEveryM > 0 ? (Math.floor(progress / stopEveryM) + 1) * stopEveryM : Infinity;

  let progressM = (totalM * startAtPct) / 100;
  let nextStopM = firstStopAfter(progressM);
  let stoppedSeconds = 0;
  let pauseDone = false;
  let atEnd = false;
  let finished = false;
  let lastHeading = 0;

  function restart() {
    progressM = 0;
    nextStopM = firstStopAfter(0);
    stoppedSeconds = 0;
    atEnd = false;
  }

  function positionAt(now, speed) {
    const here = pointAt(path, progressM);
    const ahead = pointAt(path, Math.min(progressM + 5, totalM));
    if (ahead[0] !== here[0] || ahead[1] !== here[1]) lastHeading = bearing(here, ahead);
    return {
      type: 'position',
      lng: Number(here[0].toFixed(6)),
      lat: Number(here[1].toFixed(6)),
      heading: lastHeading,
      speedKmh: speed,
      recordedAt: now.toISOString(),
      progressM,
      totalM,
    };
  }

  function step(now = new Date()) {
    if (finished) return { type: 'done' };
    if (atEnd) {
      if (!loop) {
        finished = true;
        return { type: 'done' };
      }
      restart();
      return positionAt(now, 0);
    }
    if (pauseAtM !== null && !pauseDone && progressM >= pauseAtM) {
      pauseDone = true;
      return { type: 'pause', seconds: pauseSeconds, progressM };
    }
    if (stoppedSeconds > 0) {
      stoppedSeconds -= intervalS;
      return positionAt(now, 0);
    }

    progressM += metersPerStep;
    if (pauseAtM !== null && !pauseDone && progressM > pauseAtM) progressM = pauseAtM;
    if (progressM >= nextStopM && nextStopM < totalM) {
      progressM = nextStopM;
      nextStopM += stopEveryM;
      stoppedSeconds = stopSeconds;
    }
    if (progressM >= totalM) {
      progressM = totalM;
      atEnd = true;
    }
    return positionAt(now, speedKmh);
  }

  return { step, totalM };
}
