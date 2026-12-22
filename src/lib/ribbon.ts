// Each cross section of the knot is an ellipse on a gently scooped plane.
// The shared frame is small enough to also use for the Canvas renderer.
const { PI, sin, cos, hypot } = Math;
const rings = 384;
const stride = 11;
const sections = 48;
const step = (2 * PI) / rings;

function makeKnot() {
  const data = new Float32Array((rings + 2) * stride);
  const bounds = new Float32Array(4);
  function update(time: number, seed: number) {
    const turn = 0.37 + 0.24 * sin(time * 0.33 + seed) + 0.44 * sin(seed);
    const pitch = 0.18 * sin(time * 0.44 + seed * 2);
    const yaw = 0.24 * cos(time * 0.35 + seed);
    const c = cos(turn),
      s = sin(turn);
    const amplitude = 0.95 + 0.08 * sin(seed * 3 + time * 0.49);
    for (let i = 0; i < rings; i++) {
      const t = i * step;
      const a = amplitude * sin(t) + 2 * sin(2 * t);
      const b = amplitude * cos(t) - 2 * cos(2 * t);
      const z = 1.01 * sin(3 * t);
      const x = a * c - b * s;
      const y = a * s + b * c;
      const d = y * sin(pitch) + z * cos(pitch);
      const j = i * stride;
      data[j] = x * cos(yaw) + d * sin(yaw);
      data[j + 1] = y * cos(pitch) - z * sin(pitch);
      data[j + 2] = d * cos(yaw) - x * sin(yaw);
    }
    let left = Infinity,
      right = -Infinity,
      bottom = Infinity,
      top = -Infinity;
    for (let i = 0; i < rings; i++) {
      const j = i * stride;
      const t = i * step;
      const dx = amplitude * cos(t) + 4 * cos(2 * t),
        dy = -amplitude * sin(t) + 4 * sin(2 * t),
        dz = 3.03 * cos(3 * t);
      const screen = hypot(dx, dy),
        length = hypot(screen, dz);
      const x = (dx * c - dy * s) / screen,
        y = (dy * c + dx * s) / screen,
        h = dz / length,
        v = screen / length;
      const twist =
        0.69 +
        0.6 * sin(3 * t - 0.48 * time + seed) +
        0.33 * sin(2 * t + 0.32 * time + seed * 2);
      const u = cos(twist),
        w = sin(twist);
      const width = 0.635 + 0.045 * cos(3 * t) + 0.04 * sin(t + seed);
      // Rotate the width and thickness axes around the tangent.
      data[j + 3] = width * (-y * u - x * h * w);
      data[j + 4] = width * (x * u - y * h * w);
      data[j + 5] = width * v * w;
      data[j + 6] = y * w - x * h * u;
      data[j + 7] = -x * w - y * h * u;
      data[j + 8] = v * u;
      for (let k = j + 3; k <= j + 6; k += 3) {
        const d = data[k + 1] * sin(pitch) + data[k + 2] * cos(pitch);
        data[k + 1] = data[k + 1] * cos(pitch) - data[k + 2] * sin(pitch);
        data[k + 2] = d * cos(yaw) - data[k] * sin(yaw);
        data[k] = data[k] * cos(yaw) + d * sin(yaw);
      }
      data[j + 9] = t;
      let distance = 6;
      // Estimate soft shadow from nearby, higher portions of the knot.
      for (let l = 0; l < rings * stride; l += stride * 4) {
        const depth = data[l + 2] - data[j + 2];
        if (depth < 0.6) continue;
        const sx = data[l] - data[j] + 0.12 * depth,
          sy = data[l + 1] - data[j + 1] - 0.18 * depth;
        distance = Math.min(
          distance,
          sx * sx + sy * sy + 2 * Math.max(0, 1.35 - depth) ** 2,
        );
      }
      data[j + 10] = Math.exp(-distance * 1.1);
      const rx = Math.abs(data[j + 3]),
        ry = Math.abs(data[j + 4]);
      left = Math.min(left, data[j] - rx);
      right = Math.max(right, data[j] + rx);
      bottom = Math.min(bottom, data[j + 1] - ry);
      top = Math.max(top, data[j + 1] + ry);
    }
    data.set(data.subarray(0, 2 * stride), rings * stride);
    bounds[0] = (left + right) * 0.5;
    bounds[1] = (bottom + top) * 0.5;
    bounds[2] = 1.72 / (right - left);
    bounds[3] = 1.68 / (top - bottom);
  }
  return { data, bounds, update };
}

