// The texture and the pins share the same orthographic camera. The source images
// are equirectangular, with Greenwich in the middle and north at the top.
export type View = { lon: number; lat: number; zoom: number };
// North Atlantic, with Türkiye and Brazil in view on either side of the ocean.
export const start: View = { lon: -37.5, lat: 42.6, zoom: 1 };
export const rad = Math.PI / 180;
export const clamp = (x: number, min: number, max: number) => Math.min(max, Math.max(min, x));
export const wrap = (v: number) => v - 360 * Math.floor((v + 180) / 360);
export type Size = { w: number; h: number; r: number };

const vertex = `
attribute vec2 point;
varying vec2 pos;
uniform vec2 extent;
void main(){
  pos=point*extent;
  gl_Position=vec4(point,0.,1.);
}`;
const fragment = `
precision highp float;
varying vec2 pos;
uniform vec3 eye;
uniform sampler2D relief;
uniform sampler2D lights;
uniform float edge;
void main(){
  float d=length(pos);
  if(d>1.)discard;
  float z=sqrt(max(0.,1.-d*d));
  float north=pos.y*eye.z+z*eye.y;
  float front=z*eye.z-pos.y*eye.y;
  vec2 uv=vec2(fract(.5+(eye.x+atan(pos.x,front))*.1591549431), .5-asin(clamp(north,-1.,1.))*.3183098862);
  vec3 tex=texture2D(relief,uv).rgb;
  float city=texture2D(lights,uv).r;
  float land=smoothstep(-.078,.014,tex.r-tex.b);
  float value=dot(tex,vec3(.33,.52,.15));
  float sun=clamp(.52+.6*dot(vec3(pos,z),normalize(vec3(-.62,.83,.13))),.08,1.);
  vec3 ocean=vec3(.009,.038,.083)+vec3(.035,.27,.49)*tex.b;
  vec3 earth=mix(ocean,vec3(.035,.08,.102)+value*vec3(.37,.47,.48)+tex*vec3(.16,.17,.075),land);
  earth=earth*(.35+sun*.95)+vec3(.08,.22,.31)*sun*sun*sun*.20;
  earth+=vec3(1.,.66,.275)*pow(city,1.26)*1.03;
  earth+=vec3(.11,.55,1.)*(.07+sun*.7)*pow(1.-z,2.35);
  earth+=vec3(.68,.94,1.)*(.07+sun)*pow(1.-z,12.);
  gl_FragColor=vec4(earth,1.-smoothstep(1.-edge,1.,d));
}`;

// No animation loop while idle. Upload these textures just once per mount.
function gpu(canvas: HTMLCanvasElement, day: HTMLImageElement, night: HTMLImageElement) {
  const gl = canvas.getContext('webgl', {
    alpha: true,
    antialias: false,
    premultipliedAlpha: false,
    depth: false,
  });
  if (!gl) return;
  const program = gl.createProgram()!;
  const shaders = [vertex, fragment].map((code, i) => {
    const sh = gl.createShader(i ? gl.FRAGMENT_SHADER : gl.VERTEX_SHADER)!;
    gl.shaderSource(sh, code);
    gl.compileShader(sh);
    gl.attachShader(program, sh);
    return sh;
  });
  gl.linkProgram(program);
  shaders.forEach((s) => gl.deleteShader(s));
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    gl.deleteProgram(program);
    return;
  }
  gl.useProgram(program);
  const buffer = gl.createBuffer()!;
  gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  const p = gl.getAttribLocation(program, 'point');
  gl.enableVertexAttribArray(p);
  gl.vertexAttribPointer(p, 2, gl.FLOAT, false, 0, 0);
  const textures = [day, night].map((image, i) => {
    gl.activeTexture(gl.TEXTURE0 + i);
    const texture = gl.createTexture()!;
    gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texImage2D(
      gl.TEXTURE_2D,
      0,
      gl.RGB,
      gl.RGB,
      gl.UNSIGNED_BYTE,
      fit(image, gl.getParameter(gl.MAX_TEXTURE_SIZE)),
    );
    gl.uniform1i(gl.getUniformLocation(program, i ? 'lights' : 'relief'), i);
    return texture;
  });
  const eye = gl.getUniformLocation(program, 'eye'),
    extent = gl.getUniformLocation(program, 'extent'),
    edge = gl.getUniformLocation(program, 'edge');
  return {
    render({ w, h, r }: Size, { lon, lat, zoom }: View, _busy = false) {
      const scale = Math.min(devicePixelRatio, 2, 1800 / Math.max(w, h));
      const radius = r * zoom;
      if (canvas.width !== Math.round(w * scale) || canvas.height !== Math.round(h * scale)) {
        canvas.width = Math.round(w * scale);
        canvas.height = Math.round(h * scale);
        gl.viewport(0, 0, canvas.width, canvas.height);
      }
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.uniform2f(extent, w / (2 * radius), h / (2 * radius));
      gl.uniform1f(edge, 1.2 / (radius * scale));
      gl.uniform3f(eye, lon * rad, Math.sin(lat * rad), Math.cos(lat * rad));
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    },
    dispose() {
      textures.forEach((t) => gl.deleteTexture(t));
      gl.deleteBuffer(buffer);
      gl.deleteProgram(program);
    },
  };
}

