import * as THREE from "three";
import { ROAD_X, ROAD_Z } from "../shared/world.js";

const signs = [
	["ARK TRANSIT","SURFACE LINE  /  01","#4e7774"],["EDEN PHARMACY","MEDICAL SUPPLIES","#5d786a"],
	["ELYSION","PUBLIC SAFETY DIVISION","#375660"],["CENTRAL HOTEL","VACANCIES","#966e52"],
	["MINT   MARKET","COLD STORAGE","#506e5d"],["EVACUATION","ARK ACCESS   >","#9a663c"],
	["MISSILIS INDUSTRY","SERVICE ENTRANCE","#68565e"],["TETRA LINE","TELECOMMUNICATIONS","#805b6b"],
];

// All signboards share one weathered storefront atlas and one draw call.
export function storeSigns() {
	const canvas=document.createElement("canvas");canvas.width=1024;canvas.height=512;
	const ctx=canvas.getContext("2d");
	signs.forEach(([title,small,color],i)=>{
		const x=i%2*512,y=Math.floor(i/2)*128;
		ctx.fillStyle=color;ctx.fillRect(x,y,512,128);
		ctx.fillStyle="#d5caaa";ctx.fillRect(x+11,y+9,490,2);ctx.fillRect(x+11,y+116,490,2);
		ctx.fillStyle="#e4dcc8";ctx.font="bold 42px sans-serif";ctx.fillText(title,x+19,y+67,475);
		ctx.font="bold 16px monospace";ctx.fillText(small,x+22,y+96);
		for(let j=0;j<225;j++){
			const dx=((j*823+71*i)%509),dy=((j*479+31*i)%128);
			ctx.fillStyle=j%2?"#d2d0b34a":"#302f294a";
			ctx.fillRect(x+dx,y+dy,1+j%8,1+j%3);
		}
	});
	const map=new THREE.CanvasTexture(canvas);map.colorSpace=THREE.SRGBColorSpace;map.anisotropy=4;
	const positions=[],uvs=[];
	function place(x,y,z,w,h,angle,index) {
		const col=index%2,row=Math.floor((index%8)/2),l=(col*512+2)/1024,r=(col*512+510)/1024;
		const b=1-(row*128+126)/512,t=1-(row*128+2)/512;
		for(const [u,v] of [[0,0],[1,0],[1,1],[0,0],[1,1],[0,1]]) {
			const dx=(u-.5)*w;
			positions.push(x+dx*Math.cos(angle),y+(v-.5)*h,z-dx*Math.sin(angle));
			uvs.push(u?r:l,v?t:b);
		}
	}
	function mesh() {
		const geo=new THREE.BufferGeometry();
		geo.setAttribute("position",new THREE.Float32BufferAttribute(positions,3));
		geo.setAttribute("uv",new THREE.Float32BufferAttribute(uvs,2));geo.computeVertexNormals();
		return new THREE.Mesh(geo,new THREE.MeshStandardMaterial({map,side:THREE.DoubleSide,roughness:.94}));
	}
	return {place,mesh};
}

