'use strict';
// The programs that run on the graphics card.

const TOP = `#version 300 es
precision highp float; precision highp int; precision highp sampler2D; precision highp sampler2DShadow;
`;
const NOISE = `
float h21(vec2 p){ vec3 q=fract(p.xyx*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
vec3 h33(vec3 p){ p=fract(p*vec3(.1031,.1030,.0973)); p+=dot(p,p.yxz+33.33); return fract((p.xxy+p.yxx)*p.zyx); }
float soft(vec3 x){ vec3 i=floor(x),f=x-i; f=f*f*(3.-2.*f);
  #define H(a,b,c) h33(i+vec3(a,b,c)).x
  return mix(mix(mix(H(0,0,0),H(1,0,0),f.x),mix(H(0,1,0),H(1,1,0),f.x),f.y),mix(mix(H(0,0,1),H(1,0,1),f.x),mix(H(0,1,1),H(1,1,1),f.x),f.y),f.z); }
float fbm(vec3 p){ float a=.5,s=0.; for(int i=0;i<6;i++){ s+=a*soft(p); p=p*2.03+vec3(1.7,9.2,3.1); a*=.5; } return s; }
`;

// ---------------------------------------------------------------- everything solid
// A corner is placed by a matrix (0) or along a bent line (1). Fur is drawn as thin layers, one above the other.
const SOLID_VS = TOP + `
layout(location=0) in vec4 a_pos; layout(location=1) in vec3 a_nor; layout(location=2) in vec4 a_uv; layout(location=3) in vec2 a_mat;
uniform mat4 u_vp,u_model; uniform int u_mode,u_row; uniform sampler2D u_curve; uniform float u_layer,u_long; uniform vec4 u_fur; uniform vec3 u_comb;
out vec3 v_pos,v_nor,v_tan,v_obj; out vec4 v_uv; flat out int v_mat; out float v_ao;
vec4 row(float s,int r){ float x=clamp(s,0.,1.)*127.; int i=int(x); return mix(texelFetch(u_curve,ivec2(i,r),0),texelFetch(u_curve,ivec2(min(i+1,127),r),0),x-float(i)); }
void main(){
  vec3 p,n,t; v_obj=a_pos.xyz;
  if(u_mode==0){ mat3 m=mat3(u_model); p=(u_model*vec4(a_pos.xyz,1.)).xyz; n=normalize(transpose(inverse(m))*a_nor); t=m[0]; }
  else { vec4 c=row(a_pos.w,u_row); vec3 T=normalize(row(a_pos.w,u_row+1).xyz),N=normalize(row(a_pos.w,u_row+2).xyz),B=cross(T,N);
    p=c.xyz+(T*a_pos.x+N*a_pos.y+B*a_pos.z)*c.w; n=normalize(T*a_nor.x+N*a_nor.y+B*a_nor.z); t=T; v_obj=vec3(a_pos.w*u_long,a_pos.yz); }
  float l=u_fur.x*a_uv.w*u_layer; p+=n*l+u_comb*l*u_layer;
  v_pos=p; v_nor=n; v_tan=t; v_uv=a_uv; v_mat=int(a_mat.x+.5); v_ao=a_mat.y; gl_Position=u_vp*vec4(p,1.);
}`;
const SHADOW_FS = TOP + `void main(){}`;

