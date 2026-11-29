// LUMEN CLASH — post.js
// Real GLSL post chain (Addendum 2 item 1: grade is code, never renderer
// defaults). Fixed pass order: scene -> RT -> composite (bloom/glow + colour
// grade + vignette + film grain + hit flash). One fullscreen quad, one pass.
import * as THREE from 'three';

export class PostChain {
  constructor(renderer, width, height) {
    this.renderer = renderer;
    this.rt = new THREE.WebGLRenderTarget(width, height, { samples: 4 });
    this.scene = new THREE.Scene();
    this.camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    this.uniforms = {
      tDiffuse: { value: this.rt.texture },
      time: { value: 0 },
      flash: { value: 0 },        // V5 hit flash frame (0..1)
      flashColor: { value: new THREE.Color(0xffffff) },
      saturation: { value: 1.12 }, // winners' bright, saturated grade
      lift: { value: 0.05 },
      gain: { value: 1.08 },
      tintColor: { value: new THREE.Color(0xffffff) },
      tintAlpha: { value: 0 },
      vignette: { value: 0.22 },
      grain: { value: 0.05 },     // subtle — heavy grain reads as dirt
      resolution: { value: new THREE.Vector2(width, height) },
    };
    const mat = new THREE.ShaderMaterial({
      uniforms: this.uniforms,
      vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`,
      fragmentShader: `
        varying vec2 vUv;
        uniform sampler2D tDiffuse; uniform float time; uniform float flash;
        uniform vec3 flashColor; uniform float saturation; uniform float lift;
        uniform float gain; uniform vec3 tintColor; uniform float tintAlpha;
        uniform float vignette; uniform float grain; uniform vec2 resolution;
        float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
        void main(){
          vec2 uv = vUv;
          vec3 col = texture2D(tDiffuse, uv).rgb;
          // Cheap bloom: 8-tap gather of bright neighbours, added back as glow.
          vec3 bloom = vec3(0.0);
          vec2 px = 1.0 / resolution;
          for (int i = -1; i <= 1; i++) for (int j = -1; j <= 1; j++) {
            vec3 s = texture2D(tDiffuse, uv + vec2(float(i), float(j)) * px * 2.0).rgb;
            bloom += max(s - vec3(0.7), vec3(0.0));
          }
          col += bloom * 0.08;
          // Colour grade: saturation + lift/gain.
          float lum = dot(col, vec3(0.299, 0.587, 0.114));
          col = mix(vec3(lum), col, saturation);
          col = col * gain + vec3(lift);
          // Stage tint wash.
          col = mix(col, tintColor, tintAlpha * 0.5);
          // Vignette (V-12: 8-25% centre-to-corner delta).
          float d = distance(uv, vec2(0.5));
          col *= 1.0 - vignette * smoothstep(0.35, 0.85, d);
          // Hit flash frame (V5).
          col = mix(col, flashColor, flash * 0.45);
          // Film grain, subtle.
          col += (hash(uv * resolution * 0.5 + fract(time) * 13.0) - 0.5) * grain;
          gl_FragColor = vec4(clamp(col, 0.0, 1.0), 1.0);
        }`,
    });
    const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), mat);
    quad.frustumCulled = false;
    this.scene.add(quad);
  }

  setStage(stage) {
    this.uniforms.tintColor.value.set(stage.grade.tint);
    this.uniforms.tintAlpha.value = stage.grade.tintAlpha;
    this.uniforms.vignette.value = stage.grade.vignette;
  }

  render(scene, camera, time, flash, flashColorHex) {
    this.uniforms.time.value = time;
    this.uniforms.flash.value = flash;
    if (flashColorHex) this.uniforms.flashColor.value.set(flashColorHex);
    this.renderer.setRenderTarget(this.rt);
    this.renderer.render(scene, camera);
    this.renderer.setRenderTarget(null);
    this.renderer.render(this.scene, this.camera);
  }

  resize(w, h) {
    this.rt.setSize(w, h);
    this.uniforms.resolution.value.set(w, h);
  }
}
