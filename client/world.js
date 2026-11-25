import * as THREE from "three";
import { OBSTACLES, WORLD_HALF } from "../shared/world.js";
import { groundTexture, seeded } from "./field-surface.js";
import { urbanMaterials, citySky } from "./city-materials.js";
import { ruin, streetscape, storeSigns } from "./ruins.js";

// Batch recurring shapes across the entire scene, including trim and window details.
function builder(group, materials = {}) {
	const shapes = {
		box: new THREE.BoxGeometry(1,1,1),
		post: new THREE.CylinderGeometry(.5,.5,1,8),
		stone: new THREE.IcosahedronGeometry(.65,0),
		crown: new THREE.IcosahedronGeometry(.57,1),
		hood: new THREE.CylinderGeometry(.32,.5,1,4),
	};
	for (const kind of Object.keys(materials)) shapes[kind] = new THREE.BoxGeometry(1,1,1);
	const entries = new Map();
	const pose = new THREE.Object3D();
	const mat = new THREE.MeshStandardMaterial({ roughness:.89, flatShading:true });
	function add(kind,x,y,z,w,h,d,color,rx=0,ry=0,rz=0) {
		pose.position.set(x,y,z); pose.rotation.set(rx,ry,rz); pose.scale.set(w,h,d); pose.updateMatrix();
		if(!entries.has(kind)) entries.set(kind,[]);
		entries.get(kind).push([pose.matrix.clone(),color]);
	}
	function beam(a,b,width,color) {
		const start=new THREE.Vector3(...a), end=new THREE.Vector3(...b);
		const axis=end.clone().sub(start);
		pose.position.copy(start).lerp(end,.5);
		pose.scale.set(width,axis.length(),width);
		pose.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),axis.normalize());
		pose.updateMatrix();
		if(!entries.has("box")) entries.set("box",[]);
		entries.get("box").push([pose.matrix.clone(),color]);
	}
	function finish() {
		const tint = new THREE.Color();
		for(const [kind,items] of entries) {
			const mesh=new THREE.InstancedMesh(shapes[kind],materials[kind] ?? mat,items.length);
			items.forEach(([matrix,color],i)=>{mesh.setMatrixAt(i,matrix);mesh.setColorAt(i,tint.set(color));});
			mesh.computeBoundingSphere(); group.add(mesh);
		}
		for (const [kind, shape] of Object.entries(shapes)) if (!entries.has(kind)) shape.dispose();
	}
	return { add, beam, finish, box:(...a)=>add("box",...a), post:(...a)=>add("post",...a) };
}

