# Lesson 8 · When should a traffic light switch?

[Download the offline lab](https://github.com/krishna3251/PathForge/raw/refs/heads/main/examples/PathForge-v0.6.zip). Extract the entire folder and open **City.html** in a WebGL 2 browser. The **Alpine Valley** link opens the existing pathfinding lab. The editable Blender file is optional.

## 1. Run a fair experiment

1. Set the fleet to 32. Pause, choose **Fixed** and press **Reset**.
2. Click **Junction** to watch the northwest crossing. Each click cycles to another junction. Use **+1 s** to advance one second at a time.
3. Watch the amber phase and the pause before the next green. The controller waits until the previous vehicles have cleared the intersection.
4. Compare the counters after one simulated minute. Reset, choose **Adaptive** and repeat. Changing the policy while running preserves earlier measurements, so reset before making comparisons.
5. Try **Next vehicle** to follow another driver. Use **Dusk** to change the lighting. **Eco** limits pixel density, disables sun shadows and caps rendering near 30 FPS.

Run `node city-bench.mjs` for exact 60-second trials with identical starting conditions.

| Vehicles | Fixed crossings | Adaptive crossings | Fixed stop time per vehicle | Adaptive stop time per vehicle |
| ---: | ---: | ---: | ---: | ---: |
| 16 | 55 | 57 | 4.17 s | 1.07 s |
| 32 | 96 | 99 | 8.13 s | 6.86 s |
| 48 | 131 | 135 | 9.62 s | 8.47 s |
| 64 | 142 | 141 | 13.05 s | 12.43 s |

A crossing counts one pass over a junction centre. A vehicle can cross several times. Stop time counts time below 0.5 m/s, including startup. At 64 vehicles, adaptive signals reduced waiting while fixed signals moved one more vehicle through a junction. Which measure matters more depends on your goal.

## 2. Build the city from geometry

[Blender Python](../blender/city.py) lays out two rounded boulevards and samples potential building plots. A plot near a road is rejected. A seeded random generator picks the dimensions, floors and facade colours. Seed 42 produces 99 buildings. Blender saves an editable block model and writes a compact layout to [blocks.json](../lab/blocks.json).

[Three.js](../lab/district.js) reads those transforms and adds windows, trees, pavements, streetlights, signals, markings and a central plaza. It uses repeated copies of shared geometry called instances. This reduces the number of drawing commands. The Blender model contains the base roads and architecture. The web renderer supplies street details and traffic.

## 3. Represent roads as directed lanes

[The model](../lab/streets.mjs) stores each vehicle's distance around a loop in metres. Straight sections use that distance directly. On a circular bend, distance divided by radius gives an angle in radians. The same function places markings, cars and cameras.

Two two-way roads give four directed lanes. Cars follow their assigned loop through intersections. They keep the same order, so each car can remember the vehicle ahead instead of searching for its neighbour every frame. The closest gap wraps around the end of the loop. The four junctions are shared by crossing lanes. City vehicles do not change lanes or turn onto the other road. The valley remains available for destination routing.

## 4. Give a traffic light memory

A finite state machine remembers the active direction, phase and elapsed time. The sequence is green, amber, all red, then green for the other direction.

- Fixed holds green for 12 seconds.
- Adaptive holds green for at least 8 and at most 18 seconds. It checks incoming vehicles within 38 metres and counts vehicles below 2 m/s within 45 metres as queued. When opposing traffic is approaching, it can switch early if the current approach is empty or the opposing queue exceeds current demand by more than one.
- Amber lasts three seconds. A driver too near to brake comfortably may proceed. Both directions then remain red for at least one second and until the junction clears.

## 5. Move the vehicles

The simulation uses 60 physics steps per simulated second. Every driver calculates an acceleration command from the same snapshot before any vehicle moves. A driver considers current speed, the gap ahead and how fast that gap is shrinking. A red light acts like a stationary vehicle at the stop line. A final distance limit prevents a vehicle from advancing through the gap in one step.

Vehicles slow for curves and have separate acceleration and braking limits. A spring returns the body toward its resting height after a road seam. Damping removes energy so the bounce settles. Acceleration pitches the body and turns produce a slight lean. [The renderer](../lab/motors.js) rotates and steers wheels, changes brake lights and substitutes simpler distant models. This is a simplified driving simulation, with visual suspension and no tyre-contact or crash solver.

## 6. Build and verify

Use Node.js 22 or 24. Run `npm ci`, `npm test`, then `npm run lab`. Open `generated/City.html`. To regenerate the block layout, run `npm run city` with Blender on PATH, then rebuild the lab. To try a different layout, run `blender -b --factory-startup --python-exit-code 1 -P blender/city.py -- 73` before rebuilding. This replaces the generated layout and model.

[Automated checks](../tests/city.test.mjs) verify plot clearance, lane continuity, vehicle gaps, intersection access, progress and reproducibility. They cover specific scenarios and cannot establish road safety outside this simulated model.
