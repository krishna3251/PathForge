import { graphLessons, graphDemo } from "./search.mjs";
import { learner } from "./learner.js";
import { names, incident, dispatch } from "./navigation.mjs";
import { assessPass, stoppingDistance } from "./driving.mjs";

const $ = (id) => document.getElementById(id);
const lessons = [
  {
    name: "Overtaking",
    question: "Can the SUV pass in time?",
    intro:
      "The mint SUV is catching a blue truck. It has 48 metres before the junction. A pass must include the trip back into its lane.",
    options: ["Pass the truck", "Stay behind"],
    answer: 0,
    hint: "Compare the space needed for both lane changes with the space available.",
    explain:
      "The SUV needs about 46 m. It moves out, clears the truck and returns before Circle. Watch the turn indicators.",
    seconds: 5.3,
    compare: "Try a faster truck",
    other:
      "At 6 m/s the truck is harder to catch. There is no longer room to merge, so the SUV follows.",
  },
  {
    name: "Braking",
    question: "What if speed doubles?",
    intro:
      "At the same braking strength, what happens to the distance needed to stop? Ignore reaction time for this experiment.",
    options: ["Twice as far", "Four times as far"],
    answer: 1,
    hint: "The formula uses speed multiplied by itself.",
    explain:
      "Stopping distance is speed² ÷ (2 × braking strength). At 10 m/s and 3.3 m/s² it is 15.2 m. Change the speed below to test the formula.",
    seconds: 4,
    compare: "Double the test speed",
    other:
      "At 20 m/s the same calculation gives 60.6 m. The orange bar grows to four times its original length. The slider controls the calculation only.",
  },
  {
    name: "A* routing",
    question: "What happens if a road closes?",
    intro:
      "Look at the mint route between Circle and Market. Predict what A* will do when that connection closes.",
    options: ["Take another road", "Wait for reopening"],
    answer: 0,
    hint: "Each junction is a node. A closed road removes a connection.",
    explain:
      "A* adds the cost so far to the estimated distance left. It skips the blocked connection and finds a route via Gardens and Stadium.",
    seconds: 2.5,
    compare: "Reopen the road",
    other:
      "The direct link costs less again. Compare the new route with the detour.",
  },
  {
    name: "Right of way",
    question: "Who moves first?",
    intro:
      "An emergency SUV needs a green light at Market. A pedestrian crossing is already active there.",
    options: ["The SUV", "The pedestrians"],
    answer: 1,
    hint: "Emergency priority cannot cancel an active walk phase.",
    explain:
      "All approaches stay red for five seconds while people cross. The emergency SUV can request priority after they clear.",
    seconds: 2.5,
    compare: "Finish the crossing",
    other:
      "The walk phase has ended. Vehicles can enter when the signal and exit lane allow it.",
  },
  ...graphLessons,
];
export function classroom({ reset, play, view, scene, walk }) {
  let index = 0,
    stop = 0,
    guided = true;
  const demo = graphDemo(scene);
  lessons.forEach((l, i) => {
    const b = document.createElement("button");
    b.onclick = () => prepare(i);
    $("chapters").append(b);
  });
  const marks = learner((set) => {
    $("progress").textContent = set.size + " / " + lessons.length;
    $("progressBar").value = set.size;
    Array.from($("chapters").children).forEach(
      (b, i) =>
        (b.textContent =
          (set.has(i) ? "✓ " : "") + (i + 1) + " " + lessons[i].name),
    );
  });
  function mode(on) {
    guided = on;
    $("lesson").hidden = !on;
    $("free").hidden = on;
    $("whybox").hidden = false;
    $("learn").setAttribute("aria-pressed", on);
    $("explore").setAttribute("aria-pressed", !on);
    stop = 0;
  }
  function prepare(i) {
    mode(true);
    index = i;
    reset(false);
    view(i >= 2 ? "orbit" : "study");
    $("rate").value = "1";
    const l = lessons[i];
    $("board").hidden = i < 4;
    $("whybox").hidden = i >= 4;
    if (i >= 4) {
      demo(l);
      view("map");
    }
    document.querySelector("aside").scrollTop = 0;
    $("map").hidden = i < 4;
    $("question").textContent = l.question;
    $("intro").textContent = l.intro;
    $("answers").replaceChildren();
    $("feedback").textContent = "";
    $("feedback").hidden = true;
    $("after").hidden = true;
    $("compare").textContent = l.compare;
    $("compare").disabled = false;
    $("speedLab").hidden = true;
    $("testSpeed").value = 10;
    $("testSpeed").oninput();
    $("nextLesson").textContent = i === 3 ? "Explore freely" : "Next lesson →";
    for (const [k, label] of l.options.entries()) {
      const b = document.createElement("button");
      b.textContent = label;
      b.onclick = () => {
        $("feedback").hidden = false;
        if (k !== l.answer) {
          $("feedback").textContent = "Try again. " + l.hint;
          b.disabled = true;
          return;
        }
        $("feedback").textContent = "Correct. " + l.explain;
        $("answers").replaceChildren();
        $("after").hidden = false;
        $("speedLab").hidden = i !== 1;
        marks(i);
        if (index < 4) run(false);
        else {
          demo(l);
          view("map");
          $("board").scrollIntoView({ block: "nearest" });
        }
      };
      $("answers").append(b);
    }
    Array.from($("chapters").children).forEach((b, j) =>
      b.setAttribute("aria-pressed", j === i),
    );
    $("checks").hidden = i !== 0;
  }
  function run(compare) {
    reset(false);
    const s = scene(),
      l = lessons[index];
    if (index === 0 && compare) s.cars[1].v = s.truckSpeed = 6;
    s.preview = assessPass(s.cars[0], s.cars[1], [s.cars[1]], true);
    if (index === 1) s.allowPass = false;
    if (index === 2) {
      view("orbit");
      if (!compare) incident(s);
    } else if (index === 3) {
      walk(5);
      dispatch(s);
    } else view("study");
    $("rate").value = index === 0 ? ".5" : "1";
    stop = index === 3 && compare ? 6 : l.seconds;
    play(true);
  }
  $("testSpeed").oninput = () => {
    const speed = Number($("testSpeed").value);
    const metres = stoppingDistance(speed);
    $("math").value = metres;
    $("formula").textContent = speed + " m/s  →  " + metres.toFixed(1) + " m";
  };
  $("compare").onclick = () => {
    $("feedback").textContent = lessons[index].other;
    if (index >= 4) {
      demo(lessons[index], true);
      view("map");
    } else if (index === 1) {
      $("testSpeed").value = 20;
      $("testSpeed").oninput();
    } else run(true);
    $("compare").disabled = true;
  };
  $("repeat").onclick = () => prepare(index);
  $("nextLesson").onclick = () =>
    index === lessons.length - 1 ? $("explore").click() : prepare(index + 1);
  $("learn").onclick = () => prepare(index);
  $("explore").onclick = () => {
    mode(false);
    $("map").hidden = true;
    reset(true);
  };
  $("reset").onclick = () => (guided ? prepare(index) : reset(true));
  prepare(0);
  return {
    tick() {
      if (stop && scene().time >= stop - 1e-6) {
        stop = 0;
        play(false);
        return true;
      }
      return false;
    },
    report(s, c) {
      const truck = s.cars[1],
        check =
          s.preview ?? c.check ?? assessPass(c, truck, [truck], s.allowPass);
      $("distance").textContent =
        Number.isFinite(check.needed) && check.needed < 500
          ? check.needed.toFixed(1) + " m"
          : "Too far";
      $("room").textContent = check.room.toFixed(1) + " m";
      $("act").textContent = s.lights.some((l) => l.walk)
        ? "Pedestrians crossing"
        : s.time === 0
          ? "Ready to predict"
          : c.action;
      $("why").textContent = explain(s, c);
      $("accel").textContent = c.aLong.toFixed(1) + " m/s²";
      $("pathLabel").textContent = c.plan.map((n) => names[n]).join(" → ");
    },
  };
}
function explain(s, c) {
  if (!s.time)
    return "Press Run to explore, or choose an answer to start the demonstration.";
  if (s.lights.some((l) => l.walk))
    return "People are crossing. The junction blocks entry until the walk timer ends.";
  if (c.pass)
    return c.stage === "return"
      ? "The rear bumper has cleared the truck. The SUV can now return."
      : c.stage === "out"
        ? "The passing lane is clear. Steering builds gradually."
        : "The SUV is gaining distance before merging back.";
  if (c.curve)
    return "Only one vehicle enters at a time. Tighter curves reduce the target speed.";
  if (c.action === "Preparing to move")
    return "The driver takes a moment to react before moving out of a queue.";
  if (s.rain && c.action === "Following")
    return "Wet roads mean a longer following gap. The SUV waits behind traffic.";
  if (c.action === "Following")
    return (
      (c.check?.reason || "Traffic ahead") +
      ". The SUV adjusts speed to leave a gap."
    );
  if (c.action === "Signal ahead")
    return "The light is changing or red. The SUV brakes before the stop line.";
  if (c.action === "Waiting for traffic")
    return "Another driver has priority. The SUV waits until the exit is clear.";
  if (c.action === "Slowing for a turn")
    return "The approach speed falls as the distance to the junction shrinks.";
  if (c.action === "Yielding to walkers")
    return "A pedestrian has requested the crossing. The SUV prepares to stop.";
  return c.emergency
    ? "Emergency mode requests a green light at the next signal."
    : "A clear road lets the SUV accelerate toward its cruising speed.";
}