function populate(g,signboards) {
	const {add,box,post,beam} = g;
	const rand=seeded(904);
	const pick=values=>values[Math.floor(rand()*values.length)];
	const concrete=["#aaa99a","#a4aaa0","#b5b2a1","#a4a69b"];
	const steel="#5f6562", shadow="#424d4d";
	const leg=(x,z,y,h,width,c)=>box(x,y+h/2,z,width,h,width,c);
	for (const [i,o] of OBSTACLES.entries()) {
		const {x,z,w,d,h}=o;
		switch (o.kind) {
			case "block":
			case "ruin":
				ruin(g,o,i,rand,signboards);
				break;
			case "tree": {
				const bark="#6c6c58";
				beam([x,0,z],[x+.25,h*.65,z+.16],.45,bark);
				for(let j=0;j<6;j++){
					const angle=j*2.4,reach=1+rand();
					const tx=x+Math.cos(angle)*reach,tz=z+Math.sin(angle)*reach,ty=h*(.67+rand()*.32);
					beam([x+.16,h*(.36+rand()*.16),z],[tx,ty,tz],.17,bark);
					add("crown",tx,ty,tz,2+rand(),1.5+rand(),2+rand(),pick(["#596e50","#738362","#687f58"]),0,rand()*3);
				}
				break;
			}
			case "rubble": {
				for(let j=0;j<20;j++){
					const dx=(rand()-.5)*w*.78,dz=(rand()-.5)*d*.72;
					const scale=1-(Math.abs(dx)/w+Math.abs(dz)/d);
					const sy=rand()*h*scale;
					const size=.38+rand()*1.26;
					add(j%3?"concrete":"stone",x+dx,sy*.60,z+dz,size,.35+rand()*.48,size*.78,pick(concrete),rand()*.6,rand()*4,rand()*.36);
				}
				add("concrete",x,.6,z,w*.64,.34,d*.55,pick(concrete),.45,-.25,.15);
				beam([x-.66,1,z],[x+.73,h,z+.55],.08,"#746554");
				break;
			}
			case "coach": {
				const paint=pick(["#908c65","#85918a","#92937e"]);
				add("metal",x,1.06,z,w,1.16,d,paint);
				add("metal",x,h-.17,z,w+.08,.34,d+.08,"#9b9e90");
				for(const side of [-1,1]) {
					box(x+side*w*.5,1.17,z,.07,.27,d,"#a78862");
					for(let j=0;j<8;j++){
						const wz=z-d/2+(j+.5)*d/8;
						add("metal",x+side*(w*.5-.04),h*.67,wz-d/16,.11,h*.46,.12,"#7a7f73");
						if((j+i)%3!==0) add("metal",x+side*(w*.5-.06),h*.70,wz,.12,1.02,d/8-.10,"#526760");
						else box(x,h*.48,wz,w*.62,.42,.4,"#706f59");
					}
					for(const axle of [-1,1]){
						add("post",x+side*w*.46,.52,z+axle*d*.33,1.13,.29,1.13,"#454842",0,0,Math.PI/2);
						add("post",x+side*w*.515,.52,z+axle*d*.33,.56,.13,.56,"#858579",0,0,Math.PI/2);
					}
				}
				for(const end of [-1,1]){
					add("metal",x,2.04,z+end*d*.49,w-.2,.95,.14,"#58665d");
					for(let j=-1;j<=1;j++) box(x+j*w*.3,2.05,z+end*d*.505,.09,.97,.1,"#8b907f");
					box(x,.68,z+end*d*.5,w*.92,.22,.16,"#70756b");
				}
				break;
			}
			case "bunker":
			case "relay": {
				const color=pick(concrete);
				box(x,.27,z,w+.12,.54,d+.12,shadow);
				add("concrete",x,h*.5,z,w-.18,h,d-.18,color);
				box(x,h-.13,z,w+.1,.38,d+.1,"#c1c2b1");
				box(x,h+.05,z,w-.65,.13,d-.65,"#767e78");
				for(const dx of [-1,1]) box(x+dx*(w/2-.10),h+.28,z,.2,.52,d,"#a7aa9e");
				for(const dz of [-1,1]) box(x,h+.28,z+dz*(d/2-.10),w,.52,.2,"#bbbdad");
				const floors=1;
				for(let f=0;f<floors;f++) {
					const y=1.5+(h-1.8)*f/floors;
					for(let k=1;k<Math.floor(w/1.9);k++) {
						const wx=x-w/2+k*1.9;
						box(wx,y,z+d/2-.04,1.12,.73,.12,"#465352");
						box(wx-.11,y+.21,z+d/2+.03,.76,.18,.05,"#819590");
						box(wx,y,z-d/2+.04,1.1,.73,.12,shadow);
					}
					for(let k=1;k<Math.floor(d/1.9);k++) {
						const wz=z-d/2+k*1.9;
						for(const side of [-1,1]) box(x+side*(w/2-.04),y,wz,.12,.85,1.05,shadow);
					}
				}
				box(x+w*.25,1.05,z+d*.5,.95,2.1,.16,"#686958");
				// Rooftop air handlers and exhaust stacks.
				box(x-w*.2,h+.53,z-d*.19,w*.34,.9,d*.29,"#b9bcad");
				for(let k=-1;k<=1;k++) box(x-w*.2+k*.47,h+1,z-d*.19,.14,.05,d*.22,steel);
				post(x+w*.22,h+.58,z-d*.2,1,1.12,1,"#847e71");
				post(x+w*.22,h+1.17,z-d*.2,1.18,.12,1.18,shadow);
				if(o.kind==="relay"){
					leg(x,z,h,3,.22,steel); beam([x-1,h,z],[x,h+2.4,z],.11,steel);
					add("post",x,h+3,z,2.4,.38,2.4,"#d2d2c4",.9,0,.6);
				}
				break;
			}
			case "wreck": {
				const faded=pick(["#807760","#777e61","#896f60"]);
				for(const side of [-1,1]) for(const axle of [-1,1]) {
					add("post",x+side*w*.43,.55,z+axle*d*.31,1.14,.38,1.14,"#3d4340",0,0,Math.PI/2);
				}
				add("metal",x,1.03,z,w,.68,d,faded);
				box(x,1.86,z+d*.28,w*.96,1.16,d*.33,faded);
				box(x,2.05,z+d*.45,w*.82,.62,.08,"#657a7a");
				for(const side of [-1,1]) {
					box(x+side*w*.49,2.05,z+d*.28,.08,.56,d*.23,"#5c7271");
					box(x+side*w*.32,1.07,z+d*.505,.36,.22,.1,"#d7bc80");
					box(x+side*w*.47,1.63,z-d*.15,.17,.58,d*.55,faded);
				}
				box(x,1.41,z-d*.15,w*.84,.12,d*.55,"#6c6053");
				box(x-.32,1.76,z-d*.22,w*.46,.64,d*.27,"#8b795f");
				box(x+.32,1.63,z-d*.06,w*.42,.42,d*.19,"#908b6f");
				break;
			}
			case "supply": {
				box(x,.13,z,w,.26,d,"#77654f");
				const n=3;
				for(let j=0;j<n;j++) {
					const cx=x-w*.5+w*(j+.5)/n, ch=h*(j===1?.88:.58);
					box(cx,.23+ch/2,z,w/n-.08,ch,d-.18,"#a08e6b");
					for(const side of [-1,1]) {
						box(cx+side*w/n*.26,.23+ch/2,z,.11,ch+.04,d-.12,"#5d6355");
					}
				}
				break;
			}
			case "container": {
				const c=pick(["#73899c","#967667","#7a8b78","#a4a295","#78879a"]);
				const along=w>d;
				add("metal",x,h/2,z,w-.14,h-.1,d-.14,c);
				const count=Math.floor(Math.max(w,d)/.68);
				for(let j=1;j<count;j++){
					const t=(j/count-.5)*Math.max(w,d);
					for(const side of [-1,1]) {
						if(along) box(x+t,h/2,z+side*(d/2-.06),.11,h-.3,.15,c);
						else box(x+side*(w/2-.06),h/2,z+t,.15,h-.3,.11,c);
					}
					if (j%2===0) box(x+(along?t:0),h-.02,z+(along?0:t),along?.09:w-.4,.10,along?d-.4:.09,c);
				}
				for(const dx of [-1,1]) for(const dz of [-1,1]) {
					box(x+dx*(w/2-.1),h/2,z+dz*(d/2-.1),.2,h,.2,"#5f6b68");
				}
				for(const dx of [-.2,.2]) {
					if(along) box(x+w/2,h/2,z+dx*d,.12,h-.45,.11,"#b3b6a6");
					else box(x+dx*w,h/2,z+d/2,.11,h-.45,.12,"#b3b6a6");
				}
				break;
			}
			case "sandbag": {
				const along=w>d, length=Math.max(w,d), count=Math.ceil(length/1.45);
				for(let layer=0;layer<3;layer++) for(let j=0;j<count;j++){
					const t=((j+.5)/count-.5)*length+(layer===1?.24:0);
					add("stone",x+(along?t:0),.22+layer*.33,z+(along?0:t),along?1.65:1.04,.58,along?1.04:1.65,pick(["#958969","#a29573","#8c8266"]),0,rand()*.16);
				}
				break;
			}
			case "barrier": {
				add("concrete",x,h*.5,z,w,h,d,"#b7b4a4");
				const along=w>d;
				for(let j=-2;j<=2;j++) box(x+(along?j*.91:0),h*.66,z+(along?0:j*.91),along?.54:w+.02,.33,along?d+.02:.54,j%2?"#e5b357":"#565a51");
				break;
			}
			case "crane": {
				const ochre="#ac884c", light="#d5b576";
				box(x,.32,z,w,.64,d,"#8b8b7b");
				for(const dx of [-1,1]) for(const dz of [-1,1]) leg(x+dx*1.05,z+dz*1.05,.6,h-.6,.24,ochre);
				for(let k=1;k<h-2;k+=2.1) for (const side of [-1,1]) {
					beam([x-1.05,k,z+side*1.05],[x+1.05,k+2.1,z+side*1.05],.15,light);
					beam([x+side*1.05,k,z-1.05],[x+side*1.05,k+2.1,z+1.05],.15,light);
				}
				const sign=i%2?1:-1;
				box(x,h,z,3.2,1.5,2.8,ochre);
				box(x,h+.13,z+1.42,2.8,.76,.12,"#536367");
				beam([x,h+.3,z],[x+sign*6.5,h+3,z],.46,ochre);
				beam([x-sign*2.7,h+1.1,z],[x+sign*.1,h+3.3,z],.16,shadow);
				beam([x+sign*.1,h+3.3,z],[x+sign*6.5,h+3,z],.14,shadow);
				beam([x+sign*5.8,h+2.8,z],[x+sign*5.8,h-1.1,z],.065,shadow);
				break;
			}
		}
	}
	// Walkable verge details are deliberately low, with trees beyond the patrol boundary.
	const rocks=["#aba993","#8b9483","#788573"];
	for(let i=0;i<280;i++){
		const x=rand()*178-89,z=rand()*178-89;
		if ([-53,0,54].some(p=>Math.abs(x-p)<6) || [-51,1,53].some(p=>Math.abs(z-p)<6) || (x>5&&z<-5)) continue;
		const size=.16+rand()*.55;
		add("stone",x,.07,z,size,.25+size*.2,size*.82,pick(rocks),0,rand()*3);
	}
	// Patchy scrub along verges leaves the road intersections visible from above.
	for(let i=0;i<180;i++){
		const x=rand()*176-88,z=rand()*176-88;
		if ((x>5&&z<-5) || [-53,0,54].some(p=>Math.abs(x-p)<7) ||
			[-51,1,53].some(p=>Math.abs(z-p)<7)) continue;
		for(let j=0;j<4;j++) {
			const size=.38+rand()*.86;
			add("crown",x+(rand()-.5)*1.9,.12,z+(rand()-.5)*1.9,size,.32,size,
				pick(["#788456","#6b8054","#8c945d"]),0,rand()*3);
		}
	}
	for(let i=0;i<95;i++){
		const side=i%4,t=rand()*199-99,s=91+rand()*8;
		const x=side===0?s:side===2?-s:t, z=side===1?s:side===3?-s:t;
		const h=1.8+rand()*2.8;
		post(x,h*.5,z,.35,h,.35,"#6f6a54");
		for(let j=0;j<3;j++) add("crown",x+(rand()-.5)*1.7,h+j*.3,z+(rand()-.5)*1.7,2.8,h*.74,2.8,pick(["#536e53","#657c58","#788c62"]),0,rand()*3);
	}
	for(const x of [-52,0,54]) for(const z of [-86,86]){
		box(x,.015,z,7.8,.026,.38,"#d3b572");
	}
}

