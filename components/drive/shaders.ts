import { ROAD_GLSL } from "./road";

const NOISE = /* glsl */ `
float hash(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); }
float noise(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f);
  return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y); }
float fbm(vec2 p){ float s=0.,a=.5; for(int i=0;i<4;i++){ s+=a*noise(p); p=p*2.03+17.7; a*=.5; } return s; }
`;

export const LIGHTS = 12;

/** The ground: asphalt, paint, slush and snow, all worked out from the world position. It is a
 * Reflector's shader, so the wet road mirrors whatever stands on it. */
export const groundShader = {
  name: "DriveGround",
  uniforms: {
    color: { value: null },
    tDiffuse: { value: null },
    textureMatrix: { value: null },
    uCam: { value: null },
    uCar: { value: null },
    uFog: { value: null },
    uAmbient: { value: null },
    uHead: { value: 1 },
    uLamps: { value: 700 },
    uLightPos: { value: null },
    uLightCol: { value: null },
  },
  vertexShader: /* glsl */ `
    uniform mat4 textureMatrix; varying vec4 vMirror; varying vec3 vWorld;
    void main(){ vMirror=textureMatrix*vec4(position,1.); vec4 w=modelMatrix*vec4(position,1.); vWorld=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }`,
  fragmentShader: /* glsl */ `
    uniform sampler2D tDiffuse; uniform vec3 color,uCam,uCar,uFog,uAmbient; uniform float uHead,uLamps;
    uniform vec3 uLightPos[${LIGHTS}]; uniform vec3 uLightCol[${LIGHTS}];
    varying vec4 vMirror; varying vec3 vWorld;
    ${NOISE}${ROAD_GLSL}
    float line(float x,float at,float w,float aa){ return 1.-smoothstep(w,w+aa,abs(x-at)); }
    void main(){
      float d=-vWorld.z, dist=length(vWorld-uCam);
      float lat=vWorld.x-curveAt(d);
      float aa=.012+dist*.0022;
      float edge=7.9+ (noise(vec2(d*.35,3.))-.5)*1.1;
      float road=1.-smoothstep(edge-.25,edge+.35+aa,abs(lat));
      float grain=noise(vWorld.xz*14.)*.5+noise(vWorld.xz*43.)*.5;
      float far=smoothstep(12.,90.,dist);
      grain=mix(grain,.5,far);

      // Paint
      float fadePaint=.75+.25*noise(vWorld.xz*3.);
      float dash=step(fract(d/12.),.36);
      float white=max(line(lat,3.75,.07,aa)*dash,line(lat,-3.75,.07,aa)*dash);
      white=max(white,max(line(lat,7.25,.08,aa),line(lat,-7.25,.08,aa)));
      float yellow=max(line(lat,.16,.06,aa),line(lat,-.16,.06,aa));

      vec3 asphalt=vec3(.030,.032,.037)*(.65+.7*grain);
      float tracks=.5+.5*cos((abs(lat)-1.9)*3.4); asphalt*=.8+.3*tracks;
      float snowN=fbm(vWorld.xz*.11);
      vec3 snow=mix(vec3(.20,.17,.12),vec3(.62,.68,.78),smoothstep(.34,.52,snowN+.12*noise(vWorld.xz*1.7)));
      snow*=.82+.3*noise(vWorld.xz*.6);
      vec3 albedo=mix(snow,asphalt,road);
      albedo=mix(albedo,vec3(.75),white*road*fadePaint);
      albedo=mix(albedo,vec3(.85,.52,.06),yellow*road*fadePaint);

      vec3 light=uAmbient;
      // Our own headlights: two soft beams ahead of the car.
      vec2 rel=vec2(vWorld.x-uCar.x,uCar.z-vWorld.z);
      float beam=smoothstep(1.5,7.,rel.y)*exp(-rel.y*.038)*exp(-pow(rel.x/(1.6+rel.y*.17),2.));
      light+=vec3(1.5,1.35,1.1)*beam*uHead;
      // Tail lights on the road behind the car.
      light+=vec3(1.4,.05,.03)*exp(-dot(vec2(rel.x,rel.y+3.6)*vec2(.75,.55),vec2(rel.x,rel.y+3.6)*vec2(.75,.55)))*uHead*.8;
      // Street lamps, one every 46 m on alternating sides.
      float on=(1.-smoothstep(uLamps-120.,uLamps,d));
      float cell=floor(d/46.); float side=mod(cell,2.)*2.-1.;
      vec2 lp=vec2(lat-side*6.,mod(d,46.)-23.);
      light+=vec3(1.5,.86,.36)*on*exp(-dot(lp*vec2(.13,.085),lp*vec2(.13,.085)));
      for(int i=0;i<${LIGHTS};i++){ vec3 q=vWorld-uLightPos[i]; light+=uLightCol[i]/(1.+dot(q,q)*.012); }
      vec3 col=albedo*light;

      // Wet asphalt
      vec3 view=normalize(uCam-vWorld);
      float fres=pow(1.-clamp(view.y,0.,1.),4.);
      float puddle=smoothstep(.42,.66,fbm(vWorld.xz*vec2(.32,.12)+4.));
      vec2 uv=vMirror.xy/vMirror.w;
      vec2 wob=(vec2(noise(vWorld.xz*vec2(9.,5.)),noise(vWorld.xz*vec2(9.,5.)+31.))-.5)*mix(.012,.004,puddle);
      vec3 mir=vec3(0.); float sum=0.; float spread=mix(.055,.012,puddle);
      float jit=hash(gl_FragCoord.xy)*.9;
      for(int i=0;i<9;i++){ float t=(float(i)+jit-4.5)/4.5; float w=1.-abs(t)*.7; mir+=min(texture2D(tDiffuse,uv+wob+vec2(wob.x*t*.6,t*spread)).rgb,vec3(6.))*w; sum+=w; }
      mir/=sum;
      float wet=road*mix(.34,.95,puddle)*(.12+.88*fres);
      col=mix(col,mir,clamp(wet,0.,.93));
      col+=mir*(1.-road)*fres*.10;

      float fog=1.-exp(-pow(dist*.0021,1.6));
      gl_FragColor=vec4(mix(col,uFog,fog),1.);
    }`,
};