const SOLID_FS = TOP + NOISE + `
in vec3 v_pos,v_nor,v_tan,v_obj; in vec4 v_uv; flat in int v_mat; in float v_ao;
uniform vec3 u_eye,u_from,u_above,u_beside,u_below,u_tint,u_comb; uniform vec4 u_lp[8],u_lc[8],u_fur; uniform int u_ln; uniform mat4 u_lvp,u_svp; uniform sampler2DShadow u_shadow,u_open; uniform sampler2D u_noise,u_page;
uniform float u_layer,u_time; uniform vec4 u_gaze,u_lids,u_glow,u_seam; uniform vec3 u_iris,u_seeds[26]; uniform int u_inside; uniform float u_say,u_see,u_dice,u_thin;
out vec4 o;

vec3 dome(vec3 d){ return d.y>0.?mix(u_beside,u_above,sqrt(d.y)):mix(u_beside,u_below,sqrt(-d.y)); }
vec3 room(vec3 d,float r){                                              // what a shiny surface sees around it: two soft lamps in the dark
  float s=mix(60.,2.5,sqrt(r)); vec3 c=dome(d)*.6;
  c+=vec3(.62,.56,.46)*smoothstep(.05,.95,d.y)*(1.-.4*r)+vec3(.20,.16,.12)*smoothstep(.0,.9,d.z);
  c+=vec3(1.,.80,.52)*2.4*pow(max(dot(d,normalize(vec3(-.55,.70,.50))),0.),s)+vec3(.35,.55,1.)*1.5*pow(max(dot(d,normalize(vec3(.85,.30,.10))),0.),s);
  return c; }
float open(sampler2DShadow m,mat4 a,vec3 p,vec3 n,float off,float wide,float bias){ vec4 q=a*vec4(p+n*off,1.); vec3 s=q.xyz/q.w*.5+.5; if(min(min(s.x,s.y),s.z)<0.||max(max(s.x,s.y),s.z)>1.) return 1.;
  float k=0.; for(int i=0;i<4;i++) k+=texture(m,vec3(s.xy+(vec2(i&1,i>>1)-.5)*wide,s.z-bias)); return k*.25; }
float sun(vec3 p,vec3 n){ return open(u_shadow,u_lvp,p,n,.012,.0012,.0006); }
// light from the whole sky: every picture in the pile looks in one other direction, together they make soft shade in every corner
vec3 sky(vec3 p,vec3 n,float wrap){ float c=max((dot(n,u_from)+wrap)/(1.+wrap),0.); return dome(u_from)*2.*c*open(u_open,u_svp,p,n,.02,.0045,.0012)+dome(n)*.16; }

float matte=1.;                                                         // paper and cloth behind the stage do not shine at all
vec3 light(vec3 p,vec3 N,vec3 V,vec3 alb,float rough,float metal,float ao,float sheen){
  vec3 F0=mix(vec3(.045*matte),alb,metal),kd=alb*(1.-metal),c=vec3(0.); float a=rough*rough,a2=a*a,nv=max(dot(N,V),.05);
  for(int i=0;i<u_ln;i++){
    vec3 L=u_lp[i].xyz-p*u_lp[i].w; float d2=dot(L,L); L/=sqrt(d2);
    vec3 E=u_lc[i].rgb*(u_lp[i].w>.5?1./(d2+u_lc[i].w*u_lc[i].w):1.); if(i==0) E*=sun(p,N);
    float nl=dot(N,L); vec3 H=normalize(L+V); float nh=max(dot(N,H),0.),vh=max(dot(V,H),0.),k=nh*nh*(a2-1.)+1.;
    vec3 F=F0+(1.-F0)*pow(1.-vh,5.); float D=a2/(3.1416*k*k),G=.25/(mix(nv,1.,a*.5)*mix(max(nl,0.),1.,a*.5)+.002);
    c+=E*max(nl,0.)*(kd*(1.-F)*.3183+min(D*G,40.)*F)+E*kd*sheen*pow(1.-nv,3.)*clamp(nl+.5,0.,1.)*.3; }
  vec3 Fr=F0+(max(vec3(1.-rough),F0)-F0)*pow(1.-nv,5.);
  return c+(kd*sky(p,N,0.)+Fr*room(reflect(-V,N),rough))*ao; }

vec3 furry(vec3 p,vec3 N,vec3 T,vec3 V,vec3 alb,float h){                // light on hair: soft around the form, brighter towards the tips, a glow at the edge
  float root=mix(.36,1.06,smoothstep(0.,.95,h)),nv=max(dot(N,V),0.); vec3 c=vec3(0.);
  for(int i=0;i<u_ln;i++){
    vec3 L=u_lp[i].xyz-p*u_lp[i].w; float d2=dot(L,L); L/=sqrt(d2); vec3 E=u_lc[i].rgb*(u_lp[i].w>.5?1./(d2+u_lc[i].w*u_lc[i].w):1.); if(i==0) E*=mix(.12,1.,sun(p,N));
    float w=clamp((dot(N,L)+.42)/1.42,0.,1.),tl=dot(T,L),tv=dot(T,V),sl=sqrt(max(1.-tl*tl,0.)),sv=sqrt(max(1.-tv*tv,0.)); w*=w;
    c+=E*(alb*.3183*w*mix(1.,sl*1.2,.45)*root+vec3(.05)*pow(max(sl*sv-tl*tv,0.),20.)*w*h+alb*.42*pow(1.-nv,2.4)*pow(clamp(dot(-L,V)*.6+.55,0.,1.),3.)*h); }
  return c+alb*sky(p,N,.35)*root*(1.+.35*pow(1.-nv,2.)); }

void main(){
  if(u_thin==0.&&u_see<1.&&fract(h21(gl_FragCoord.xy)+u_dice)>u_see) discard;
  vec3 N=normalize(v_nor),V=normalize(u_eye-v_pos),emit=vec3(0.),alb=v_uv.rgb*u_tint; float rough=.5,metal=0.,ao=v_ao,sheen=0.;
  if(v_mat==4){                                                          // fur: every cell of a fine grid holds one hair, thinner towards its tip
    if(u_layer>0.&&v_uv.w<.02) discard; vec3 q=v_obj*u_fur.y,clump=(vec3(soft(q*.16),soft(q*.16+7.),soft(q*.16+13.))-.5)*2.; q+=clump*u_layer*1.6*u_fur.w;
    vec3 n=floor(q),f=q-n; float a=9.,id=0.; for(int k=-1;k<=1;k++) for(int j=-1;j<=1;j++) for(int i=-1;i<=1;i++){ vec3 g=vec3(i,j,k),r3=h33(n+g),r=g+.1+r3*.8-f; r-=N*0.; float d=dot(r,r); if(d<a){ a=d; id=r3.x; } }
    float tall=mix(.62,1.,id),k=u_layer/tall; if(u_layer>0.&&sqrt(a)>u_fur.z*(1.-pow(k,1.6))) discard; if(k>1.) discard;
    vec3 T=normalize(N+u_comb*2.*u_layer+clump*.35); alb*=mix(.90,1.08,id)*mix(vec3(.74,.72,.80),vec3(1.),smoothstep(0.,.8,u_layer)); o=vec4(min(furry(v_pos,normalize(N+clump*.22*u_layer),T,V,alb,max(u_layer,v_uv.w<.02?1.:.0)),vec3(40.)),1.); return; }
  if(v_mat==0){ rough=v_uv.w; if(rough>.88) matte=.12; }
  else if(v_mat==1){ rough=v_uv.w; metal=1.; }
  else if(v_mat==2){ emit=alb*v_uv.w*u_say; alb*=.25; rough=.4; }
  else if(v_mat==8){ rough=.92; sheen=1.; alb*=mix(.86,1.1,soft(v_obj*90.)); N=normalize(N+(h33(floor(v_obj*150.))-.5)*.12); }
  else if(v_mat==7){ o=vec4(pow(texture(u_page,v_uv.xy).rgb,vec3(2.2))*v_uv.w*u_say,1.); return; }                                    // a screen: no lamp ever shines on it, so it can always be read
  else if(v_mat==9){ vec4 p=texture(u_page,v_uv.xy); if(p.a<.5) discard; alb=pow(p.rgb,vec3(2.2)); rough=.5; emit=alb*v_uv.w*u_say; }                              // something printed
  else if(v_mat==5){                                                     // an eye: white, iris, pupil, two lids; the front is +x
    vec3 e=normalize(v_obj),g=normalize(vec3(1.,u_gaze.y,u_gaze.x)); float r=acos(clamp(dot(e,g),-1.,1.)),R=u_gaze.w;
    float iris=smoothstep(R+.03,R-.03,r),pupil=smoothstep(.02,-.02,r-R*u_gaze.z),ring=smoothstep(R*.70,R*.99,r); vec3 i=u_iris*mix(.34,1.9,smoothstep(.45,-.75,e.y-g.y))*(1.-.78*ring);
    alb=mix(vec3(.86,.89,.96),i,iris); alb=mix(alb,vec3(.006,.008,.016),pupil); emit=u_iris*iris*(1.-pupil)*(1.-ring)*smoothstep(.25,-.9,e.y-g.y)*.35;
    float top=mix(1.25,-.52,u_lids.x)+u_lids.z*e.z-.22*e.z*e.z,low=mix(-1.25,.10,u_lids.y)+.30*e.z*e.z-.10,seam=(top+low)*.5-u_lids.w*(e.z*e.z-.12); bool shut=top<=low; float cut=shut?-abs(e.y-seam):min(top-e.y,e.y-low); rough=.05;
    vec3 a=normalize(V+normalize(vec3(-.50,.80,.62))),b=normalize(V+normalize(vec3(.55,-.45,.70))); float lid=shut?1.:smoothstep(.01,-.01,cut);
    emit+=(vec3(1.,.98,.94)*2.6*smoothstep(.945,.965,dot(N,a))+vec3(.75,.85,1.)*.75*smoothstep(.982,.990,dot(N,b)))*(1.-lid)*smoothstep(1.2,1.,r); alb*=mix(.45,1.,smoothstep(.0,.28,top-e.y));
    vec3 fuzz=mix(vec3(soft(v_obj*22.),soft(v_obj*22.+5.),soft(v_obj*22.+11.)),vec3(.62,.5,.5),v_uv.w); alb=mix(alb,u_tint*(.62+.55*fuzz.x)*mix(.05,1.,smoothstep(shut?.035:.012,shut?.085:.07,-cut)),lid); rough=mix(rough,mix(.95,.54,v_uv.w),lid); if(lid>.5) N=normalize(N+(fuzz-.5)*.8*(1.-v_uv.w)); }
  else if(v_mat==3){                                                     // gold letters; a broken face looks like honeycomb toffee
    float n=texture(u_noise,v_obj.xy*.55+v_obj.z).r,m=texture(u_noise,v_obj.xy*2.3).g; N=normalize(N+(texture(u_noise,v_obj.xy*.8+.3).rgb-.5)*.05); alb=u_tint; metal=1.; rough=.20+.14*n*m;
    vec3 R=reflect(-V,N); float h=clamp(v_obj.y,0.,1.),y=R.y*1.1+.25*R.x+(h-.5)*.9,g=smoothstep(-.75,.70,y),bar=smoothstep(.10,.0,abs(R.y-.10*R.x-u_glow.y))*step(.001,u_glow.z),wave=smoothstep(.36,.64,texture(u_noise,vec2(v_obj.x*.16+R.x*.25,y*.30)).b);
    emit=alb*smoothstep(-.1,.8,R.z)*(mix(.26,1.22,g*g)*mix(.78,1.22,wave)+bar*u_glow.z*2.2)*mix(vec3(1.,.72,.50),vec3(1.,1.02,1.08),g)+alb*max(N.y,0.)*.42;       // a big soft lamp in front, and a glint that travels
    float cut=smoothstep(-.25,.25,v_uv.z); if(cut>0.){ float p1=smoothstep(.35,.62,soft(v_obj*34.)),p2=soft(v_obj*80.); vec3 t=mix(vec3(1.,.50,.10),vec3(1.,.78,.36),p1*.7+p2*.3); alb=mix(alb,t*.92,cut); metal*=1.-cut; rough=mix(rough,.55,cut); emit*=1.-cut; emit+=t*.10*cut; ao*=mix(1.,mix(.55,1.,p1),cut); N=normalize(N+(vec3(soft(v_obj*34.+3.),soft(v_obj*34.+9.),soft(v_obj*34.+17.))-.5)*.9*cut); }
    if(u_seam.x>0.){ float a=9.,b=9.; for(int i=0;i<26;i++){ vec3 q=v_obj-u_seeds[i]; float d=dot(q,q); if((u_inside>>i&1)==1) a=min(a,d); else b=min(b,d); } float e=.5*abs(sqrt(a)-sqrt(b)); emit+=vec3(1.,.72,.28)*u_seam.x*(smoothstep(.020,.003,e)*5.+exp(-e*26.)*.55); } }
  else if(v_mat==6){                                                     // moon dust with a little sparkle
    float a=fbm(vec3(v_pos.xz*1.3,1.)),b=soft(vec3(v_pos.xz*9.,3.)),c=soft(vec3(v_pos.xz*34.,5.)); alb*=mix(.72,1.18,a)*mix(.92,1.06,b)*mix(.94,1.05,c); rough=.93; sheen=.6;
    vec2 e=vec2(.03,0.); float k=fbm(vec3(v_pos.xz*3.1,7.)); N=normalize(N+vec3(k-fbm(vec3((v_pos.xz+e.xy)*3.1,7.)),0.,k-fbm(vec3((v_pos.xz+e.yx)*3.1,7.)))*2.2);
    vec3 s=h33(vec3(floor(v_pos.xz*46.),2.)); emit=vec3(.7,.85,1.)*step(.9965,s.z)*(.15+.35*pow(.5+.5*sin(u_time*2.+s.x*40.),4.)); }
  if(u_thin!=0.&&dot(N,V)<0.) N=-N; vec3 c=min(light(v_pos,N,V,alb,rough,metal,ao,sheen)+emit,vec3(60.)); o=vec4(c,1.);
  if(u_thin<0.){ float f=dot(N,V),a=u_see*f*f*(3.-2.*f); o=vec4(c*a,a); }                                                            // smoke: soft at the edge
  if(u_thin>0.){ float a=clamp(u_see+(1.-u_see)*u_thin*pow(1.-abs(dot(N,V)),3.),0.,1.); o=vec4(c*a+max(c-1.,0.)*(1.-a)*u_thin,a); }   // glass and wings: thicker towards the edge
}`;