function addHarbor(field, g, rand) {
	const waterMap = document.createElement("canvas");
	waterMap.width = waterMap.height = 256;
	const ctx = waterMap.getContext("2d");
	ctx.fillStyle = "#365964";
	ctx.fillRect(0, 0, 256, 256);
	for (let i = 0; i < 1000; i++) {
		ctx.fillStyle = i % 3 ? "#a1c3c116" : "#152e4638";
		ctx.fillRect(rand()*256, rand()*256, 2+rand()*32, .5+rand());
	}
	const map = new THREE.CanvasTexture(waterMap);
	map.colorSpace = THREE.SRGBColorSpace;
	map.wrapS = map.wrapT = THREE.RepeatWrapping;
	map.repeat.set(9,9);
	const sea = new THREE.Mesh(new THREE.PlaneGeometry(560,560),
		new THREE.MeshStandardMaterial({ map, roughness:.48 }));
	sea.name = "Harbor water";
	sea.rotation.x = -Math.PI/2;
	sea.position.y = -1.8;
	field.add(sea);
	for (const x of [54, 79]) {
		g.add("concrete", x,-.55,104,10,1.1,29,"#929387");
		for (const side of [-1,1]) {
			for (let z=93;z<118;z+=5) g.post(x+side*4.6,.25,z,.52,.6,.52,"#595b53");
		}
		for(const side of [-1,1]) {
			g.beam([x+side*2.5,0,101],[x+side*2.5,13,101],.55,"#a77d47");
			g.beam([x+side*2.5,13,94],[x+side*2.5,13,118],.55,"#ab864e");
		}
		g.beam([x-2.5,13,112],[x+2.5,13,112],.55,"#9d7745");
		g.beam([x,13,112],[x,6,112],.09,"#3a4140");
	}
	g.add("metal", 67,-.75,120,9,2,28,"#566267");
	g.add("metal", 67,1.25,130,7,2.4,5,"#a8aaa0");
	for(const x of [63,67,71]) g.add("metal",x,.9,117,3.4,1.4,9,"#835f51");
}

