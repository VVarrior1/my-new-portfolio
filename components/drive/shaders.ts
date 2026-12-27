import { ROAD_GLSL } from "./road";

const NOISE = /* glsl */ `
float hash(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); }
float noise(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f);
  return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y); }
float fbm(vec2 p){ float s=0.,a=.5; for(int i=0;i<4;i++){ s+=a*noise(p); p=p*2.03+17.7; a*=.5; } return s; }
`;


/** The photographed evening, wrapped round the half of the sky you drive into and mirrored behind you. */
const SKY = /* glsl */ `
uniform sampler2D tSky; uniform float uPhoto,uPhotoLight;
vec3 photo(vec3 v){
  float az=atan(v.x,-v.z); vec2 uv=vec2(.5+az/3.14159265, clamp(asin(clamp(v.y,-1.,1.))/1.5707963,.012,.98));
  vec3 c=texture2D(tSky,uv).rgb; float l=dot(c,vec3(.3,.6,.1));
  c=mix(vec3(l),c,1.12); c=mix(c,l*vec3(1.42,.90,.50),smoothstep(.22,.75,l)*step(v.y,.9)*.8*smoothstep(.0,.25,c.r-c.b)); // the camera clipped the sun to lemon yellow
  c*=mix(vec3(1.),vec3(.30,.40,.62),smoothstep(-.1,.75,v.z)); // the east is already going dark
  return max(c,0.)*(1.+1.1*smoothstep(.55,1.,l))*uPhotoLight; }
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
    tAsphalt: { value: null },
    tAsphaltN: { value: null },
    tSnow: { value: null },
    tSnowN: { value: null },
  },
  vertexShader: /* glsl */ `
    uniform mat4 textureMatrix; varying vec4 vMirror; varying vec3 vWorld;
    void main(){ vMirror=textureMatrix*vec4(position,1.); vec4 w=modelMatrix*vec4(position,1.); vWorld=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }`,
  fragmentShader: /* glsl */ `
    uniform sampler2D tDiffuse,tAsphalt,tAsphaltN,tSnow,tSnowN; uniform vec3 color,uCam,uCar,uFog,uAmbient; uniform float uHead,uLamps;
    uniform vec3 uLightPos[${LIGHTS}]; uniform vec3 uLightCol[${LIGHTS}];
    varying vec4 vMirror; varying vec3 vWorld;
    ${NOISE}${ROAD_GLSL}
    float line(float x,float at,float w,float aa){ return (1.-smoothstep(w,w+aa,abs(x-at)))*min(1.,w/aa*1.6); }
    // Two scales of the same scan, so the tiling never lines up.
    vec3 scan(sampler2D t,vec2 p,float k){ return mix(texture2D(t,p).rgb,texture2D(t,p.yx*.37+.31).rgb,k); }
    void main(){
      float d=-vWorld.z, dist=length(vWorld-uCam);
      float slope=(curveAt(d+1.)-curveAt(d-1.))*.5;
      float lat=(vWorld.x-curveAt(d))/sqrt(1.+slope*slope);
      vec2 rp=vec2(lat,d); // road space, so wear and joints follow the bends
      float aa=.012+dist*.0022;
      float town=1.-smoothstep(236.,246.,d);
      float edge=mix(7.75+(noise(vec2(d*.35,3.))-.5)*1.1+(noise(vec2(d*2.1,9.))-.5)*.35,8.,town);
      float road=1.-smoothstep(edge-mix(.35,.03,town),edge+mix(.35,.05,town)+aa,abs(lat));
      // Cross streets between the blocks
      float cross=0.; vec3 xs=vec3(2.,122.,-108.);
      for(int i=0;i<3;i++) cross=max(cross,1.-smoothstep(8.4,8.5+aa,abs(d-xs[i])));
      road=max(road,cross*town);
      float walk=town*(1.-road)*(1.-smoothstep(15.2,15.4,abs(lat)));
      float curb=town*(1.-cross)*line(abs(lat),8.12,.12,aa); for(int i=0;i<3;i++) curb=max(curb,town*step(8.1,abs(lat))*step(abs(lat),40.)*line(abs(d-xs[i]),8.55,.12,aa));

      vec3 nA=scan(tAsphaltN,rp/3.1,.35)*2.-1.; vec3 nS=scan(tSnowN,vWorld.xz/5.,.4)*2.-1.;
      vec3 asphalt=scan(tAsphalt,rp/3.1,.35); asphalt=asphalt*asphalt*1.05+asphalt*.18;
      float seal=noise(rp*vec2(.55,.05)+7.); asphalt*=.62+.55*seal;
      // Two worn wheel tracks a lane, and tar in the cracks.
      float tr=abs(fract((abs(lat)-.16)/3.62)-.5)*3.62; asphalt*=1.-.24*exp(-pow((tr-.82)/.34,2.));
      float crack=abs(noise(rp*vec2(.8,.16)+21.)-.5)+.09*noise(rp*3.); asphalt*=mix(.45,1.,smoothstep(.008,.034+aa*.4,crack));
      asphalt=mix(asphalt,vec3(.052),smoothstep(60.,220.,dist));

      // Paint, ground down by a winter of gravel
      float wear=smoothstep(.18,.55,noise(rp*vec2(5.,2.))*.6+noise(rp*17.)*.5); wear=mix(wear,.8,smoothstep(20.,80.,dist));
      float open=1.-cross*town;
      float dash=step(fract(d/12.),.36);
      float white=max(line(lat,3.75,.065,aa),line(lat,-3.75,.065,aa))*dash;
      white=max(white,max(line(lat,7.25,.07,aa),line(lat,-7.25,.07,aa))*(1.-town));
      float yellow=max(line(lat,.16,.06,aa),line(lat,-.16,.06,aa));
      white*=open; yellow*=open;
      for(int i=0;i<3;i++){ float q=abs(d-xs[i]); float bars=step(.5,fract(lat/1.2))*step(abs(lat),7.7);
        white=max(white,town*bars*(1.-smoothstep(1.4,1.45+aa,abs(q-10.6)))); }

      float snowN=fbm(vWorld.xz*.11); float fine=noise(vWorld.xz*1.7);
      vec3 snowT=scan(tSnow,vWorld.xz/5.,.4); snowT*=snowT;
      vec3 grass=vec3(.17,.135,.085)*(.45+.9*noise(vWorld.xz*vec2(9.,3.)));
      vec3 snow=mix(grass,snowT*vec3(.86,.93,1.06),smoothstep(.32,.47,snowN+.14*fine));
      snow*=.8+.28*noise(vWorld.xz*.6);
      // Brown slush where the ploughs push it
      float slush=exp(-abs(abs(lat)-edge-.4)*1.1)*(1.-town); snow=mix(snow,vec3(.16,.14,.125)*(.6+.8*fine),slush*.75);
      vec2 slab=abs(fract(vec2(lat,d)/1.6)-.5); float joint=smoothstep(.5-aa*.8-.012,.5,max(slab.x,slab.y));
      vec3 pave=vec3(.20,.195,.185)*(.7+.5*noise(vWorld.xz*.9))*(1.-.4*joint);
      pave=mix(pave,snowT*.8,smoothstep(.50,.62,snowN+.25*fine-.10*(1.-smoothstep(8.2,10.2,abs(lat)))+.08));
      snow=mix(snow,pave,walk);
      vec3 albedo=mix(snow,asphalt,road);
      // Loose snow blown across the lanes
      float drift=smoothstep(.56,.80,fbm(rp*vec2(.5,.09)+3.))*road*(.18+.5*smoothstep(4.5,8.,abs(lat)));
      albedo=mix(albedo,snowT*.7,drift);
      albedo=mix(albedo,vec3(.62),white*road*wear);
      albedo=mix(albedo,vec3(.68,.40,.045),yellow*road*wear);
      albedo=mix(albedo,vec3(.30,.29,.28),curb);

      float flat1=exp(-dist*.03);
      vec3 n=normalize(vec3(mix(nS.xy*.9,nA.xy*.75,road)*flat1,1.)).xzy; n.z=-n.z;
      vec3 light=uAmbient*(.75+.5*n.x+.35*n.y);
      // Our own headlights: two soft beams ahead of the car, raking across the stones.
      vec2 rel=vec2(vWorld.x-uCar.x,uCar.z-vWorld.z);
      float beam=0.; for(int i=0;i<2;i++){ float o=float(i)*1.3-.65; beam+=smoothstep(1.8,8.,rel.y)*exp(-rel.y*.036)*exp(-pow((rel.x-o)/(.9+rel.y*.15),2.)); }
      light+=vec3(1.05,.98,.84)*beam*uHead*clamp(.55+n.z*2.4,.1,2.2);
      vec2 tl=vec2(rel.x,rel.y+3.4)*vec2(.75,.5);
      light+=vec3(1.1,.045,.03)*exp(-dot(tl,tl))*uHead*.8;
      // Street lamps, one every 46 m on alternating sides.
      float on=(1.-smoothstep(uLamps-120.,uLamps,d));
      float cell=floor(d/46.); float side=mod(cell,2.)*2.-1.;
      vec2 lp=vec2(lat-side*6.,mod(d,46.)-23.);
      light+=vec3(1.45,.88,.42)*on*exp(-dot(lp*vec2(.12,.08),lp*vec2(.12,.08)))*clamp(.6+dot(n.xz,normalize(vec2(-lp.x,lp.y)+.01))*1.6,.2,1.8);
      // Light falling out of the shops
      light+=vec3(1.,.66,.36)*town*(1.-cross)*exp(-abs(abs(lat)-15.)*.42)*(.35+.65*step(.45,hash(vec2(floor(d/9.),sign(lat)))))*.8;
      light+=vec3(.42,.34,.27)*town*cross; // the crossing sits under signals and four corners of light
      for(int i=0;i<${LIGHTS};i++){ vec3 q=vWorld-uLightPos[i]; light+=uLightCol[i]/(1.+dot(q,q)*.012); }
      vec3 col=albedo*light;

      // Wet asphalt: a sheen everywhere, mirrors where water lies in the ruts
      vec3 view=normalize(uCam-vWorld);
      float fres=pow(1.-clamp(view.y,0.,1.),4.);
      float puddle=smoothstep(.50,.66,fbm(rp*vec2(.42,.07)+4.)+.10*exp(-pow((tr-.82)/.4,2.)))*road;
      vec2 uv=vMirror.xy/vMirror.w;
      vec2 wob=nA.xy*vec2(.010,.022)*(1.-puddle*.92)*(.3+.7*flat1);
      vec3 mir=vec3(0.); float sum=0.; float spread=mix(.075,.006,puddle);
      float jit=hash(gl_FragCoord.xy)*.9;
      for(int i=0;i<9;i++){ float t=(float(i)+jit-4.5)/4.5; float w=1.-abs(t)*.7; mir+=min(texture2D(tDiffuse,uv+wob+vec2(wob.x*t*.6,t*spread)).rgb,vec3(6.))*w; sum+=w; }
      mir/=sum;
      float wet=road*mix(.26,.92,puddle)*(.07+.93*fres)*(1.-drift*.8);
      col=mix(col,mir,clamp(wet,0.,.93));
      col+=mir*(1.-road)*fres*.06;

      float fog=1.-exp(-pow(dist*.0021,1.6));
      gl_FragColor=vec4(mix(col,uFog,fog),1.);
    }`,
};

export const skyVertex = /* glsl */ `
  varying vec3 vDir; void main(){ vDir=position; vec4 p=projectionMatrix*mat4(mat3(viewMatrix))*vec4(position,1.); gl_Position=p.xyww; }`;

export const skyFragment = /* glsl */ `
  uniform vec3 uTop,uMid,uHor,uGlow; uniform float uStars,uAurora,uEclipse,uCloud,uTime,uFlash;
  varying vec3 vDir; ${NOISE}${SKY}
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

    // The real clouds, while there is light to see them by
    col=mix(col,photo(v)+uGlow*.10*exp(-up*14.)*exp(-az*az*1.2),uPhoto*smoothstep(-.02,.015,h)); cloud=max(cloud,uPhoto);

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
  varying vec2 vUv; varying vec3 vP;
  void main(){ vUv=uv; vec4 w=modelMatrix*vec4(position,1.); vP=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }`;
export const mountainFragment = /* glsl */ `
  uniform sampler2D tRock; uniform vec3 uFog,uAmbient,uGlow,uSky; varying vec2 vUv; varying vec3 vP; ${NOISE}
  void main(){
    // Slope and height, measured from the real terrain
    vec3 t=texture2D(tRock,vUv).rgb; vec3 n=vec3(t.r*2.-1.,0.,t.g*2.-1.); n.y=sqrt(max(.02,1.-dot(n.xz,n.xz))); float H=t.b;
    float r=fbm(vP.xz*.035), f=noise(vP.xz*.35);
    n=normalize(n+vec3(f-.5,0.,noise(vP.zx*.31)-.5)*.35);
    float strata=.8+.4*noise(vec2(vP.y*.42+r*5.,r*3.));
    vec3 rock=vec3(.085,.085,.095)*strata;
    float snow=smoothstep(.52,.74,n.y+(r-.5)*.35+H*.12);
    vec3 alb=mix(rock,vec3(.70,.77,.90),snow);
    // Dark spruce up to the tree line
    float trees=(1.-smoothstep(.34,.46,H+(r-.5)*.16))*smoothstep(.16,.44,f+.2*r); alb=mix(alb,vec3(.020,.030,.030),trees*.85);
    float back=pow(clamp(dot(n,normalize(vec3(.25,.35,-.9))),0.,1.),1.3);
    float side=max(dot(n,normalize(vec3(-.75,.45,.45))),0.);
    vec3 col=alb*(uAmbient*(.35+.65*n.y)+uSky*(.15+.85*side)*.62+uGlow*back*.5);
    float low=exp(-max(vP.y,0.)*.022);
    gl_FragColor=vec4(mix(col,uFog,clamp(.10+low*.5,0.,1.)),1.);
  }`;

export const towerVertex = /* glsl */ `
  attribute vec3 wall,info,tint; attribute vec2 along; varying vec3 vWall,vInfo,vTint,vN,vW; varying vec2 vT;
  void main(){ vWall=wall; vInfo=info; vTint=tint; vT=along; vN=normal; vec4 w=modelMatrix*vec4(position,1.); vW=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }`;
/** Façades. info: style (0 curtain wall, 1 punched concrete, 2 ribbon windows, 3 brick, 4 The Bow's diagrid, 5 plant room), seed, height.
 * Rooms behind the glass are traced per pixel, so they have depth and shift as you pass. */
export const towerFragment = /* glsl */ `
  uniform vec3 uCam,uFog,uMid,uHor,uAmbient,uGlow; uniform float uNight; uniform sampler2D tSigns; varying vec3 vWall,vInfo,vTint,vN,vW; varying vec2 vT; ${NOISE}${SKY}
  void main(){
    vec3 n=normalize(vN); float style=floor(vInfo.x+.5), seed=vInfo.y; float dist=length(vW-uCam);
    vec3 view=normalize(vW-uCam); vec3 snowC=vec3(.62,.70,.82)*uAmbient*1.3;
    vec3 col; float y=vWall.y; float u=vWall.x;
    if(n.y>.5){ col=mix(vec3(.05)*uAmbient,snowC,smoothstep(.3,.5,fbm(vW.xz*.2))); }
    else {
      vec3 T=vec3(vT.x,0.,vT.y);
      vec3 rd=vec3(dot(view,T),view.y,-dot(view,n)); // into the building
      bool shop=y<5.2 && style<4.5;
      float fh=style<.5||style>3.5?3.9:3.5; float want=style<.5?1.6:style<1.5?3.1:style<2.5?1.8:style<3.5?2.6:1.5;
      if(shop) want=4.4;
      float cw=vWall.z/max(1.,floor(vWall.z/want+.5));
      vec2 size=vec2(cw,shop?5.2:fh); vec2 g=vec2(u,shop?y:y-5.2)/size; vec2 id=floor(g),f=fract(g);
      vec2 fw=clamp(fwidth(g)*.75,.002,.5);
      float near=1.-smoothstep(.22,.5,max(fw.x,fw.y));
      // The frame each window sits in: left/right and bottom/top, as a share of its cell
      vec4 fr=style<.5?vec4(.035,.035,.26,.02):style<1.5?vec4(.24,.24,.30,.16):style<2.5?vec4(.02,.02,.42,.05):style<3.5?vec4(.27,.27,.26,.20):vec4(.03,.03,.24,.02);
      if(shop) fr=vec4(.05,.05,.09,.24);
      float win=smoothstep(fr.x-fw.x,fr.x+fw.x,f.x)*smoothstep(fr.y-fw.x,fr.y+fw.x,1.-f.x)*smoothstep(fr.z-fw.y,fr.z+fw.y,f.y)*smoothstep(fr.w-fw.y,fr.w+fw.y,1.-f.y);
      float avg=(1.-fr.x-fr.y)*(1.-fr.z-fr.w); win=mix(avg,win,near);
      if(style>4.5||cw<.7) win=0.;

      // Wall
      float grime=.72+.4*fbm(vec2(u*.35+seed*40.,y*.05))-.22*smoothstep(.55,.9,noise(vec2(u*1.7+seed*9.,y*.02)));
      vec3 wall=vTint*vTint*grime;
      if(style>2.5&&style<3.5){ vec2 b=vec2(u/.24,y/.085); b.x+=.5*mod(floor(b.y),2.); vec2 bf=fract(b); float bn=1.-smoothstep(14.,40.,dist);
        float mortar=1.-step(.07,bf.x)*step(.14,bf.y); wall*=mix(1.,mix(.72+.5*hash(floor(b)),1.5,mortar),bn);
        float sill=step(fr.z-.07,f.y)*step(f.y,fr.z)*step(fr.x-.05,f.x)*step(f.x,1.-fr.x+.05); wall=mix(wall,vec3(.32,.29,.24),sill*near); }
      if(style>.5&&style<2.5){ vec2 j=abs(fract(vec2(u/size.x,y/size.y-.18))-.5); wall*=1.-.35*near*smoothstep(.485,.5,max(j.x,j.y)); wall*=.9+.2*noise(vec2(u,y)*9.); }
      if(style<.5||style>3.5&&style<4.5) wall=vTint*vTint*.35;
      if(shop) wall*=.55;
      // Deep window reveals: the top edge of the opening shades the glass
      float shade=style>.5&&style<3.5&&!shop?mix(1.,smoothstep(0.,.13,1.-fr.w-f.y)*.6+.4,near):1.;
      float street=exp(-y*.10); vec3 lampy=vec3(1.,.60,.28)*street*.55*uNight;
      float skyw=.35+.65*smoothstep(0.,60.,y);
      vec3 lit=uAmbient*2.1*skyw*(.75+.5*abs(n.x))+lampy*1.6;
      col=wall*lit;

      if(win>.003){
        // The room behind
        float bay=shop?1.:style<.5||style>3.5?4.:style<2.5&&style>1.5?3.:1.; vec2 rid=vec2(floor(id.x/bay),id.y);
        vec3 rs=vec3(size.x*bay,size.y,shop?7.:5.5); vec3 p=vec3((mod(id.x,bay)+f.x)*size.x,f.y*size.y,0.);
        vec3 inv=1./max(abs(rd),vec3(1e-3)); vec3 tt=vec3(rd.x>0.?rs.x-p.x:p.x, rd.y>0.?rs.y-p.y:p.y, rs.z)*inv;
        float tm=min(tt.x,min(tt.y,tt.z)); vec3 h=p+rd*tm;
        float r1=hash(rid+seed*91.+n.x*3.), r2=hash(rid*1.7+seed*37.+5.), floorOn=step(.70,hash(vec2(id.y,seed*13.)));
        float onA=step(shop?.18:.80-.36*floorOn,r1);
        vec3 warm=mix(vec3(1.,.70,.40),vec3(.86,.93,1.),step(.55,hash(vec2(id.y*.0+seed*7.,3.))*.55+r2*.45));
        vec3 in1=vec3(.52,.48,.42)*(.55+.6*r2); 
        if(tm==tt.y&&rd.y>0.){ vec2 c=abs(fract(h.xz/vec2(1.8,1.6))-.5); in1=vec3(.45)+vec3(5.)*step(c.x,.30)*step(c.y,.09); }
        else if(tm==tt.y) in1=vec3(.11,.09,.075);
        else if(tm==tt.z){ float q=hash(floor(h.xy/vec2(.9,.7))+r1*30.); in1*=.65+.7*q; in1=mix(in1,vec3(.07,.06,.06),step(h.y,rs.y*(.22+.18*q))); if(shop) in1=mix(in1,vec3(q,hash(vec2(q,2.)),hash(vec2(q,5.)))*.7,.35*step(.4,q)); }
        in1*=1.-.45*h.z/rs.z;
        if(shop&&(tm==tt.z||tm==tt.x)){ // shelves and goods, or a counter with people-high clutter
          vec2 sh=vec2(tm==tt.z?h.x:h.z,h.y)/vec2(.34,.62); float g1=hash(floor(sh)+r1*50.); vec2 sf=fract(sh); float item=step(.12,sf.x)*step(sf.x,.88)*step(.1,sf.y)*step(sf.y,.35+.55*g1);
          vec3 goods=mix(vec3(.55,.42,.28),vec3(g1,hash(vec2(g1,4.)),hash(vec2(g1,9.)))*.6,.22)*(.35+.8*hash(vec2(g1,6.))); in1=mix(vec3(.16,.12,.09),goods,item)*step(h.y,2.9)+vec3(.30,.26,.21)*step(2.9,h.y); in1*=.6+.6*r2; }
        if(!shop&&tm==tt.x) in1*=.35+.5*smoothstep(0.,rs.y,h.y);
        // Blinds at different heights
        float blind=step(1.-r2*.55,f.y)*step(.5,hash(rid+7.))*(shop?0.:1.); in1=mix(in1,vec3(.42,.39,.34),blind*.85);
        vec3 room=mix(vec3(.24),in1,near)*warm*(shop?.85:.40+.45*r2)*mix(.45,1.,uNight);
        room=mix(in1*uAmbient*.16,room,onA); 
        // The glass itself: every pane hangs a hair out of true, so reflections break at the joints
        vec3 gn=normalize(n+(T*(hash(id+seed*5.)-.5)+vec3(0.,hash(id+seed*8.)-.5,0.))*.028*near);
        vec3 rf=reflect(view,gn); float ndv=abs(dot(view,gn)); float fr0=style<.5||style>3.5?.24:.09; float F=fr0+(1.-fr0)*pow(1.-ndv,5.);
        vec3 sky=mix(mix(uHor*.8,uMid,smoothstep(0.,.4,abs(rf.y))),photo(vec3(rf.x,abs(rf.y),rf.z)),uPhoto);
        // What stands across the street
        float rl=max(length(rf.xz),.05); float hit=y+rf.y/rl*34.; float rowH=16.+46.*hash(vec2(floor((vW.z+rf.z/rl*30.)/24.),n.x)); float occ=1.-smoothstep(rowH-1.5,rowH+1.5,hit);
        vec2 oc=vec2((vW.z+rf.z/rl*30.)/2.4,hit/3.6); vec3 across=vec3(.06,.055,.055)*uAmbient+vec3(1.,.66,.36)*.35*step(.72,hash(floor(oc)))*uNight*near;
        vec3 mirrorC=mix(sky,across,occ*(shop||style<3.5?1.:.6));
        vec3 tintG=style<.5||style>3.5?mix(vec3(1.),vTint*1.7,.55):vec3(1.);
        vec3 pane=room*mix(1.,.62,step(style,.5))*(1.-F)+mirrorC*tintG*F*1.25; pane*=shade;
        col=mix(col,pane,win);
      }
      // Shop fascias, lit
      if(shop&&near>.01){ float run=3.; float si=floor(id.x/run); float sx=(mod(id.x,run)+f.x)/run; float s1=hash(vec2(si,seed*13.)), s2=hash(vec2(si+3.,seed*29.));
        vec2 q=vec2((sx-.12)/.76,(f.y-.79)/.18); float in2=step(0.,q.x)*step(q.x,1.)*step(0.,q.y)*step(q.y,1.)*step(vWall.z,1e4)*step(run*size.x*(si+1.),vWall.z+.1);
        float row=floor(s1*12.); float t=texture2D(tSigns,vec2(q.x,1.-(row+1.-q.y)/12.)).r;
        vec3 sc=s2<.34?vec3(1.,.86,.62):s2<.6?vec3(1.,.16,.09):s2<.8?vec3(.35,.75,1.):vec3(.55,1.,.6);
        col=mix(col,mix(vec3(.02,.02,.025),sc*2.4,t),in2*near*step(.22,hash(vec2(si,seed*17.)))); }
      // The Bow's six-storey triangles
      if(style>3.5&&style<4.5){ float k=23.4; float z=vWall.x+seed; vec2 q=vec2((vW.x*.7+vW.z*.7)/k*1.6,y/k); float a1=abs(fract(q.x+q.y*.5)-.5),a2=abs(fract(q.x-q.y*.5)-.5),a3=abs(fract(q.y)-.5); float e=.018+dist*.00003; float m=max(max(step(a1,e),step(a2,e)),step(.5-e*1.2,a3)); col=mix(col,vec3(.30,.34,.38)*lit*1.2+uGlow*.03,m*.85*step(z,1e6)); }
      col=mix(col,snowC,smoothstep(vInfo.z-.35,vInfo.z-.1,y)*.6);
    }
    float fog=1.-exp(-pow(dist*.00185,1.5));
    fog*=mix(1.,.45,smoothstep(20.,190.,vW.y));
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
