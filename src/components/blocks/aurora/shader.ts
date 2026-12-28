type RGB = [number, number, number];

// Low edge, body and tips of the curtains: at the top of the page, and once scrolled.
export const PALETTE: { top: RGB[]; scrolled: RGB[] } = {
  top: [
    [0.3, 0.95, 0.78],
    [0.42, 0.42, 1.0],
    [0.62, 0.36, 1.0],
  ],
  scrolled: [
    [0.4, 0.72, 1.0],
    [0.55, 0.36, 1.0],
    [0.95, 0.38, 0.85],
  ],
};

export const vertexShader = `attribute vec2 aPos; void main(){ gl_Position = vec4(aPos, 0., 1.); }`;

/**
 * Curtains of light standing over the viewer. Each ray crosses N horizontal layers of air and, in
 * each one, checks how close it is to four wavy sheets. The vertical rays and the view
 * from underneath come out of the perspective; they aren't drawn.
 */
export const fragmentShader = `
precision highp float;
uniform vec2 uRes;
uniform float uTime, uPitch, uTravel, uWind, uIntro, uGain;
uniform float uLevel;    // how lit the whole sky is
uniform float uFloor;    // 0: the bottom edge fades to Lab Night, 1: lit all the way down
uniform vec3 uLow, uMid, uHigh;
uniform vec4 uBox;       // text centre and half size, device px from the bottom left
uniform float uFeather;
const vec3 PAPER = vec3(.047, .043, .071); // Lab Night
const float N = 52.;      // layers of air
const float HT = 2.5;    // height of the curtains

float hash1(float n){ return fract(sin(n*127.1)*43758.5453); }
float noise(float x){ float i=floor(x), f=fract(x); f=f*f*(3.-2.*f); return mix(hash1(i), hash1(i+1.), f); }
float hash2(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q, q.yzx+33.33); return fract((q.x+q.y)*q.z); }

float stars(vec3 rd){
  vec2 p = rd.xz/(1.+rd.y)*70., cell = floor(p);
  float r = hash2(cell);
  if(r<.9) return 0.;
  vec2 o = vec2(hash2(cell+7.3), hash2(cell+3.1))*.6+.2;
  float twinkle = .75+.25*sin(uTime*1.3+r*90.);
  return (1.-smoothstep(.02, .09, length(p-cell-o)))*(.25+.75*hash2(cell+11.))*twinkle;
}

void main(){
  vec2 uv = (gl_FragCoord.xy-.5*uRes)/uRes.y;
  float cp=cos(uPitch), sp=sin(uPitch);
  vec3 rd = normalize(vec3(uv, 1.05));
  rd = vec3(rd.x, rd.y*cp+rd.z*sp, rd.z*cp-rd.y*sp);
  vec3 col = PAPER + uMid*.10*exp(-abs(rd.y-.12)*3.2)*uIntro;
  float up = smoothstep(.015, .14, rd.y);
  // A diffuse glow drifting between the curtains: without it, whole sections sit on a black gap.
  float drift = uTime*.05, slant = uv.x*1.5+uv.y*.9;
  float veil = noise(slant+drift+uTravel*.5)*.6 + noise(uv.y*2.2-uv.x*.7-drift*.8+uTravel+9.)*.6;
  vec3 mist = mix(vec3(.36,.34,1.), vec3(.16,.62,.72), noise(slant*.8-drift+4.))*(.08+.36*veil*veil)*uFloor;
  col += vec3(.80,.80,.95)*stars(rd)*up*.8;

  if(rd.y>.01){
    vec3 acc = vec3(0.);
    float ds = HT/N/rd.y;
    // Jitter each ray's layers and widen the sheets to their spacing, or the layers show as bands.
    float jit = fract(52.9829189*fract(dot(gl_FragCoord.xy, vec2(.06711056,.00583715))))-.5;
    float spread = .95*HT/N*(abs(rd.z)+.85*abs(rd.x))/rd.y;
    for(float i=0.;i<N;i+=1.){
      float a=(i+.5+jit*.9)/N, t=(1.+a*HT)/rd.y;
      float x=rd.x*t, z=rd.z*t+uTravel, T=uTime;
      vec3 tint = mix(mix(uLow, uMid, smoothstep(.03,.26,a)), uHigh, smoothstep(.22,.7,a));
      float dens=0.;
      for(float k=0.;k<4.;k+=1.){
        float ph=k*2.7;
        float qx = x + (.42+.1*k)*sin(z*1.25+ph+T*.13);
        float qz = z + (.62+uWind*.35)*sin(qx*.62+ph*1.7+T*.16)
                     + (.20+uWind*.22)*sin(qx*1.9-ph+T*.29+uWind*1.5)
                     + .06*sin(qx*5.1+T*.5);
        float c = 2.3+k*2.35+k*k*.28;
        float w = .065+.022*k, we = sqrt(w*w+spread*spread);
        float d = (qz-c)/we;
        float s = exp(-d*d)*w/we;
        if(s<.002) continue;
        // Where one layer jumps past whole streaks they show as a woven pattern, so fade them out there.
        // The jump is how far qx moves from one layer to the next: the ray's own slant plus the sheet's wave.
        float gap = HT/N/rd.y*abs(rd.x+(.42+.1*k)*1.25*cos(z*1.25+ph+T*.13)*rd.z);
        float soft = smoothstep(.4, 1.3, gap*6.5), softer = smoothstep(.3, 1., gap*19.);
        float ray = .30+.70*mix(noise(qx*6.5+ph*31.+T*.35), .5, soft)*(.45+.9*mix(noise(qx*19.-T*.6+ph*9.), .5, softer));
        float patchy = .22+.78*smoothstep(.22, .72, noise(qx*.42+ph*13.+T*.045));
        float top = mix(.30, 1.05, noise(qx*2.1+ph*5.-T*.12))*max(uIntro,.02);
        float open = smoothstep(0., 1.2, uIntro*9.-abs(qx)-k*.8); // the entrance, from the centre out
        dens += s*ray*patchy*open*smoothstep(0.,.045,a)*exp(-2.3*a/top);
      }
      acc += tint*dens*ds*exp(-t*.05);
    }
    col += (1.-exp(-acc*8.5*uGain))*up;
  }

  float dark = max(1.-2.*max(col.r, max(col.g, col.b)), 0.); // only where no curtain is
  col += mist*dark;

  // Quiet patch behind the title and lead.
  vec2 q = (gl_FragCoord.xy-uBox.xy)/(uBox.zw*vec2(1.12,1.15)+uFeather);
  q *= q; // a squarish oval: a plain one leaves the ends of the lead's lines uncovered
  float quiet = 1.-smoothstep(.25, 1.15, sqrt(length(q)));
  col = mix(col, PAPER+(col-PAPER)*.2, quiet);
  // Dimming takes more from the brightest light: the text needs that, the faint curtains don't.
  float peak = 1.+(1.-uLevel)*2.8*dot(max(col-PAPER, 0.), vec3(.21,.72,.07));
  col = mix(PAPER, col, uLevel/peak*mix(smoothstep(0., .3, gl_FragCoord.y/uRes.y), 1., uFloor));
  col += (hash2(gl_FragCoord.xy)-.5)/255.;
  gl_FragColor = vec4(col, 1.);
}`;
