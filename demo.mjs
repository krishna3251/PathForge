import {Grid} from './dist/grid.js';import {search} from './dist/search.js';
const g=new Grid([[1,9,1],[1,1,1]]);for(const a of ['bfs','dfs','dijkstra','astar'])console.log(search(g,0,2,a));
