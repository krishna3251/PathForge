import { planner } from "./planner.mjs";
const solve = planner();
self.onmessage = ({ data }) => {
  try {
    self.postMessage({ seq: data.seq, ...solve(data) });
  } catch (e) {
    self.postMessage({ seq: data.seq, error: e.message });
  }
};
