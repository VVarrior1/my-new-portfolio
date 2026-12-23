"use client";

import { useEffect, useRef } from "react";
import { onFrame } from "@/lib/ticker";

// The grainy cobalt field behind the first and last screens. One fullscreen triangle; it draws only
// while it is on screen, at about 30 fps, and once under reduced motion. The CSS gradient under it
// (.reel-field) is what shows without WebGL.

const FRAGMENT = `precision highp float;uniform vec2 r;uniform float t;uniform float s;
float h(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
void main(){vec2 u=gl_FragCoord.xy/r;float n=h(gl_FragCoord.xy+floor(t*12.)*7.);u+=(n-.5)*.04;
if(s>.5){u=vec2(u.y*.95+.02-(s-1.),1.-u.x*.5);}
float crest=1.-5.4*pow(clamp(u.x+.02*sin(t*.35),0.,1.),7.)+.025*sin(u.x*4.+t*.4);
float d=u.y-crest;
vec3 ice=vec3(.90,.935,.975),pale=vec3(.70,.80,.98),cobalt=vec3(.165,.275,1.),deep=vec3(.05,.08,.45);
vec3 below=mix(ice,pale,smoothstep(.3,1.05,u.x+.08*sin(t*.3))*.75);
vec3 above=mix(cobalt,deep,smoothstep(.12,.75,d+.06*sin(t*.25)));
vec3 c=mix(below,above,smoothstep(-.015,.04+.16*u.y,d));
c+=(n-.5)*.09;gl_FragColor=vec4(c,1.);}`;

/** `low`: on portrait screens the cobalt stops higher, for the last screen's longer text. */
export function Gradient({ low = false }: { low?: boolean }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = ref.current;
    const gl = canvas?.getContext("webgl", { antialias: false, powerPreference: "low-power" });
    if (!canvas || !gl) return;
    const program = gl.createProgram()!;
    const sources: Array<[number, string]> = [
      [gl.VERTEX_SHADER, "attribute vec2 p;void main(){gl_Position=vec4(p,0.,1.);}"],
      [gl.FRAGMENT_SHADER, FRAGMENT],
    ];
    for (const [type, source] of sources) {
      const shader = gl.createShader(type)!;
      gl.shaderSource(shader, source);
      gl.compileShader(shader);
      gl.attachShader(program, shader);
    }
    gl.bindAttribLocation(program, 0, "p");
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return;
    gl.useProgram(program);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    const size = gl.getUniformLocation(program, "r");
    const time = gl.getUniformLocation(program, "t");
    const stacked = gl.getUniformLocation(program, "s");

    const draw = (t: number) => {
      const w = canvas.clientWidth;
      const h = canvas.clientHeight;
      if (canvas.width !== w || canvas.height !== h) {
        canvas.width = w;
        canvas.height = h;
        gl.viewport(0, 0, w, h);
      }
      gl.uniform2f(size, w, h);
      gl.uniform1f(time, t);
      gl.uniform1f(stacked, w < h ? (low ? 1.17 : 1) : 0);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      canvas.dataset.ready = "";
    };

    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      const still = () => draw(3);
      still();
      window.addEventListener("resize", still);
      return () => window.removeEventListener("resize", still);
    }
    let visible = false;
    let last = 0;
    const io = new IntersectionObserver(([entry]) => (visible = entry.isIntersecting));
    io.observe(canvas);
    const off = onFrame(({ now }) => {
      if (!visible || now - last < 30) return;
      last = now;
      draw(now / 1000);
    }, 50);
    return () => {
      off();
      io.disconnect();
    };
  }, [low]);
  return <canvas ref={ref} className="reel-canvas" aria-hidden="true" />;
}