// ---------------------------------------------------------------- the picture as a whole
const FILL_VS = TOP + `out vec2 v; void main(){ v=vec2((gl_VertexID<<1)&2,gl_VertexID&2); gl_Position=vec4(v*2.-1.,0.,1.); }`;
const SPACE_FS = TOP + NOISE + `
in vec2 v; uniform vec2 u_size; uniform vec4 u_place; out vec4 o;
float stars(vec2 p,float n,float many){ vec2 c=floor(p*n),f=fract(p*n); float s=0.; vec3 r=h33(vec3(c,n)); if(r.z<many){ vec2 d=(f-.15-.7*r.xy)*u_size.y/n; s=exp(-dot(d,d)*mix(2.2,.55,pow(r.z/many,4.)))*(.05+pow(r.z/many,7.)*2.4); } return s; }
void main(){
  vec2 p=(v-.5)*vec2(u_size.x/u_size.y,1.),q=p*u_place.z+u_place.xy;
  vec2 w=vec2(fbm(vec3(q*1.2,1.)),fbm(vec3(q*1.2+5.2,2.)))-.5; float a=fbm(vec3(q*1.5+w*2.2,3.)),b=fbm(vec3(q*3.4+w*3.,7.)),c=fbm(vec3(q*7.+w*2.,11.));
  float cloud=pow(smoothstep(.34,.78,a*.74+b*.28),1.7),dark=smoothstep(.46,.72,b*.8+c*.25);
  vec3 k=vec3(.0040,.0066,.018)+vec3(.010,.036,.140)*cloud*1.9+vec3(.040,.130,.340)*pow(cloud,2.4)*smoothstep(.25,.75,c)*1.7;
  k+=vec3(.46,.23,.070)*pow(smoothstep(.50,.90,a*.58+c*.50),2.2)*u_place.w; k*=1.-.78*dark;
  k+=vec3(.78,.87,1.)*(stars(p,15.,.22)*1.3+stars(p+3.1,31.,.18)*.7+stars(p+7.7,70.,.16)*.35)*(1.-.45*cloud);
  o=vec4(k,1.); }`;
