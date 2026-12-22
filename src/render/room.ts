import * as T from 'three';

export function mountRoom(host: HTMLElement): void {
  const renderer = new T.WebGLRenderer({ antialias: false });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
  renderer.outputColorSpace = T.SRGBColorSpace;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = T.PCFShadowMap;
  renderer.domElement.setAttribute('aria-hidden', 'true');
  host.append(renderer.domElement);
  const scene = new T.Scene();
  scene.background = new T.Color(0x171719);
  scene.fog = new T.Fog(0x171719, 12, 32);
  const camera = new T.PerspectiveCamera(54, 1, 0.1, 45);
  camera.position.set(0, 1.65, 6.8);
  camera.lookAt(0, 1.55, -5);
  const loader = new T.TextureLoader();
  const draw = () => renderer.render(scene, camera);
  function surface(file: string, x: number, y: number, tint = 0xffffff) {
    const map = loader.load(import.meta.env.BASE_URL + 'assets/freedoom/' + file, draw);
    map.colorSpace = T.SRGBColorSpace;
    map.magFilter = T.NearestFilter;
    map.minFilter = T.NearestMipmapNearestFilter;
    map.wrapS = map.wrapT = T.RepeatWrapping;
    map.repeat.set(x,y);
    return new T.MeshStandardMaterial({map, color:tint, roughness:0.92});
  }
  const wall = surface('patches/aqconc01.png', 2, 1);
  const floor = surface('flats/floor4_8.png', 5, 8, 0xb9b9b9);
  const ceiling = surface('flats/ceil3_5.png', 5, 8, 0x999999);
  const tech = surface('patches/aqcomp01.png', 1, 1);
  const metal = surface('patches/doortrak.png', 1, 2);
  const dark = new T.MeshStandardMaterial({color:0x15191b});
  const amber = new T.MeshBasicMaterial({color:0xffb85c});
  function box(w:number,h:number,d:number,x:number,y:number,z:number,material:T.Material) {
    const mesh = new T.Mesh(new T.BoxGeometry(w,h,d),material);
    mesh.position.set(x,y,z); mesh.castShadow=true; mesh.receiveShadow=true; scene.add(mesh); return mesh;
  }
  box(10,.2,18,0,-.1,0,floor);
  box(10,.2,18,0,3.8,0,ceiling);
  for (const side of [-1,1]) {
    for (let z=-7;z<=7;z+=4) {
      box(.3,3.7,4,side*5,1.85,z,z === -3 || z === 5 ? tech : wall);
      box(.65,3.7,.45,side*4.75,1.85,z-1.8,metal);
      box(.08,.18,1.25,side*4.65,2.9,z,amber);
    }
    box(3.5,3.7,.35,side*3.25,1.85,-8.8,wall);
    box(.5,3.2,.65,side*1.65,1.6,-8.4,metal);
    box(.35,.35,18,side*4.7,.2,0,metal);
  }
  box(3.3,.7,.65,0,3.35,-8.4,metal);
  box(2.8,2.9,.2,0,1.45,-8.85,surface('patches/aqdoor01.png',1,1));
  box(.12,2.8,.25,0,1.4,-8.68,dark);
  box(1.1,.16,.2,0,3.15,-8.04,amber);
  box(10,3.7,.3,0,1.85,8.9,wall);
  for (const [x,z] of [[-3,-2],[-3.7,-3.3],[3.5,-5]]) {
    box(1.25,1.25,1.25,x,.625,z,surface('patches/gcratem1.png',1,1));
    for(const dx of [-.55,.55]) box(.12,1.3,1.3,x+dx,.65,z,metal);
    box(1.3,.12,1.3,x,1.25,z,metal);
  }
  box(3.8,.22,4,-2.9,.11,-5,floor);
  box(3.8,.22,.7,-2.9,.11,-2.65,metal);
  box(3.8,.22,4,-2.9,3.0,-5,ceiling);
  box(.4,2.8,2.2,3.8,1.4,-1,tech);
  function sprite(file:string,x:number,z:number,height:number,width:number) {
    const map=loader.load(import.meta.env.BASE_URL+'assets/freedoom/sprites/'+file,draw);
    map.colorSpace=T.SRGBColorSpace; map.magFilter=T.NearestFilter; map.minFilter=T.NearestFilter;
    const object=new T.Sprite(new T.SpriteMaterial({map,alphaTest:.5,color:0xdedede}));
    object.scale.set(width,height,1);object.position.set(x,height/2,z);scene.add(object);
  }
  sprite('possa1.png',.65,-3.4,1.8,1.15);
  sprite('bar1a0.png',-2.1,1,1.05,.75);
  sprite('media0.png',1.9,2,.35,.55);
  sprite('clipa0.png',-.9,2.5,.22,.22);
  scene.add(new T.HemisphereLight(0xc5d9df,0x483b32,1.55));
  for(const z of [-6,0,6]) {
    box(2,.12,.35,0,3.58,z,amber);
    const light=new T.PointLight(0xffc68a,25,12,2);
    light.position.set(0,3.25,z); scene.add(light);
  }
  const key=new T.SpotLight(0xc3d9ff,85,22,.8,.6,2);
  key.position.set(0,3.4,5); key.target.position.set(0,0,-5);
  key.castShadow=true; key.shadow.mapSize.set(512,512);
  scene.add(key,key.target);
  const resize=()=>{const w=Math.max(1,host.clientWidth),h=Math.max(1,host.clientHeight);renderer.setSize(w,h,false);camera.aspect=w/h;camera.updateProjectionMatrix();draw();};
  new ResizeObserver(resize).observe(host);
  resize();
}