export const skyVertex = /* glsl */ `
  varying vec3 vDir; void main(){ vDir=position; vec4 p=projectionMatrix*mat4(mat3(viewMatrix))*vec4(position,1.); gl_Position=p.xyww; }`;

export const skyFragment = /* glsl */ `
  uniform vec3 uTop,uMid,uHor,uGlow; uniform float uStars,uAurora,uEclipse,uCloud,uTime,uFlash;
  varying vec3 vDir; ${NOISE}
  void main(){
    vec3 v=normalize(vDir); float h=v.y;
    float az=atan(v.x,-v.z);
    float up=max(h,0.);
    vec3 col=mix(uHor,uMid,smoothstep(0.,.16,up)); col=mix(col,uTop,smoothstep(.10,.62,up));
    // The sunset band sits low and ahead.
    col+=uGlow*exp(-up*17.)*exp(-az*az*.75);
    // Long flat cloud, lit from under near the horizon.
    vec2 cp=v.xz/(up+.16); float c=fbm(cp*vec2(.55,1.5)+vec2(uTime*.004,0.));
    float cloud=smoothstep(.44,.72,c)*smoothstep(.02,.12,up)*uCloud;
    col=mix(col,uTop*.62+uGlow*.62*exp(-up*7.5)*exp(-az*az*.5),cloud*.8);

    // Stars
    vec2 sp=vec2(az*60.,h*90.); vec2 id=floor(sp); float r=hash(id+3.); vec2 o=vec2(hash(id+7.),hash(id+11.))*.7+.15;
    float s=smoothstep(.10,.0,length(fract(sp)-o))*step(.80,r); float tw=.7+.3*sin(uTime*1.7+r*90.);
    vec3 stars=vec3(.85,.92,1.)*s*tw*(r-.8)*9.*smoothstep(.03,.25,up)*uStars*(1.-cloud);

    // Aurora: curtains hanging from a few wandering lines.
    vec3 au=vec3(0.);
    if(uAurora>.001){
      for(int i=0;i<3;i++){ float fi=float(i);
        float x=az*(1.5+fi*.5)+fi*2.1; float bend=.17+.085*fi+.075*sin(x*1.7+uTime*.07+fi)+.06*(noise(vec2(x*2.2,uTime*.05+fi*9.))-.5);
        float y=h-bend; float ray=.45+.75*noise(vec2(x*20.+3.*sin(uTime*.1),uTime*.16+fi*5.));
        float body=smoothstep(-.012,.012,y)*exp(-max(y,0.)*(8.5-fi)); 
        float patchy=smoothstep(.25,.75,noise(vec2(x*1.15+uTime*.02,fi*7.)));
        au+=mix(vec3(.10,1.,.52),vec3(.42,.20,1.),smoothstep(.0,.24,y))*body*ray*patchy; }
      au*=uAurora*.62;
    }

    // The eclipse, straight ahead and far too big.
    vec3 ec=vec3(0.); float hole=0.;
    if(uEclipse>.001){
      vec3 c0=normalize(vec3(0.,.235,-1.)); float a=acos(clamp(dot(v,c0),-1.,1.)); float R=.115;
      vec3 rt=normalize(cross(c0,vec3(0,1,0))); vec3 ut=cross(rt,c0); float th=atan(dot(v,ut),dot(v,rt));
      float x=(a-R)/R; float rays=.55+.6*noise(vec2(th*3.5+4.,1.))+.35*noise(vec2(th*13.,uTime*.03+x*.6));
      float out1=step(0.,x);
      ec+=vec3(1.,.55,.24)*exp(-max(x,0.)*2.1)*rays*.55*out1;
      ec+=vec3(1.,.80,.58)*exp(-max(x,0.)*13.)*1.1*out1;
      ec+=vec3(1.,.93,.82)*exp(-abs(x)*70.)*2.1;
      vec2 bead=vec2(cos(.95),sin(.95)); float bd=length(vec2(dot(v,rt),dot(v,ut))-bead*R*.995);
      ec+=vec3(1.,.95,.86)*(exp(-bd*150.)*9.+exp(-bd*24.)*.5);
      hole=(1.-smoothstep(-.02,.0,x));
      ec*=uEclipse; hole*=uEclipse;
    }
    col=mix(col,vec3(.002,.001,.004),hole);
    col+=(stars+au)*(1.-hole)+ec;
    col=mix(col,vec3(.55,.85,1.6),uFlash);
    gl_FragColor=vec4(col,1.);
  }`;

