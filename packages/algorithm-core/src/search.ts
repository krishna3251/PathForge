import {Grid} from './grid.js';
import {MinHeap} from './heap.js';
export type Algorithm='bfs'|'dfs'|'dijkstra'|'astar';
export function search(grid:Grid,start:number,goal:number,algorithm:Algorithm){
  if(!grid.cost(start)||!grid.cost(goal))throw new Error('Invalid endpoint');
  const begin=performance.now(); const order:number[]=[]; const parent=new Map<number,number>(); const distance=new Map([[start,0]]); const closed=new Set<number>();
  const weighted=algorithm==='dijkstra'||algorithm==='astar';
  const queue=[start]; let head=0; const heap=new MinHeap<number>(); heap.push(start,0);
  while(weighted?heap.size:algorithm==='dfs'?queue.length:head<queue.length){
    const n=weighted?heap.pop()!:algorithm==='dfs'?queue.pop()!:queue[head++];
    if(closed.has(n))continue;closed.add(n);order.push(n);if(n===goal)break;
    for(const next of grid.neighbors(n)){
      if(closed.has(next))continue;
      const d=distance.get(n)!+grid.cost(next);
      if(weighted?d>=(distance.get(next)??Infinity):distance.has(next))continue;
      distance.set(next,d);parent.set(next,n);
      if(weighted)heap.push(next,d+(algorithm==='astar'?grid.heuristic(next,goal):0));else queue.push(next);
    }
  }
  const path:number[]=[];if(closed.has(goal)){let n=goal;path.push(n);while(n!==start){n=parent.get(n)!;path.push(n);}path.reverse();}
  return {algorithm,found:closed.has(goal),path,order,pathLength:path.length?path.length-1:null,pathCost:path.length?distance.get(goal)!:null,executionTimeMs:performance.now()-begin};
}
