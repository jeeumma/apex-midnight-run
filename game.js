(() => {
  const container = document.querySelector("#scene");
  const canvas = document.createElement("canvas");
  const gl = canvas.getContext("webgl", { alpha: true, antialias: true, powerPreference: "high-performance" });
  if (!gl) throw new Error("WebGL is required to run APEX Racing.");
  container.appendChild(canvas);

  const vertexSource = `
    attribute vec3 aPosition;
    attribute vec3 aColor;
    uniform mat4 uMatrix;
    varying vec3 vColor;
    varying float vFog;
    void main() {
      gl_Position = uMatrix * vec4(aPosition, 1.0);
      vColor = aColor;
      vFog = clamp((-aPosition.z - 90.0) / 380.0, 0.0, 0.82);
    }
  `;
  const fragmentSource = `
    precision mediump float;
    uniform vec3 uFogColor;
    varying vec3 vColor;
    varying float vFog;
    void main() { gl_FragColor = vec4(mix(vColor, uFogColor, vFog), 1.0); }
  `;
  function compileShader(type, source) {
    const shader = gl.createShader(type);
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(shader));
    return shader;
  }
  const program = gl.createProgram();
  gl.attachShader(program, compileShader(gl.VERTEX_SHADER, vertexSource));
  gl.attachShader(program, compileShader(gl.FRAGMENT_SHADER, fragmentSource));
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(program));
  gl.useProgram(program);
  const vertexBuffer = gl.createBuffer();
  const positionLocation = gl.getAttribLocation(program, "aPosition");
  const colorLocation = gl.getAttribLocation(program, "aColor");
  const matrixLocation = gl.getUniformLocation(program, "uMatrix");
  const fogLocation = gl.getUniformLocation(program, "uFogColor");
  gl.enable(gl.DEPTH_TEST);
  gl.depthFunc(gl.LEQUAL);
  gl.disable(gl.CULL_FACE);
  gl.clearColor(0, 0, 0, 0);

  const tint = (hex, amount = 1) => {
    const raw = hex.replace("#", "");
    return [0, 2, 4].map(i => Math.min(1, parseInt(raw.slice(i, i + 2), 16) / 255 * amount));
  };
  const positions = [], colors = [];
  const vertex = (p, color) => { positions.push(p[0], p[1], p[2]); colors.push(color[0], color[1], color[2]); };
  function face(a, b, c, d, color, light = 1) {
    const shaded = color.map(v => Math.min(1, v * light));
    vertex(a, shaded); vertex(b, shaded); vertex(c, shaded);
    vertex(a, shaded); vertex(c, shaded); vertex(d, shaded);
  }
  function box(x, y, z, w, h, d, hex, yaw = 0) {
    const c = tint(hex), co = Math.cos(yaw), si = Math.sin(yaw);
    const point = (px, py, pz) => [x + px * co + pz * si, y + py, z - px * si + pz * co];
    const x0 = -w / 2, x1 = w / 2, y0 = 0, y1 = h, z0 = -d / 2, z1 = d / 2;
    face(point(x0,y0,z0),point(x1,y0,z0),point(x1,y1,z0),point(x0,y1,z0),c,.86);
    face(point(x1,y0,z1),point(x0,y0,z1),point(x0,y1,z1),point(x1,y1,z1),c,.66);
    face(point(x0,y0,z1),point(x0,y0,z0),point(x0,y1,z0),point(x0,y1,z1),c,.74);
    face(point(x1,y0,z0),point(x1,y0,z1),point(x1,y1,z1),point(x1,y1,z0),c,.96);
    face(point(x0,y1,z0),point(x1,y1,z0),point(x1,y1,z1),point(x0,y1,z1),c,1.22);
    face(point(x0,y0,z1),point(x1,y0,z1),point(x1,y0,z0),point(x0,y0,z0),c,.48);
  }
  function cone(x, y, z, radius, height, hex, sides = 7) {
    const c = tint(hex);
    for (let i = 0; i < sides; i++) {
      const a = i / sides * Math.PI * 2, b = (i + 1) / sides * Math.PI * 2;
      const p1 = [x + Math.cos(a) * radius, y, z + Math.sin(a) * radius];
      const p2 = [x + Math.cos(b) * radius, y, z + Math.sin(b) * radius];
      const top = [x, y + height, z];
      vertex(p1, c.map(v => v * .73));
      vertex(p2, c.map(v => v * .73));
      vertex(top, c.map(v => v * (i % 3 === 0 ? 1.22 : .91)));
    }
  }
  function cylinderX(x, y, z, radius, width, hex, sides = 12) {
    const c = tint(hex);
    for (let i = 0; i < sides; i++) {
      const a = i / sides * Math.PI * 2, b = (i + 1) / sides * Math.PI * 2;
      const p1 = [x-width/2,y+Math.sin(a)*radius,z+Math.cos(a)*radius];
      const p2 = [x+width/2,y+Math.sin(a)*radius,z+Math.cos(a)*radius];
      const p3 = [x+width/2,y+Math.sin(b)*radius,z+Math.cos(b)*radius];
      const p4 = [x-width/2,y+Math.sin(b)*radius,z+Math.cos(b)*radius];
      face(p1,p2,p3,p4,c,.76+.25*Math.abs(Math.cos(a)));
    }
  }
  function sphere(x, y, z, r, hex) {
    const c = tint(hex), rows = 8, cols = 16;
    for (let row=0; row<rows; row++) for (let col=0; col<cols; col++) {
      const point = (u,v) => [x+r*Math.sin(u)*Math.cos(v),y+r*Math.cos(u),z+r*Math.sin(u)*Math.sin(v)];
      const p1=point(row/rows*Math.PI,col/cols*Math.PI*2);
      const p2=point((row+1)/rows*Math.PI,col/cols*Math.PI*2);
      const p3=point((row+1)/rows*Math.PI,(col+1)/cols*Math.PI*2);
      const p4=point(row/rows*Math.PI,(col+1)/cols*Math.PI*2);
      face(p1,p2,p3,p4,c,1);
    }
  }
  function quad(a,b,c,d,hex) { face(a,b,c,d,tint(hex),1); }
  function multiply(a,b) {
    const out=new Float32Array(16);
    for(let col=0;col<4;col++) for(let row=0;row<4;row++)
      out[col*4+row]=a[row]*b[col*4]+a[4+row]*b[col*4+1]+a[8+row]*b[col*4+2]+a[12+row]*b[col*4+3];
    return out;
  }
  function viewMatrix(eye,target) {
    const norm=v=>{const n=Math.hypot(...v);return v.map(x=>x/n);};
    const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
    const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
    const z=norm([eye[0]-target[0],eye[1]-target[1],eye[2]-target[2]]);
    const x=norm(cross([0,1,0],z)), y=cross(z,x);
    return new Float32Array([x[0],y[0],z[0],0,x[1],y[1],z[1],0,x[2],y[2],z[2],0,-dot(x,eye),-dot(y,eye),-dot(z,eye),1]);
  }
  function projectionMatrix(fov,aspect,near,far) {
    const f=1/Math.tan(fov/2),nf=1/(near-far);
    return new Float32Array([f/aspect,0,0,0,0,f,0,0,0,0,(far+near)*nf,-1,0,0,2*far*near*nf,0]);
  }

  const roadWidth=17;
  const lapLength=1200,totalLaps=3,targetDistance=lapLength*totalLaps;
  const roadCurve=s=>{
    const phase=s/lapLength*Math.PI*2;
    return Math.sin(phase)*14+Math.sin(phase*2)*5+Math.sin(phase*3)*2;
  };
  const roadSegments=240,roadSegmentLength=2.9;
  let mode="home",speed=0,playerX=0,distance=0,elapsed=0,nitro=100;
  let steering=0,nitroActive=false,collisionCooldown=0,worldTime=0,worldDelta=0;
  const keys=new Set();
  const grid=[
    {lane:-4.5,z:-6},{lane:0,z:-6},{lane:4.5,z:-6},
    {lane:-4.5,z:0},{lane:4.5,z:0}
  ];
  const traffic=grid.map((start,i)=>({
    ...start,startLane:start.lane,startZ:start.z,speed:0,targetSpeed:[165,188,174,196,180][i],
    color:["#d0a333","#346c8c","#e7e1d4","#596b4b","#8d4140"][i]
  }));
  const trees=Array.from({length:96},(_,i)=>({z:-16-i*11.5,side:i%2?1:-1,offset:14+(i*13%25),scale:.8+(i*17%44)/100}));
  const lamps=Array.from({length:24},(_,i)=>({z:-24-i*48,side:i%2?1:-1}));
  const reflectors=Array.from({length:160},(_,i)=>({z:-i*7.2,side:i%2?1:-1}));
  const fogColor=tint("#ad8982");

  function drawCar(x,z,color,scale=1,playerCar=false) {
    box(x,.39*scale,z,2.05*scale,.48*scale,4.05*scale,color);
    box(x,.83*scale,z-.95*scale,1.9*scale,.2*scale,1.5*scale,color);
    box(x,.82*scale,z+.78*scale,1.88*scale,.18*scale,1.2*scale,color);
    box(x,.78*scale,z+.05*scale,1.52*scale,.68*scale,1.8*scale,"#17303b");
    box(x,1.13*scale,z+.04*scale,1.32*scale,.1*scale,.88*scale,"#20272b");
    box(x,.37*scale,z-2.04*scale,2.08*scale,.22*scale,.15*scale,"#17191c");
    box(x,.37*scale,z+2.04*scale,2.08*scale,.2*scale,.15*scale,"#17191c");
    for(const side of [-1,1]) {
      box(x+side*.72*scale,.67*scale,z-2.08*scale,.38*scale,.12*scale,.07*scale,"#fff0ce");
      box(x+side*.72*scale,.66*scale,z+2.08*scale,.4*scale,.13*scale,.07*scale,"#ff3829");
      for(const axle of [-1.28,1.28]) {
        cylinderX(x+side*1.01*scale,.38*scale,z+axle*scale,.39*scale,.28*scale,"#111316",10);
        cylinderX(x+side*1.16*scale,.38*scale,z+axle*scale,.21*scale,.03*scale,"#b9bec0",8);
      }
    }
    if(playerCar) {
      box(x,1.08*scale,z+1.62*scale,1.84*scale,.09*scale,.3*scale,"#17191c");
      box(x,.56*scale,z+2.35*scale,1.3*scale,.05*scale,.1*scale,"#ff3025");
    }
  }
  function drawScenery() {
    const base=roadCurve(distance);
    sphere(-80,51,-235,11,"#ffc09a");
    for(let range=0;range<3;range++) {
      const z=[-370,-250,-175][range], height=[100,68,42][range];
      for(let i=0;i<13;i++) {
        const x=-225+i*38+(range?14:0), width=30+Math.abs(Math.sin(i*3.7+range))*20;
        const color=["#675558","#51484a","#444447"][range];
        cone(x,-8,z+Math.sin(i*.6)*8,width,height*(.48+Math.abs(Math.sin(i*2.1))*.52),color,5);
      }
    }
    quad([-600,-.24,100],[600,-.24,100],[600,-.24,-1000],[-600,-.24,-1000],"#343b39");
    for(let i=0;i<roadSegments;i++) {
      const z=18-i*roadSegmentLength, center=roadCurve(distance-z)-base, nextZ=z-roadSegmentLength;
      const nextCenter=roadCurve(distance-nextZ)-base;
      quad([center-roadWidth/2,0,z],[center+roadWidth/2,0,z],[nextCenter+roadWidth/2,0,nextZ],[nextCenter-roadWidth/2,0,nextZ],i%2?"#292d31":"#2b2e31");
      quad([center-roadWidth/2-4,-.01,z],[center-roadWidth/2,-.01,z],[nextCenter-roadWidth/2,-.01,nextZ],[nextCenter-roadWidth/2-4,-.01,nextZ],"#b8ae9e");
      quad([center+roadWidth/2,-.01,z],[center+roadWidth/2+4,-.01,z],[nextCenter+roadWidth/2+4,-.01,nextZ],[nextCenter+roadWidth/2,-.01,nextZ],"#b8ae9e");
      for(const edge of [-1,1]) {
        const x1=center+edge*(roadWidth/2-.23),x2=nextCenter+edge*(roadWidth/2-.23);
        quad([x1-.08,.025,z],[x1+.08,.025,z],[x2+.08,.025,nextZ],[x2-.08,.025,nextZ],"#e6d6ba");
      }
      if(Math.floor((distance-z)/12)%2===0) for(const lane of [-1,1]) {
        const x1=center+lane*roadWidth/6,x2=nextCenter+lane*roadWidth/6;
        quad([x1-.045,.028,z],[x1+.045,.028,z],[x2+.045,.028,nextZ],[x2-.045,.028,nextZ],"#d3c7ac");
      }
    }
    const firstGate=Math.max(0,Math.floor((distance-360)/lapLength));
    const lastGate=Math.min(totalLaps,Math.ceil((distance+18)/lapLength));
    for(let gate=firstGate;gate<=lastGate;gate++) {
      const marker=gate*lapLength,z=distance-marker-(gate===0?28:0);
      if(z < -660 || z > 18)continue;
      const center=roadCurve(distance-z)-base;
      const cellWidth=roadWidth/16;
      for(let row=0;row<2;row++) {
        const rowZ=z-row*.58;
        const rowCenter=roadCurve(distance-rowZ)-base;
        for(let cell=0;cell<16;cell++) {
          const x=rowCenter-roadWidth/2+cell*cellWidth;
          const color=(row+cell)%2===0?"#f1eee5":"#17191c";
          quad([x,.034,rowZ],[x+cellWidth,.034,rowZ],[x+cellWidth,.034,rowZ-.58],[x,.034,rowZ-.58],color);
        }
      }
      for(const side of [-1,1]) {
        const postX=center+side*10.4;
        box(postX,0,z,.42,7.2,.5,"#303538");
        box(postX,1.1,z,.46,.42,.56,"#ff6138");
        box(postX,5.9,z,.46,.42,.56,"#ff6138");
      }
      box(center,7.05,z,21.2,.56,.58,"#202529");
      box(center,7.04,z-.31,21.2,.12,.08,"#ff6138");
      for(let light=0;light<7;light++)box(center-7.5+light*2.5,6.52,z,.35,.2,.3,light%2?"#ffe3bd":"#ff6138");
    }
    for(const tree of trees) {
      tree.z+=worldDelta;if(tree.z>20)tree.z-=1120;
      const x=roadCurve(distance-tree.z)-base+tree.side*tree.offset,s=tree.scale;
      box(x,0,tree.z,.36*s,2.4*s,.36*s,"#55483c");
      for(let layer=0;layer<4;layer++)cone(x,(1.3+layer*.75)*s,tree.z,(1.8-layer*.34)*s,2.35*s,layer%2?"#30423c":"#263c38",7);
    }
    for(const lamp of lamps) {
      lamp.z+=worldDelta;if(lamp.z>20)lamp.z-=1176;
      const x=roadCurve(distance-lamp.z)-base+lamp.side*13;
      box(x,0,lamp.z,.14,7.7,.14,"#34393b");
      box(x-lamp.side*.85,7.65,lamp.z,1.8,.11,.11,"#34393b");
      box(x-lamp.side*1.65,7.45,lamp.z,.4,.16,.34,"#ffd39e");
      box(x-lamp.side*1.65,7.35,lamp.z,.35,.08,.28,"#ffc078");
    }
    for(const item of reflectors) {
      item.z+=worldDelta;if(item.z>16)item.z-=1160;
      const x=roadCurve(distance-item.z)-base+item.side*9.35;
      box(x,.15,item.z,.13,.32,.1,"#ff6947");
    }
    for(const rival of traffic) {
      const x=roadCurve(distance-rival.z)-base+rival.lane;
      drawCar(x,rival.z,rival.color,.88);
    }
    drawCar(playerX,0,"#cc3b2e",1,true);
  }
  function resize() {
    const ratio=Math.min(window.devicePixelRatio||1,1.7);
    canvas.width=Math.floor(window.innerWidth*ratio);canvas.height=Math.floor(window.innerHeight*ratio);
    canvas.style.width=`${window.innerWidth}px`;canvas.style.height=`${window.innerHeight}px`;
    gl.viewport(0,0,canvas.width,canvas.height);
  }
  resize();window.addEventListener("resize",resize);
  const smooth=(current,target,amount)=>current+(target-current)*(1-Math.exp(-amount));
  function formatTime(seconds) {
    const whole=Math.floor(seconds);
    return `${String(Math.floor(whole/60)).padStart(2,"0")}:${String(whole%60).padStart(2,"0")}`;
  }
  function setModal(kind) {
    const pause=kind==="pause";
    document.querySelector("#modalEyebrow").textContent=pause?"Race paused":"Finish line crossed";
    document.querySelector("#modalTitle").textContent=pause?"Take a breath.":"Beautiful run.";
    document.querySelector("#modalMessage").textContent=pause
      ?"Your line is waiting. The coast isn't going anywhere."
      :`You completed 3 laps in ${formatTime(elapsed)}. Want another run?`;
    document.querySelector("#modalButtonText").textContent=pause?"Resume race":"Race again";
    document.querySelector("#modal").classList.add("open");
  }
  function beginRace() {
    mode="countdown";speed=0;playerX=0;distance=0;elapsed=0;nitro=100;
    traffic.forEach(car=>{car.z=car.startZ;car.lane=car.startLane;car.speed=0;});
    document.querySelector("#home").classList.add("hidden");
    document.querySelector("#hud").classList.add("visible");
    document.querySelector("#modal").classList.remove("open");
    const count=document.querySelector("#countdown");count.classList.add("show");
    let remaining=3;count.querySelector("strong").textContent=remaining;
    const tick=()=>{
      remaining--;
      if(remaining>0){count.querySelector("strong").textContent=remaining;setTimeout(tick,750);}
      else {
        count.querySelector("strong").textContent="GO";count.querySelector("span").textContent="OWN THE NIGHT";
        mode="race";setTimeout(()=>count.classList.remove("show"),700);
      }
    };
    setTimeout(tick,750);
  }
  document.querySelector("#playButton").addEventListener("click",beginRace);
  document.querySelector("#pauseButton").addEventListener("click",()=>{if(mode==="race"){mode="paused";setModal("pause");}});
  document.querySelector("#modalButton").addEventListener("click",()=>{
    if(mode==="paused"){mode="race";document.querySelector("#modal").classList.remove("open");}
    else if(mode==="finished")beginRace();
  });
  window.addEventListener("keydown",event=>{
    if(["ArrowUp","ArrowDown","ArrowLeft","ArrowRight"," "].includes(event.key))event.preventDefault();
    keys.add(event.key.toLowerCase());
    if(event.key==="Escape"&&mode==="race"){mode="paused";setModal("pause");}
    else if(event.key==="Escape"&&mode==="paused"){mode="race";document.querySelector("#modal").classList.remove("open");}
  });
  window.addEventListener("keyup",event=>keys.delete(event.key.toLowerCase()));
  window.addEventListener("blur",()=>keys.clear());

  let previous=performance.now();
  function frame(now) {
    const dt=Math.min((now-previous)/1000,.045);previous=now;worldTime+=dt;
    if(mode==="race") {
      const accelerate=keys.has("w")||keys.has("arrowup"),brake=keys.has("s")||keys.has("arrowdown")||keys.has(" ");
      const left=keys.has("a")||keys.has("arrowleft"),right=keys.has("d")||keys.has("arrowright");
      nitroActive=keys.has("shift")&&nitro>0&&speed>40;
      if(accelerate)speed+=(nitroActive?63:44)*dt;else speed-=25*dt;
      if(brake)speed-=85*dt;
      speed=Math.max(0,Math.min(nitroActive?245:198,speed));
      steering=smooth(steering,Number(right)-Number(left),7*dt);
      playerX=Math.max(-7,Math.min(7,playerX+steering*(2.5+speed*.026)*dt));
      nitro=Math.max(0,Math.min(100,nitro+(nitroActive?-31:7.5)*dt));
      distance+=speed*dt/3.6;elapsed+=dt;
      collisionCooldown=Math.max(0,collisionCooldown-dt);
      for(const rival of traffic) {
        rival.speed=Math.min(rival.targetSpeed,rival.speed+42*dt);
        rival.z+=(speed-rival.speed)*dt*.36;
        const rivalX=roadCurve(distance-rival.z)-roadCurve(distance)+rival.lane;
        if(rival.z>18) {
          rival.z=-220-Math.random()*100;
          rival.lane=[-4.5,-1.5,1.5,4.5][Math.floor(Math.random()*4)];
          rival.speed=0;
        }
        if(collisionCooldown===0&&Math.abs(rival.z)<3.2&&Math.abs(playerX-rivalX)<1.8) {
          speed*=.48;collisionCooldown=1.1;
          document.querySelector("#flash").animate([{opacity:.75},{opacity:0}],{duration:480,easing:"ease-out"});
        }
      }
      if(distance>=targetDistance){distance=targetDistance;mode="finished";setModal("finish");}
    } else {
      speed=smooth(speed,mode==="home"?53:0,1.7*dt);
      steering=mode==="home"?Math.sin(worldTime*.33)*.09:0;
      if(mode==="home")distance+=speed*dt*.18;
    }
    worldDelta=speed*dt*.36;
    if(mode!=="paused")drawScenery();
    const fov=(nitroActive?61:56+speed/198*2.5)*Math.PI/180;
    const matrix=multiply(projectionMatrix(fov,canvas.width/canvas.height,.1,600),
      viewMatrix([playerX*.58,5.3+Math.min(speed/245,1)*.4,10.5],[playerX*.36,1.05,-22]));
    gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
    gl.useProgram(program);gl.uniformMatrix4fv(matrixLocation,false,matrix);gl.uniform3fv(fogLocation,fogColor);
    gl.bindBuffer(gl.ARRAY_BUFFER,vertexBuffer);
    const vertexData=new Float32Array(positions.length*2);
    for(let i=0;i<positions.length/3;i++) {
      const source=i*3,target=i*6;
      vertexData[target]=positions[source];vertexData[target+1]=positions[source+1];vertexData[target+2]=positions[source+2];
      vertexData[target+3]=colors[source];vertexData[target+4]=colors[source+1];vertexData[target+5]=colors[source+2];
    }
    gl.bufferData(gl.ARRAY_BUFFER,vertexData,gl.DYNAMIC_DRAW);
    const stride=6*4;
    gl.enableVertexAttribArray(positionLocation);gl.vertexAttribPointer(positionLocation,3,gl.FLOAT,false,stride,0);
    gl.enableVertexAttribArray(colorLocation);gl.vertexAttribPointer(colorLocation,3,gl.FLOAT,false,stride,3*4);
    gl.drawArrays(gl.TRIANGLES,0,positions.length/3);
    positions.length=0;colors.length=0;
    document.querySelector("#speed").textContent=String(Math.round(speed)).padStart(3,"0");
    document.querySelector("#distance").textContent=String(Math.floor(distance)).padStart(4,"0");
    document.querySelector("#lap").textContent=String(Math.min(totalLaps,Math.floor(distance/lapLength)+1)).padStart(2,"0");
    document.querySelector("#timer").textContent=formatTime(elapsed);
    document.querySelector("#nitroFill").style.width=`${nitro}%`;
    document.querySelector("#nitroPct").textContent=`${Math.round(nitro)}%`;
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
  let progress=0;
  const loadTimer=setInterval(()=>{
    progress=Math.min(100,progress+8+Math.random()*11);
    document.querySelector("#loadBar").style.width=`${progress}%`;
    document.querySelector("#loadPercent").textContent=`${String(Math.floor(progress)).padStart(2,"0")}%`;
    document.querySelector("#loadStatus").textContent=["Preparing the grid","Tuning the powertrain","Setting the lights","Ready to drive"][Math.min(3,Math.floor(progress/27))];
    if(progress>=100) {
      clearInterval(loadTimer);
      setTimeout(()=>{
        document.querySelector("#loader").classList.add("hidden");
        document.querySelector("#home").classList.remove("hidden");
      },400);
    }
  },140);
})();