export const mountainVertex = /* glsl */ `
  varying vec3 vN,vP; varying float vH; attribute float h;
  void main(){ vN=normal; vH=h; vec4 w=modelMatrix*vec4(position,1.); vP=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }`;
export const mountainFragment = /* glsl */ `
  uniform vec3 uFog,uAmbient,uGlow,uSky; uniform float uEclipse; varying vec3 vN,vP; varying float vH; ${NOISE}
  void main(){
    vec3 n=normalize(vN); float rough=fbm(vP.xz*.045+vP.y*.05);
    n=normalize(n+vec3(rough-.5,0.,noise(vP.xy*.09)-.5)*.75);
    float snow=smoothstep(.40,.66,n.y+vH*.32+(rough-.5)*.5);
    vec3 alb=mix(vec3(.055,.06,.075),vec3(.66,.73,.86),snow);
    float sun=pow(max(dot(n,normalize(vec3(.35,.42,-.72))),0.),1.2);
    float side=max(dot(n,normalize(vec3(-.7,.5,.45))),0.);
    vec3 col=alb*(uAmbient*(.5+.5*n.y)+uSky*side*.55+uGlow*sun*.55);
    float low=exp(-max(vP.y,0.)*.028);
    gl_FragColor=vec4(mix(col,uFog,clamp(.30+low*.6,0.,1.)),1.);
  }`;

export const towerVertex = /* glsl */ `
  attribute vec3 size; attribute float seed; varying vec3 vP,vN,vW,vS; varying float vSeed;
  void main(){ vP=position*size; vS=size; vN=normal; vSeed=seed; vec4 w=modelMatrix*instanceMatrix*vec4(vP,1.); vW=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }`;