export function ruin(g, o, i, rand, signboards) {
	const {x,z,w,d,h}=o;
	const {box,add,beam}=g;
	const floors=Math.max(2,Math.round(h/2.9)), story=h/floors;
	const shell=["#b4b2a3","#af9b8d","#a6a999","#a8aca6","#acaa9a"][i%5];
	const masonry=["#9a7b68","#978475","#9a8b7e"][i%3];
	const iron="#76685b", soffit="#817e70", soot="#565b54";
	// The ground level is boarded shut. Upper levels have genuinely open bays into a damaged shell.
	add("concrete",x,.13,z,w,.26,d,"#8e8b7f");
	add("brick",x,story*.48,z,w-.18,story*.95,d-.18,masonry);
	for(const side of [-1,1]){
		for(let k=0;k<2;k++){
			const wx=x+(k-.5)*w*.43;
			add("metal",wx,story*.40,z+side*(d*.5-.07),w*.32,story*.77,.14,k%2?"#62675e":"#72776e");
			for(let j=1;j<=5;j++) box(wx,.24+j*story*.11,z+side*(d*.5+.015),w*.3,.05,.04,"#545d59");
		}
	}
	for(let f=1;f<=floors;f++){
		const y=f*story,damage=Math.max(0,f/floors-.42);
		const cutW=w*(.19+.61*damage), cutD=d*(.16+.9*damage);
		const detached=f===floors || (f>1 && (f+i)%3===0);
		// L-shaped broken floor plates reveal steel reinforcement and rooms behind the front corner.
		const length=detached?w-cutW:w;
		add("concrete",x-(w-length)/2,y,z,w===length?w:length,.28,d,shell);
		if(detached){
			add("concrete",x+w/2-cutW/2,y,z-cutD/2,cutW,.26,d-cutD,soffit);
			for(let j=0;j<3;j++) {
				const rx=x+w/2-cutW*(j+.4)/3;
				beam([rx,y,z+d/2-cutD],[rx+.06,y-.22,z+d/2-cutD+.68],.045,iron);
			}
		}
		if(f===floors) break;
		add("brick",x-w*.18,y+story*.52,z-d*.18,w*.55,story,d*.48,soot);
		for (const side of [-1, 1]) {
			for (const endWall of [false, true]) {
				const span = endWall ? d : w;
				const depth = endWall ? w : d;
				const bays = Math.max(3, Math.round(span / 2.7));
				const bay = span / bays;
				const facade = side * (depth / 2 - .18);
				const sill = .92;
				const lintel = story - .42;
				const glassHeight = lintel - sill;
				function panel(u, height, thicknessOffset, width, heightSize, thickness, material, color) {
					const at = facade + side * thicknessOffset;
					add(material, x + (endWall ? at : u), y + height, z + (endWall ? u : at),
						endWall ? thickness : width, heightSize, endWall ? width : thickness, color);
				}
				for (let k = 0; k < bays; k++) {
					const u = -span / 2 + (k + .5) * bay;
					const broken = detached && side === 1 && k >= bays - (f >= floors - 2 ? 2 : 1);
					if (broken) continue;
					panel(u, sill / 2, 0, bay, sill, .32, "concrete", shell);
					panel(u, (lintel + story) / 2, 0, bay, story - lintel, .32, "concrete", shell);
					for (const edge of [-1, 1])
						panel(u + edge * (bay / 2 - .085), (sill + lintel) / 2, 0, .17, glassHeight, .32, "concrete", shell);
					if ((f + k + i) % 5 !== 0) {
						panel(u, (sill + lintel) / 2, -.105, bay - .34, glassHeight, .04, "metal", "#526867");
						panel(u, (sill + lintel) / 2, -.075, .065, glassHeight, .07, "metal", "#86938a");
					}
				}
			}
		}
	}
	// The broken parapet and bent columns interrupt the silhouette against the sky.
	for(let j=0;j<3;j++){
		const px=x-w*.39+j*w*.27, pz=z-d*.41;
		add("concrete",px,h+.46,pz,.42,.92,.42,shell);
		beam([px,h+.8,pz],[px+(rand()-.5)*.5,h+1.3+rand(),pz+.16],.07,iron);
	}
	add("concrete",x-w*.20,h+.39,z-d*.42,w*.55,.76,.29,shell);
	for(let j=0;j<5;j++){
		const sx=x+w*.34+(rand()-.5)*w*.22,sz=z+d*.32+(rand()-.5)*d*.2;
		add("concrete",sx,h-.4-j*.2,sz,.54+rand(),.22,.7+rand(),shell,rand()*.66,rand(),rand()*.35);
	}
	for(const side of [-1,1]) {
		const wz=z+side*(d*.5+.13);
		const signW=Math.min(w-.8,7.2);
		add("metal",x,story-.31,wz,signW,1.02,.18,"#46514d");
		signboards.place(x,story-.31,wz+side*.1,signW-.08,.93,side===1?0:Math.PI,i);
	}
	// Ivy hangs from upper window openings in drifts with tendrils at uneven lengths.
	const moss=["#52674b","#66744f","#6b794e","#76805a"];
	const ivyX=x-w*.21,ivyZ=z+d/2+.03,yTop=h*(.68+rand()*.22);
	for(let j=0;j<7;j++){
		const cx=ivyX+(rand()-.5)*w*.43,len=1+rand()*yTop*.7;
		for(let t=0;t<len;t+=.63)
			add("stone",cx+Math.sin(t*1.4+j)*.13,yTop-t,ivyZ+.04,Math.max(.2,1.05*(1-t/(len+.2))),.92,.21,moss[j%4],0,0,(rand()-.5)*.4);
	}
}

