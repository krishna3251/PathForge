// Hold the fleet and initial positions constant, change only the controller.
import { city, dt, tick } from "./lab/streets.mjs";
const rows = [];
for (const vehicles of [16, 32, 48, 64]) {
  for (const adaptive of [false, true]) {
    const sim = city(vehicles);
    sim.adaptive = adaptive;
    for (let i = 0; i < 60 / dt; i++) tick(sim);
    rows.push({
      vehicles,
      signals: adaptive ? "Adaptive" : "Fixed",
      crossings: sim.lights.reduce((total, l) => total + l.passed, 0),
      meanStoppedSeconds: Number((sim.delay / vehicles).toFixed(2)),
    });
  }
}
console.table(rows);
