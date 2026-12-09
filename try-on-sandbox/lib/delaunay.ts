export type MeshPoint = { x: number; y: number };
export type Triangle = [number, number, number];

export function triangulate(points: MeshPoint[]): Triangle[] {
  if (points.length < 3) return [];
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const point of points) {
    minX = Math.min(minX, point.x);
    minY = Math.min(minY, point.y);
    maxX = Math.max(maxX, point.x);
    maxY = Math.max(maxY, point.y);
  }
  const dx = Math.max(1, maxX - minX);
  const dy = Math.max(1, maxY - minY);
  const delta = Math.max(dx, dy) * 20;
  const midX = (minX + maxX) / 2;
  const midY = (minY + maxY) / 2;
  const extra: MeshPoint[] = [
    { x: midX - delta, y: midY - delta },
    { x: midX + delta, y: midY - delta },
    { x: midX, y: midY + delta },
  ];
  const all = points.concat(extra);
  const n = points.length;
  let triangles: Triangle[] = [[n, n + 1, n + 2]];

  for (let i = 0; i < n; i++) {
    const point = all[i];
    const bad: Triangle[] = [];
    for (const triangle of triangles) {
      if (insideCircumcircle(point, all[triangle[0]], all[triangle[1]], all[triangle[2]])) bad.push(triangle);
    }
    const edges: Array<[number, number]> = [];
    for (const triangle of bad) {
      pushEdge(edges, triangle[0], triangle[1]);
      pushEdge(edges, triangle[1], triangle[2]);
      pushEdge(edges, triangle[2], triangle[0]);
    }
    triangles = triangles.filter((triangle) => !bad.includes(triangle));
    for (const edge of edges) triangles.push([edge[0], edge[1], i]);
  }

  const result: Triangle[] = [];
  for (const triangle of triangles) {
    if (triangle[0] >= n || triangle[1] >= n || triangle[2] >= n) continue;
    const area = signedArea(all[triangle[0]], all[triangle[1]], all[triangle[2]]);
    if (Math.abs(area) < 0.01) continue;
    result.push(area > 0 ? triangle : [triangle[0], triangle[2], triangle[1]]);
  }
  return result;
}

function pushEdge(edges: Array<[number, number]>, a: number, b: number) {
  const index = edges.findIndex((edge) => (edge[0] === a && edge[1] === b) || (edge[0] === b && edge[1] === a));
  if (index >= 0) edges.splice(index, 1);
  else edges.push([a, b]);
}

function signedArea(a: MeshPoint, b: MeshPoint, c: MeshPoint) {
  return (b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x);
}

function insideCircumcircle(p: MeshPoint, a: MeshPoint, b: MeshPoint, c: MeshPoint) {
  const ax = a.x - p.x;
  const ay = a.y - p.y;
  const bx = b.x - p.x;
  const by = b.y - p.y;
  const cx = c.x - p.x;
  const cy = c.y - p.y;
  const det = (ax * ax + ay * ay) * (bx * cy - cx * by) - (bx * bx + by * by) * (ax * cy - cx * ay) + (cx * cx + cy * cy) * (ax * by - bx * ay);
  const orient = a.x * (b.y - c.y) + b.x * (c.y - a.y) + c.x * (a.y - b.y);
  if (Math.abs(orient) < 1e-8) return false;
  return det * orient > 0;
}
