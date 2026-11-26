/* SHIKARDOS solar clock. Own implementation of USNO approximate coordinates.
 * https://aa.usno.navy.mil/faq/sun_approx
 * Rise/set: centre at -0.8333°, unobstructed sea-level horizon, standard refraction.
 * https://aa.usno.navy.mil/faq/RST_defs
 * No network, location lookup or dependency. UTC milliseconds, longitude east-positive.
 */
(() => {
  'use strict';
  const PLACE = Object.freeze({name:"Arkhipo-Osipovka",lat:44.37194,lon:38.52972,timeZone:'Europe/Moscow'});
  const RAD=Math.PI/180, DAY=86400000;
  const clamp=(v,a=0,b=1)=>Math.min(b,Math.max(a,v));
  const norm=v=>((v%360)+360)%360;
  function validPlace(p) {
    return !!p && Number.isFinite(p.lat) && Math.abs(p.lat)<=90 && Number.isFinite(p.lon) && Math.abs(p.lon)<=180;
  }
  function solarPosition(timestamp,place=PLACE) {
    const d=Number(timestamp)/DAY+2440587.5-2451545;
    if(!Number.isFinite(d)||!validPlace(place))throw new RangeError('Invalid solar input');
    const g=norm(357.529+.98560028*d)*RAD,q=norm(280.459+.98564736*d);
    const L=(q+1.915*Math.sin(g)+.020*Math.sin(2*g))*RAD,e=(23.439-.00000036*d)*RAD;
    const ra=Math.atan2(Math.cos(e)*Math.sin(L),Math.cos(L))/RAD;
    const decl=Math.asin(Math.sin(e)*Math.sin(L)),gmst=norm(280.46061837+360.98564736629*d);
    const hourAngle=norm(gmst+place.lon-ra+180)-180,lat=place.lat*RAD;
    const elevation=Math.asin(clamp(Math.sin(lat)*Math.sin(decl)+Math.cos(lat)*Math.cos(decl)*Math.cos(hourAngle*RAD),-1,1))/RAD;
    return {elevation,hourAngle,rising:hourAngle<0};
  }
  const formatters=new Map();
  function dateFormatter(zone) {
    if(!formatters.has(zone))formatters.set(zone,new Intl.DateTimeFormat('en-CA',{timeZone:zone,year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',second:'2-digit',hourCycle:'h23'}));
    return formatters.get(zone);
  }
  function parts(timestamp,zone) {return Object.fromEntries(dateFormatter(zone).formatToParts(new Date(timestamp)).map(p=>[p.type,p.value]));}
  function localDateKey(timestamp=Date.now(),zone=PLACE.timeZone) {
    const p=parts(timestamp,zone);return `${p.year}-${p.month}-${p.day}`;
  }
  function dayStart(key,zone=PLACE.timeZone) {
    if(!/^\d{4}-\d{2}-\d{2}$/.test(key))throw new RangeError('Invalid date');
    const target=Date.parse(key+'T00:00:00Z');
    if(!Number.isFinite(target)||new Date(target).toISOString().slice(0,10)!==key)throw new RangeError('Invalid date');
    let value=target;
    for(let i=0;i<5;i++) {
      const p=parts(value,zone);
      const actual=Date.UTC(+p.year,+p.month-1,+p.day,+p.hour,+p.minute,+p.second);
      const delta=target-actual;value+=delta;if(Math.abs(delta)<1000)break;
    }
    if(localDateKey(value,zone)!==key)throw new RangeError('Civil day unavailable');
    return value;
  }
  function solarEvents(key,place=PLACE) {
    const zone=place.timeZone||'UTC',start=dayStart(key,zone);
    const nextKey=new Date(Date.parse(key+'T12:00:00Z')+DAY).toISOString().slice(0,10);
    const end=dayStart(nextKey,zone),events={start,end};
    let highest=-91,lowest=91,peak=start;
    const samples=[];
    for(let t=start;t<=end;t=Math.min(t+300000,end)) {
      const h=solarPosition(t,place).elevation;samples.push([t,h]);
      if(h>highest){highest=h;peak=t;}lowest=Math.min(lowest,h);
      if(t===end)break;
    }
    for(const [height,up,down] of [[-.8333,'sunrise','sunset'],[-6,'dawn','dusk'],[-12,'blueMorning','blueEvening']]) {
      for(let i=1;i<samples.length;i++) {
        const [left,h0]=samples[i-1],[right,h1]=samples[i];
        if((h0<=height&&h1>height)||(h0>=height&&h1<height)) {
          let a=left,b=right;
          for(let j=0;j<22;j++){const m=(a+b)/2,h=solarPosition(m,place).elevation;if((h>height)===(h0>height))a=m;else b=m;}
          events[h1>h0?up:down]=(a+b)/2;
        }
      }
    }
    let a=Math.max(start,peak-300000),b=Math.min(end,peak+300000);
    for(let i=0;i<30;i++){const c=a+(b-a)/3,d=b-(b-a)/3;if(solarPosition(c,place).elevation>solarPosition(d,place).elevation)b=d;else a=c;}
    events.noon=(a+b)/2;
    events.polarDay=lowest>-.8333;events.polarNight=highest<-.8333;
    return events;
  }
  function rgb(hex){return hex.match(/[a-f\d]{2}/gi).map(x=>parseInt(x,16));}
  function mix(a,b,t){const x=rgb(a),y=rgb(b);return '#'+x.map((v,i)=>Math.round(clamp(v+(y[i]-v)*t,0,255)).toString(16).padStart(2,'0')).join('');}
  function luminance(c){const v=rgb(c).map(x=>{x/=255;return x<=.04045?x/12.92:((x+.055)/1.055)**2.4;});return v[0]*.2126+v[1]*.7152+v[2]*.0722;}
  function contrast(a,b){const x=luminance(a),y=luminance(b);return (Math.max(x,y)+.05)/(Math.min(x,y)+.05);}
  const palettes=[
    {h:-12,bg:'#090c10',panel:'#10161b',glow:'#142e46',accent:'#ddc493',hi:'#1c2b39',mid:'#101b25',low:'#0c121a'},
    {h:-6,bg:'#183851',panel:'#24465d',glow:'#4482b0',accent:'#ead39b',hi:'#26455d',mid:'#142c41',low:'#0b1b2a'},
    {h:0,bg:'#efdfc6',panel:'#f4eadb',glow:'#ffd6a2',accent:'#73512c',hi:'#496979',mid:'#213c51',low:'#112634'},
    {h:7,bg:'#d7edf2',panel:'#eaf5f7',glow:'#a4e2f6',accent:'#165e73',hi:'#3a657c',mid:'#1c3d54',low:'#102736'},
    {h:22,bg:'#edf5f5',panel:'#f9fcfb',glow:'#fff0cb',accent:'#146278',hi:'#416d80',mid:'#23475c',low:'#142e40'}
  ];
  function lightAt(timestamp,place=PLACE) {
    const sun=solarPosition(timestamp,place),h=sun.elevation;
    let a=palettes[0],b=a,t=0;
    for(let i=1;i<palettes.length;i++){b=palettes[i];if(h<=b.h){a=palettes[i-1];t=clamp((h-a.h)/(b.h-a.h));break;}a=b;}
    if(h>=palettes.at(-1).h)a=b=palettes.at(-1);
    const colors={},eased=t*t*(3-2*t);
    for(const key of ['bg','panel','glow','accent','hi','mid','low'])colors[key]=mix(a[key],b[key],eased);
    if(!sun.rising&&h>-6&&h<12)colors.glow=mix(colors.glow,'#f6bb91',.45*Math.sin(Math.PI*(h+6)/18));
    const lightText=luminance(colors.bg)<.179;
    // Near the text-polarity crossover keep the panel in the same contrast family.
    const provisional=lightText?'#ffffff':'#000000';
    if(contrast(provisional,colors.panel)<4.5)colors.panel=colors.bg;
    const backgrounds=[colors.bg,colors.panel];
    const readable=c=>backgrounds.every(bg=>contrast(c,bg)>=4.5);
    colors.ink=lightText?'#eef1f0':'#102b40';
    if(!readable(colors.ink))colors.ink=lightText?'#ffffff':'#000000';
    colors.quiet=lightText?'#b8c9d5':'#405969';
    if(!readable(colors.quiet))colors.quiet=colors.ink;
    if(!readable(colors.accent))colors.accent=colors.ink;
    // Approved night palette; brighter blue hours are atmospheric, not a second site.
    if(h<=-12){colors.ink='#eef1f0';colors.quiet='#a2adb0';}
    colors.onAccent=contrast('#ffffff',colors.accent)>contrast('#10202b',colors.accent)?'#ffffff':'#10202b';
    let phase;
    if(h<=-12)phase='night';else if(h<-6)phase='blue';else if(h<7)phase=sun.rising?'sunrise':'sunset';
    else if(Math.abs(sun.hourAngle)>45)phase=sun.rising?'morning':'evening';else phase='day';
    return {...sun,colors,phase,lightText,night:h<=-12};
  }
  globalThis.SHIKARDOSSolar=Object.freeze({PLACE,validPlace,solarPosition,localDateKey,dayStart,solarEvents,lightAt,contrast,mix});
})();