const COPY_FS = TOP + `in vec2 v; uniform sampler2D u_a; uniform float u_k; out vec4 o; void main(){ o=max(texture(u_a,v),0.)*u_k; }`;
const DOWN_FS = TOP + `in vec2 v; uniform sampler2D u_a; uniform vec2 u_px; out vec4 o;
void main(){ vec4 c=texture(u_a,v)*4.; for(int i=0;i<4;i++){ vec2 d=vec2(i&1,i>>1)*2.-1.; c+=texture(u_a,v+d*u_px)*2.+texture(u_a,v+vec2(d.x,0.)*u_px*2.*float(i<2)+vec2(0.,d.y)*u_px*2.*float(i>1)); } o=c/16.; }`;
const UP_FS = TOP + `in vec2 v; uniform sampler2D u_a; uniform vec2 u_px; uniform float u_k; out vec4 o;
void main(){ vec4 c=vec4(0.); for(int y=-1;y<=1;y++) for(int x=-1;x<=1;x++) c+=texture(u_a,v+vec2(x,y)*u_px)*float((2-abs(x))*(2-abs(y))); o=c/16.*u_k; }`;
// the last step: glow, darker corners, soft highlights. A film without a background gets two pictures: the colours, which
// run on a little past every edge so that no wrong colour shows there, and how solid every point is. There u_edge is the
// width of the part on both sides where everything fades away.
const FINISH_FS = TOP + NOISE + `in vec2 v; uniform sampler2D u_a,u_b; uniform float u_gain,u_bloom,u_edge; uniform int u_part; out vec4 o;
vec3 tone(vec3 c){ c=1.-exp(-c); c=mix(c,c*c*(3.-2.*c),.35); return pow(c,vec3(1./2.2)); }
void main(){ vec4 t=texture(u_a,v); vec3 g=texture(u_b,v).rgb*u_bloom,c=t.rgb+g; vec2 d=v-.5; float dither=(h21(gl_FragCoord.xy)-.5)/1023.;
  if(u_part==0){ o=vec4(tone(c*u_gain*(1.-u_edge*dot(d,d)))+dither,1.); return; }
  if(u_part==2){ float e=max(u_edge,1e-4); o=vec4(vec3(min(t.a,1.)*smoothstep(0.,e,v.x)*smoothstep(0.,e,1.-v.x)),1.); return; }
  vec4 b=texture(u_b,v); vec3 near=mix(vec3(.05,.24,.95),b.rgb/max(b.a,1e-4),smoothstep(.25,.8,b.a)); o=vec4(tone(mix(near,t.rgb/max(t.a,.004),smoothstep(.004,.3,t.a))*u_gain)+dither,1.); }`;