export const towerFragment = /* glsl */ `
  uniform vec3 uCam,uFog,uMid,uHor,uAmbient; varying vec3 vP,vN,vW,vS; varying float vSeed; ${NOISE}
  void main(){
    vec3 n=normalize(vN); float u=abs(n.x)>.5?vP.z:vP.x; float dist=length(vW-uCam);
    vec2 cell=vec2(1.5+fract(vSeed*7.)*1.3,2.9); vec2 g=vec2(u,vP.y+vS.y*.5)/cell; vec2 id=floor(g),f=fract(g);
    float aa=clamp(dist*.004,.02,.3);
    float win=smoothstep(.07,.07+aa,f.x)*smoothstep(.07,.07+aa,1.-f.x)*smoothstep(.16,.16+aa,f.y)*smoothstep(.10,.10+aa,1.-f.y);
    float r=hash(id+vSeed*91.+n.x*3.); float floorOn=step(.62,hash(vec2(id.y,vSeed*13.)));
    float lit=step(.90-.34*floorOn,r);
    vec3 warm=mix(vec3(1.,.62,.28),vec3(.78,.90,1.),step(.62,hash(id.yy+vSeed)));
    vec3 view=normalize(vW-uCam); vec3 rf=reflect(view,n);
    vec3 glass=mix(uHor,uMid,smoothstep(0.,.45,abs(rf.y)))*(.16+.65*pow(1.-abs(dot(view,n)),2.));
    vec3 wall=vec3(.055,.058,.07)*(uAmbient*1.6+.12);
    vec3 col=mix(wall,glass,win); col+=warm*lit*win*(.35+.9*fract(r*17.));
    if(n.y>.5) col=wall;
    float fog=1.-exp(-pow(dist*.0024,1.5));
    gl_FragColor=vec4(mix(col,uFog,fog),1.);
  }`;

export const gateFragment = /* glsl */ `
  uniform float uTime; varying vec2 vUv; ${NOISE}
  void main(){
    vec2 p=(vUv-.5)*2.; float r=length(p); float a=atan(p.y,p.x);
    float tw=a+2.6*log(r+.12)-uTime*.55;
    float n=fbm(vec2(cos(tw),sin(tw))*2.3+vec2(r*3.2,uTime*.22)); float m=fbm(vec2(cos(tw*2.),sin(tw*2.))*1.7+r*7.-uTime*.35);
    float edge=.86+.10*fbm(vec2(cos(a),sin(a))*2.6+uTime*.45);
    float inside=1.-smoothstep(edge-.02,edge,r);
    vec3 col=mix(vec3(.004,.010,.05),vec3(.03,.22,1.1),smoothstep(.30,.72,n));
    col+=vec3(.35,.8,1.9)*pow(smoothstep(.42,.85,m),2.)*1.4;
    col+=vec3(.5,.9,2.)*exp(-r*5.)*.9;
    float rim=exp(-abs(r-edge)*26.); 
    vec3 o=col*inside+vec3(.35,.85,2.2)*rim*2.;
    float alpha=max(inside*.97,rim);
    gl_FragColor=vec4(o,alpha);
  }`;
export const plainVertex = /* glsl */ `varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }`;

export const snowVertex = /* glsl */ `
  attribute float end; uniform vec3 uCam; uniform float uTime,uStretch; varying float vA;
  void main(){ vec3 box=vec3(46.,18.,64.); vec3 p=position; p.y-=uTime*1.3; p.x+=sin(uTime*.6+position.z)*.6;
    vec3 c=uCam+vec3(0.,4.,-26.); p=mod(p-c,box)-box*.5+c; 
    vA=smoothstep(32.,8.,length(p-uCam))*smoothstep(1.2,4.,length(p-uCam));
    p.z-=end*uStretch; p.y+=end*.035; gl_Position=projectionMatrix*viewMatrix*vec4(p,1.); }`;
export const snowFragment = /* glsl */ `varying float vA; void main(){ gl_FragColor=vec4(vec3(.85,.92,1.),vA*.42); }`;