function fit(image: HTMLImageElement, max: number) {
  if (image.naturalWidth <= max) return image;
  const temp = document.createElement('canvas');
  temp.width = max;
  temp.height = max / 2;
  temp.getContext('2d')!.drawImage(image, 0, 0, max, max / 2);
  return temp;
}

// Some embedded browsers disable WebGL. Keep the same interactive, textured
// sphere there, using a smaller raster while the pointer is in motion.
function software(canvas: HTMLCanvasElement, day: HTMLImageElement, night: HTMLImageElement) {
  const ctx = canvas.getContext('2d')!;
  const width = 3072,
    height = width / 2;
  function pixels(img: HTMLImageElement) {
    const temp = document.createElement('canvas');
    temp.width = width;
    temp.height = height;
    const raster = temp.getContext('2d')!;
    raster.drawImage(img, 0, 0, width, height);
    return raster.getImageData(0, 0, width, height).data;
  }
  const tex = pixels(day),
    lights = pixels(night);
  for (let i = 0; i < tex.length; i += 4) {
    const v = tex[i] * 0.35 + tex[i + 1] * 0.5 + tex[i + 2] * 0.15;
    const land = tex[i] > tex[i + 2] - 10,
      light = lights[i];
    tex[i] = land ? 10 + v * 0.5 : 3 + tex[i + 2] * 0.04;
    tex[i + 1] = land ? 20 + v * 0.61 : 10 + tex[i + 2] * 0.27;
    tex[i + 2] = land ? 26 + v * 0.63 : 21 + tex[i + 2] * 0.49;
    tex[i + 3] = light;
  }
  return {
    render({ w, h, r }: Size, { lon, lat, zoom }: View, busy = false) {
      const scale = Math.min(devicePixelRatio, (busy ? 400 : 1100) / Math.max(w, h));
      const W = Math.round(w * scale),
        H = Math.round(h * scale),
        radius = r * zoom * scale;
      if (canvas.width !== W || canvas.height !== H) {
        canvas.width = W;
        canvas.height = H;
      }
      const img = ctx.createImageData(W, H),
        out = img.data,
        sn = Math.sin(lat * rad),
        cs = Math.cos(lat * rad);
      for (let y = 0; y < H; y++) {
        const v = (H * 0.5 - y - 0.5) / radius;
        if (Math.abs(v) >= 1) continue;
        const maxX = radius * Math.sqrt(Math.max(0, 1 - v * v));
        for (let x = Math.max(0, Math.floor(W * 0.5 - maxX)); x < Math.min(W, W * 0.5 + maxX); x++) {
          const u = (x + 0.5 - W * 0.5) / radius,
            z = Math.sqrt(Math.max(0, 1 - u * u - v * v));
          const ix = (width * (1.5 + lon / 360 + Math.atan2(u, z * cs - v * sn) / (Math.PI * 2))) % width;
          const iy = Math.min(
            height - 1,
            height * (0.5 - Math.asin(clamp(v * cs + z * sn, -1, 1)) / Math.PI),
          );
          const i = ((iy | 0) * width + (ix | 0)) * 4,
            o = (y * W + x) * 4;
          const sun = clamp(0.52 - 0.36 * u + 0.48 * v + 0.075 * z, 0.08, 1),
            br = 0.35 + 0.95 * sun,
            city = tex[i + 3];
          const rim = (1 - z) ** 3 * sun;
          out[o] = tex[i] * br + city + rim * 67;
          out[o + 1] = tex[i + 1] * br + city * 0.65 + rim * 173;
          out[o + 2] = tex[i + 2] * br + city * 0.28 + rim * 245;
          out[o + 3] = 255;
        }
      }
      ctx.putImageData(img, 0, 0);
    },
    dispose() {},
  };
}

export function makeSurface(container: HTMLDivElement, day: HTMLImageElement, night: HTMLImageElement) {
  let canvas = document.createElement('canvas');
  let renderer = gpu(canvas, day, night);
  const accelerated = !!renderer;
  if (!renderer) {
    canvas = document.createElement('canvas');
    renderer = software(canvas, day, night);
  }
  container.replaceChildren(canvas);
  container.dataset.renderer = accelerated ? 'webgl' : 'canvas';
  return renderer;
}