export function streetscape(g,rand,signboards) {
	const {add,box,beam,post}=g;
	// The bridge has fallen between two piers. The suspended road ends in exposed steel tendons.
	for(const side of [-1,1]) {
		for(let i=0;i<4;i++){
			const x=side*(18+i*24),z=-99;
			add("concrete",x,4.3,z,2.2,8.6,4.8,"#93958b");
			add("concrete",x,8.6,z,side===1&&i===0?15:24,.9,7,"#a0a194",0,0,i===0?side*.065:0);
			add("concrete",x,9.23,z-3.28,i===0?15:24,.55,.34,"#aaa999",0,0,i===0?side*.065:0);
		}
	}
	// Ring of damaged city blocks around the playable streets.
	for(let i=0;i<68;i++){
		const side=i%4,t=Math.floor(i/4)*13-106+(rand()-.5)*8,s=106+rand()*35;
		const x=side===0?s:side===2?-s:t,z=side===1?s:side===3?-s:t;
		if (x > 44 && z > 90) continue;
		const h=8+rand()**1.6*41,w=5+rand()*8,d=6+rand()*7;
		const c=["#889494","#9da39c","#909999","#9aa098"][i%4];
		add("concrete",x,h*.5,z,w,h,d,c);
		for(let f=2.5;f<h;f+=3.1){
			box(x,f,z,w+.09,.81,d+.09,"#717f7d");
			for(let j=-1;j<=1;j++) box(x+j*w*.28,f,z,.28,.85,d+.12,c);
		}
		add("concrete",x-w*.2,h+1,z-d*.16,w*.5,2,d*.55,c);
		if(i%4===0) beam([x,h,z],[x+.48,h+4,z],.10,"#747e77");
	}
	// Leaning light standards, dark signal lenses and drooping tram wires at street corners.
	for(const x of ROAD_X) for(const z of ROAD_Z) {
		for(const side of [-1,1]) {
			const px=x+side*5.8,pz=z+side*6.8,lean=rand()*.7;
			beam([px,0,pz],[px+lean,5.8,pz],.16,"#71776e");
			beam([px+lean,5.8,pz],[px-side*1.8,6.04,pz],.14,"#767c73");
			box(px-side*1.9,6.01,pz,.82,.20,.34,"#8b9085");
			box(px-side*.75,4.82,pz,.55,1.18,.48,"#4f5650");
			for(let j=0;j<3;j++) add("post",px-side*.75,4.47+j*.34,pz+.254,.21,.06,.21,["#68634d","#71664f","#78564e"][j],Math.PI/2);
		}
	}
	for(const z of [-47,57]){
		for(let i=0;i<4;i++){
			const x1=-76+i*42,x2=x1+42;
			post(x1,3.85,z,.25,7.7,.25,"#7a7260");
			box(x1,7.44,z,.24,.20,2.08,"#716958");
			for(const offset of [-.73,.73]){
				const pz=z+offset;
				for(let k=0;k<5;k++) {
					const u=k/5,v=(k+1)/5;
					beam([x1+42*u,7.46-1.45*Math.sin(Math.PI*u),pz],[x1+42*v,7.46-1.45*Math.sin(Math.PI*v),pz],.046,"#565952");
				}
			}
			if(i===3) post(x2,3.85,z,.25,7.7,.25,"#7a7260");
		}
	}
	// A scorched advertising gantry marks the terminal when approaching from the drop avenue.
	for(const side of [-1,1]){
		add("metal",24+side*3.7,2.9,-6.2,.25,5.8,.25,"#706d60");
		beam([24+side*3.7,3.4,-6.2],[24+side*1.2,5.1,-6.2],.14,"#777364");
	}
	add("metal",24,5.75,-6.2,8.6,2.35,.22,"#4e5852");
	signboards.place(24,5.75,-6.07,8.4,2.16,0,5);
}