export function createWorld(scene) {
	scene.background=new THREE.Color(0xb9c7c4);
	scene.fog=new THREE.FogExp2(0xb5bfba,.007);
	const sky=citySky();
	sky.renderOrder=-10;
	scene.add(sky);
	scene.add(new THREE.HemisphereLight(0xe2f3ff,0xbbad8c,1.38));
	const sun=new THREE.DirectionalLight(0xffe8c6,2.25);
	sun.position.set(-70,115,-48);scene.add(sun);
	sun.castShadow=true;
	Object.assign(sun.shadow.camera,{left:-134,right:134,top:134,bottom:-134,near:1,far:270});
	sun.shadow.camera.updateProjectionMatrix();
	sun.shadow.mapSize.set(2048,2048);
	sun.shadow.normalBias=.08;
	sun.shadow.bias=-.00018;
	const field=new THREE.Group();field.name="Surface";
	const materials=urbanMaterials();
	const groundMaterial=new THREE.MeshStandardMaterial({map:groundTexture(),roughness:1});
	groundMaterial.onBeforeCompile=shader=>{
		shader.uniforms.aggregate={value:materials.asphalt.map};
		shader.fragmentShader="uniform sampler2D aggregate;\n"+shader.fragmentShader;
		shader.fragmentShader=shader.fragmentShader.replace("#include <map_fragment>",`
			#include <map_fragment>
			diffuseColor.rgb *= 0.73 + texture2D(aggregate, vMapUv * 64.0).rgb * 0.55;
		`);
	};
	const ground=new THREE.Mesh(new THREE.PlaneGeometry(WORLD_HALF*2,WORLD_HALF*2),groundMaterial);
	ground.rotation.x=-Math.PI/2;
	field.add(ground);
	const g=builder(field,materials);
	const signboards=storeSigns();
	const rand=seeded(410);
	// Extend the urban grade beyond the match boundary. The southeast quay meets the sea.
	g.add("concrete", -69, -.67, 0, 232, 1.28, 370, "#888b81");
	g.add("concrete", 116, -.67, -69, 138, 1.28, 232, "#888b81");
	g.add("concrete", 70, -.67, 70, 46, 1.28, 46, "#858680");
	for (const side of [-1, 1]) {
		for (let along = -92; along <= 92; along += 15) {
			for (const axis of [0, 1]) {
				const edge = side * (101 + rand() * 12);
				const x = axis ? along : edge;
				const z = axis ? edge : along;
				if (x > 45 && z > 47) continue;
				ruin(g, { x, z, w: 10 + rand() * 7, d: 10 + rand() * 7, h: 9 + rand() * 14 },
					Math.floor(rand() * 24), rand, signboards);
			}
		}
	}
	addHarbor(field, g, rand);
	populate(g,signboards);
	streetscape(g,rand,signboards);
	g.finish();
	field.add(signboards.mesh());
	field.traverse(node=>{
		if (node.isMesh) { node.receiveShadow=true; node.castShadow=node!==ground && node.name!=="Harbor water"; }
	});
	scene.add(field);
	return field;
}

