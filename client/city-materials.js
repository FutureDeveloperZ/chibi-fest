import * as THREE from "three";
import { seeded } from "./field-surface.js";

function hash(x, y) {
	let v = Math.imul(x ^ 0x6372, 1597334677) ^ Math.imul(y ^ 0x7819, 3812015801);
	v = Math.imul(v ^ (v >>> 16), 0x45d9f3b);
	return ((v ^ (v >>> 16)) >>> 0) / 4294967296;
}
function noise(x,y) {
	const i=Math.floor(x),j=Math.floor(y);
	let u=x-i,v=y-j;
	u=u*u*(3-2*u); v=v*v*(3-2*v);
	return THREE.MathUtils.lerp(
		THREE.MathUtils.lerp(hash(i,j),hash(i+1,j),u),
		THREE.MathUtils.lerp(hash(i,j+1),hash(i+1,j+1),u),v);
}
function texture(canvas) {
	const tex=new THREE.CanvasTexture(canvas);
	tex.colorSpace=THREE.SRGBColorSpace;
	tex.wrapS=tex.wrapT=THREE.RepeatWrapping;
	tex.anisotropy=4;
	return tex;
}

export function urbanMaterials() {
	const materials={};
	for(const kind of ["concrete","brick","metal","asphalt"]) {
		const canvas=document.createElement("canvas");
		const size=256;
		canvas.width=canvas.height=size;
		const ctx=canvas.getContext("2d"),pixels=ctx.createImageData(size,size);
		const rand=seeded(432);
		for(let y=0;y<size;y++) for(let x=0;x<size;x++) {
			const stains=noise(x/28,y/49), grime=noise(x/8,y/24), p=4*(x+y*size);
			let v=170+stains*45+grime*24+(rand()-.5)*47;
			if(kind==="concrete") {
				if (y%127===1 || (x+Math.floor(y/128)*67)%128===0) v-=40;
				if (Math.abs(x%128-5)<1.5&&Math.abs(y%64-5)<1.5) v-=75;
			} else if(kind==="brick") {
				const course=Math.floor(y/11),sx=x+course%2*15;
				v+=hash(Math.floor(sx/30),course)*27-13;
				if(sx%30<1.4 || y%11<1.4) v-=47;
			} else if(kind==="metal") {
				v+=Math.sin(x*.155)*6;
				if (x%64===0 || y%128===0) v-=50;
				if (x%64<5 && y%64===3) v-=55;
			} else v=140+stains*28+grime*21+rand()*60;
			pixels.data[p]=v; pixels.data[p+1]=v+(stains-.5)*8; pixels.data[p+2]=v-3;
			pixels.data[p+3]=255;
		}
		ctx.putImageData(pixels,0,0);
		if(kind!=="metal") {
			for(let k=0;k<6;k++){
				let x=rand()*size, y=rand()*size;
				ctx.beginPath();ctx.moveTo(x,y);
				for(let i=0;i<7;i++){x+=(rand()-.6)*10;y+=rand()*6;ctx.lineTo(x,y);}
				ctx.strokeStyle="#3c39373e";ctx.lineWidth=.65;ctx.stroke();
			}
		}
		const tex=texture(canvas);
		// Use object dimensions from each instance so brick courses and pitting stay at street scale.
		const mat=new THREE.MeshStandardMaterial({map:tex,roughness:kind==="metal"?.7:.97,metalness:kind==="metal"?.15:0,flatShading:true});
		mat.onBeforeCompile=shader=>{
			shader.vertexShader=shader.vertexShader.replace("#include <uv_vertex>",`
				#include <uv_vertex>
				#ifdef USE_INSTANCING
					vec3 surface = ( instanceMatrix * vec4(position, 1.) ).xyz;
					vec3 n = abs(normalize(mat3(instanceMatrix) * normal));
					vec2 uvWorld = n.y > max(n.x,n.z) ? surface.xz : (n.x > n.z ? surface.zy : surface.xy);
					vMapUv = uvWorld / 5.;
				#endif
			`);
		};
		materials[kind]=mat;
	}
	return materials;
}

export function citySky() {
	const canvas=document.createElement("canvas"); canvas.width=1024;canvas.height=256;
	const ctx=canvas.getContext("2d"), pixels=ctx.createImageData(1024,256);
	for(let y=0;y<256;y++) for(let x=0;x<1024;x++){
		const t=y/255;
		const theta=x/1024*Math.PI*2;
		// Project cylindrical coordinates onto a closed noise loop to hide the panorama seam.
		const nx=Math.cos(theta)*5+t*1.7,ny=Math.sin(theta)*5+t*4;
		const cloud=noise(nx,ny)*.55+noise(nx*2.7,ny*2.7)*.28+noise(nx*6,ny*6)*.13+noise(nx*15,ny*15)*.04;
		const f=THREE.MathUtils.smoothstep(cloud,.42,.74);
		const haze=THREE.MathUtils.smoothstep(t,.22,.52);
		const v=(1-haze)*(1-f);
		const p=(x+y*1024)*4;
		pixels.data[p]=187-98*v+f*15; pixels.data[p+1]=196-66*v+f*12; pixels.data[p+2]=193-42*v+f*10;pixels.data[p+3]=255;
	}
	ctx.putImageData(pixels,0,0);
	const tex=texture(canvas);
	return new THREE.Mesh(new THREE.SphereGeometry(255,40,18),new THREE.MeshBasicMaterial({map:tex,side:THREE.BackSide,fog:false,depthWrite:false}));
}