const vertex = `#version 300 es
layout(location=0) in vec3 center;
layout(location=1) in vec3 widthAxis;
layout(location=2) in vec3 normal;
layout(location=3) in float angle;
layout(location=4) in vec3 nextCenter;
layout(location=5) in vec3 nextWidth;
layout(location=6) in vec3 nextNormal;
layout(location=7) in vec3 endCenter;
layout(location=8) in vec3 endWidth;
layout(location=9) in vec3 endNormal;
layout(location=10) in float occlusion;
layout(location=11) in float nextOcclusion;
out float shade;
uniform vec4 bounds;
out vec3 N;
out vec3 T;
out vec3 position;
out vec2 uv;
const float pi=3.14159265;
void main(){
  float a=float(gl_VertexID / 2)*(2.0*pi/${sections}.0);
  float k=float(gl_VertexID % 2);
  float u=cos(a), v=sin(a);
  float f=0.065*v + 0.15*u*u;
  vec3 start=center+widthAxis*u+normal*f;
  vec3 mid=nextCenter+nextWidth*u+nextNormal*f;
  vec3 end=endCenter+endWidth*u+endNormal*f;
  position=mix(start,mid,k);
  T=normalize(mix(mid-start,end-mid,k));
  vec3 across=-v*mix(widthAxis,nextWidth,k) + (0.065*u-0.30*u*v)*mix(normal,nextNormal,k);
  N=normalize(cross(T,across));
  shade=mix(occlusion,nextOcclusion,k);
  uv=vec2(angle+k*(2.0*pi/${rings}.0),u);
  gl_Position=vec4((position.xy-bounds.xy)*bounds.zw,-position.z*0.35,1.);
}`;

const fragment = `#version 300 es
precision highp float;
in float shade;
in vec3 N;
in vec3 T;
in vec3 position;
in vec2 uv;
uniform float time;
uniform float day;
out vec4 color;
float bell(float x, float width) {
  float d=x/width;
  return exp(-d*d);
}
void main() {
  vec3 n=normalize(N), t=normalize(T);
  if(n.z<0.) n=-n;
  vec3 r=reflect(vec3(0.,0.,-1.),n);
  float u=uv.y, a=uv.x;
  float drift=sin(2.*a-time*0.64+u*0.9);
  float warmth=smoothstep(0.06,1.14,sin(a+time*0.21+0.8)+0.4*drift+.25*u);
  float sky=0.5+0.5*cos(3.*a+time*0.33+u*1.6);
  vec3 base=mix(vec3(.46,.29,.88), vec3(.40,.63,.94),sky);
  base=mix(base,vec3(1.,.51,.37),warmth);
  vec3 tint=mix(vec3(.87,.86,1.),vec3(1.,.82,.53),warmth);
  float key=dot(n,normalize(vec3(-.5,.85,.45)));
  float band=dot(r,vec3(.54,.72,.42))+.13*drift;
  float sheen=bell(band-.46,.36)+.58*bell(band+.68,.21);
  float glint=bell(band-.63,.085)+.55*bell(band+.81,.06);
  float rim=pow(1.-n.z,3.);
  float high=bell(t.y+0.28,.38);
  vec3 silk=base*(.48+.29*key+.14*position.z) + tint*(.27*sheen+.16*glint+.48*rim+.17*high);
  silk+=vec3(.20,.10,.39)*bell(key+.7,.34);
  silk+=.16*vec3(.32,.08,.54);
  float light=(.94+.14*position.z)*(1.-.64*shade);
  silk=mix(vec3(.10,.055,.20),silk,light);
  // Fade individual threads out when they are smaller than a pixel.
  float px=fwidth(u);
  float fine=1.-smoothstep(.004,.016,px);
  float thread=cos(144.*u)*.095*(1.-smoothstep(.016,.039,px))+cos(409.*u)*.11*fine;
  silk*=1.+thread;
  float line=bell(fract(u*12.+.5)-.5,.11+px*2.)*(1.-smoothstep(.024,.06,px));
  silk+=line*tint*(.084+.06*high);
  silk+=tint*(.22+.25*high)*bell(abs(u)-.91,.013+px*.35);
  float edge=smoothstep(.956,1.,abs(u));
  silk=mix(silk,tint*(.74+.36*sheen),edge*.86);
  silk*=1.-.12*day;
  color=vec4(silk,1.);
}`;