// A tapered armored hull with a flat flight deck, a starboard island and twin lift nacelles.
function hull(group,outline,yTop,yBottom,taper,deckColor,armorColor) {
	const top=outline.map(([x,z])=>[x,yTop,z]);
	const bottom=outline.map(([x,z])=>[x*taper,yBottom,z*taper]);
	const triangles=[], colors=[];
	function face(a,b,c,color){
		const tint=new THREE.Color(color);
		triangles.push(...a,...b,...c);
		for(let i=0;i<3;i++) colors.push(tint.r,tint.g,tint.b);
	}
	for(let i=0;i<outline.length;i++){
		const j=(i+1)%outline.length;
		face([0,yTop,0],top[i],top[j],deckColor);
		face([0,yBottom,0],bottom[j],bottom[i],armorColor);
		face(top[i],bottom[i],bottom[j],armorColor);face(top[i],bottom[j],top[j],armorColor);
	}
	const geometry=new THREE.BufferGeometry();
	geometry.setAttribute("position",new THREE.Float32BufferAttribute(triangles,3));
	geometry.setAttribute("color",new THREE.Float32BufferAttribute(colors,3));
	geometry.computeVertexNormals();
	const mesh=new THREE.Mesh(geometry,new THREE.MeshStandardMaterial({vertexColors:true,roughness:.68,metalness:.25,side:THREE.DoubleSide}));
	group.add(mesh);
}

