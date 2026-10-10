import * as THREE from "three";

// Flat or cylindrical screen. Arc-length parameterisation keeps UVs (and video texels) evenly spread along the curve.
export function makeScreenGeometry(w, h, radius = 0, segments = 64) {
  const g = new THREE.PlaneGeometry(w, h, radius ? segments : 1, 1);
  if (radius) {
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const th = p.getX(i) / radius;
      p.setX(i, radius * Math.sin(th));
      p.setZ(i, radius * (1 - Math.cos(th)));
    }
    g.computeVertexNormals();
  }
  return g;
}

export function fitAspect(w, h, aspect) {
  if (!aspect || !isFinite(aspect)) return [w, h];
  return aspect > w / h ? [w, w / aspect] : [h * aspect, h];
}