export function createRibbon(canvas: HTMLCanvasElement) {
  const gl = canvas.getContext("webgl2", {
    alpha: true,
    antialias: true,
    depth: true,
  });
  if (!gl) return canvasRibbon(canvas);
  const program = gl.createProgram();
  if (!program) return;
  for (const [type, source] of [
    [gl.VERTEX_SHADER, vertex],
    [gl.FRAGMENT_SHADER, fragment],
  ] as const) {
    const shader = gl.createShader(type);
    if (!shader) {
      gl.deleteProgram(program);
      return;
    }
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    gl.attachShader(program, shader);
    gl.deleteShader(shader);
  }
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    console.warn(gl.getProgramInfoLog(program));
    gl.deleteProgram(program);
    return;
  }
  gl.useProgram(program);
  const buffer = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
  const knot = makeKnot();
  gl.bufferData(gl.ARRAY_BUFFER, knot.data.byteLength, gl.DYNAMIC_DRAW);
  // One strip between two rings, with a third ring for the outgoing tangent.
  [0, 3, 6, 9, 11, 14, 17, 22, 25, 28, 10, 21].forEach((offset, location) => {
    gl.enableVertexAttribArray(location);
    gl.vertexAttribPointer(
      location,
      location === 3 || location >= 10 ? 1 : 3,
      gl.FLOAT,
      false,
      stride * 4,
      offset * 4,
    );
    gl.vertexAttribDivisor(location, 1);
  });
  const bounds = gl.getUniformLocation(program, "bounds");
  const seconds = gl.getUniformLocation(program, "time");
  const theme = gl.getUniformLocation(program, "day");
  gl.enable(gl.DEPTH_TEST);
  return {
    draw(time: number, seed: number, day: boolean) {
      knot.update(time, seed);
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      gl.bufferSubData(gl.ARRAY_BUFFER, 0, knot.data);
      gl.uniform4fv(bounds, knot.bounds);
      gl.uniform1f(seconds, time);
      gl.uniform1f(theme, day ? 1 : 0);
      gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, (sections + 1) * 2, rings);
    },
    dispose() {
      gl.useProgram(null);
      gl.deleteBuffer(buffer);
      gl.deleteProgram(program);
    },
  };
}

// Without WebGL, draw the same knot as strands of silk, back to front.
function canvasRibbon(canvas: HTMLCanvasElement) {
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  const { data, bounds, update } = makeKnot();
  function fiberColor(j: number, side: number, time: number, day: boolean) {
    const t = data[j + 9];
    const warm = Math.min(
      1,
      Math.max(0, sin(t + time * 0.21 + 0.8) + 0.22 * side),
    );
    const shine = cos(side * 4 + t * 3 - time * 0.5);
    const light =
      (day ? 0.74 : 0.93) +
      0.16 * data[j + 2] -
      0.42 * data[j + 10] +
      0.15 * shine;
    return (
      "rgb(" +
      (163 + 113 * warm + side * 25) * light +
      " " +
      (141 + 36 * warm + shine * 21) * light +
      " " +
      (253 - 130 * warm) * light +
      ")"
    );
  }
  const segments = Array.from(
    { length: sections },
    (_, i) => i * (rings / sections) * stride,
  );
  const half = (rings / sections / 2) * stride;
  const sortByDepth = (a: number, b: number) =>
    data[a + half + 2] - data[b + half + 2];
  return {
    draw(time: number, seed: number, day: boolean) {
      update(time, seed);
      const w = canvas.width / 2,
        h = canvas.height / 2;
      ctx.setTransform(w * bounds[2], 0, 0, -h * bounds[3], w, h);
      ctx.translate(-bounds[0], -bounds[1]);
      ctx.clearRect(-6, -6, 12, 12);
      ctx.lineWidth = w < 220 ? 0.046 : 0.022;
      ctx.lineCap = "round";
      const strands = w < 220 ? 16 : 32;
      for (const start of segments.sort(sortByDepth)) {
        const end = start + 2 * half;
        const under = ctx.createLinearGradient(
          data[start],
          data[start + 1],
          data[end],
          data[end + 1],
        );
        under.addColorStop(0, fiberColor(start, 0, time, true));
        under.addColorStop(1, fiberColor(end, 0, time, true));
        ctx.beginPath();
        for (let k = start; k <= end; k += stride)
          ctx.lineTo(data[k] + data[k + 3], data[k + 1] + data[k + 4]);
        for (let k = end; k >= start; k -= stride)
          ctx.lineTo(data[k] - data[k + 3], data[k + 1] - data[k + 4]);
        ctx.closePath();
        ctx.fillStyle = under;
        ctx.fill();
        for (let l = 0; l <= strands; l++) {
          const side = (2 * l) / strands - 1;
          const ink = ctx.createLinearGradient(
            data[start] + side * data[start + 3],
            data[start + 1] + side * data[start + 4],
            data[end] + side * data[end + 3],
            data[end + 1] + side * data[end + 4],
          );
          ink.addColorStop(0, fiberColor(start, side, time, day));
          ink.addColorStop(1, fiberColor(end, side, time, day));
          ctx.strokeStyle = ink;
          ctx.beginPath();
          for (let k = start; k <= start + 2 * half; k += stride) {
            ctx.lineTo(
              data[k] + side * data[k + 3],
              data[k + 1] + side * data[k + 4],
            );
          }
          ctx.stroke();
        }
      }
    },
    dispose() {},
  };
}