export function createCarrier() {
	const carrier=new THREE.Group();carrier.name="Wings of Victory";
	const outline=[[9,0],[7.6,-1.65],[3,-2.35],[.8,-3.15],[-5.8,-3.15],[-7.8,-2],[-7.8,1.9],[-6.1,2.95],[3.5,2.55],[7.6,1.4]];
	hull(carrier,outline,.36,-1.04,.86,"#454d55","#68747a");
	const g=builder(carrier);
	const {box,post,beam,add}=g;
	const trim="#d0d5d2", dark="#36424c", steel="#6e7a80", amber="#dba754", blue="#81d6ed";
	// Broad silver-edged pontoons surround the darker central flight deck.
	for(const side of [-1,1]) {
		const pod=new THREE.Group();
		hull(pod,[[6.2,0],[4,-.72],[-3.05,-.84],[-4.55,-.5],[-4.55,.58],[-3.05,.84],[3.9,.72]],.19,-.69,.88,"#a0acb1","#626e79");
		pod.position.set(-1,-.9,side*4.05);carrier.add(pod);
		for(const x of [-4.7,.9]) {
			beam([x,-.58,side*1.5],[x-1.5,-1.03,side*3.9],.61,dark);
			post(x-0.8,-1.57,side*4.03,1.14,.48,1.14,dark);
			post(x-0.8,-1.85,side*4.03,.86,.11,.86,blue);
		}
		for(let i=0;i<4;i++) box(-4.6+i*1.3,-.68,side*4.05,.77,.07,.58,"#58646b");
		beam([-6.8,.41,side*2.58],[-.2,.41,side*2.58],.13,trim);
		beam([.1,.41,side*2.45],[6.7,.41,side*1.4],.115,trim);
		for(let i=0;i<7;i++) box(-5.85+i*.38,.435,side*2.45,.14,.05,.30,amber,0,.48);
		for(let i=0;i<4;i++) box(2.4+i*.56,-.15,side*(2.47-i*.14),.33,.14,.15,blue,0,side*.2);
	}
	// Landing stripe, threshold bars and armored elevator.
	box(-1.3,.38,.36,9.5,.045,1.72,"#555f66");
	for(const z of [-.54,1.26]) box(-1.36,.425,z,9.85,.038,.09,trim);
	for(let i=0;i<7;i++) box(-5.3+i*1.31,.434,.36,.65,.045,.09,trim);
	for (let i=0;i<5;i++) box(-6.57,.42,-.15+i*.27,.57,.038,.12,trim);
	box(-4.6,.4,-1.66,1.96,.06,1.16,"#889298");
	box(-4.6,.45,-1.66,1.55,.04,.85,"#505a63");
	// Layered island, tinted bridge windows, panels and radar mast.
	box(-.7,.79,-1.57,3.55,.86,1.28,"#69737c");
	box(-1.05,1.41,-1.58,2.25,.65,.98,"#879198");
	box(-.72,1.83,-1.58,1.73,.34,1.15,"#566974");
	for(let i=0;i<5;i++) box(-1.38+i*.28,1.87,-.99,.20,.15,.05,"#94b7c1");
	box(-.72,2.05,-1.58,2,.13,1.30,"#b2bac0");
	post(-1.47,2.54,-1.59,.1,1.6,.1,steel);
	box(-1.47,3.19,-1.59,1.38,.13,.18,trim);
	box(-1.47,2.86,-1.59,.92,.08,.14,steel);
	for(const x of [3.52,-5.60]){
		add("hood",x,.64,-1.45,1.2,.51,.9,steel,0,Math.PI/4);
		beam([x+.2,.82,-1.45],[x+1,.91,-1.45],.11,steel);
	}
	g.finish();
	return carrier;
}
