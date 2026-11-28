import { getMapEdits } from "../shared/map-edit-state.js";
import { addForestCanopies } from "./forest-canopies.js";
import * as THREE from "three";
import { loadCityAssets } from "./city-assets.js";
import {
	WORLD_HALF,
	SCENERY_HALF,
	terrainHeight,
	OBSTACLES,
} from "../shared/world.js";
import { getMapRoads, regionAt, isWater } from "../shared/region-map.js";

const splatTextures = new Map();
function splatTexture(kind) {
	if (splatTextures.has(kind)) return splatTextures.get(kind);
	const canvas = document.createElement("canvas");
	canvas.width = canvas.height = 128;
	const context = canvas.getContext("2d"),
		pixels = context.createImageData(128, 128);
	const base = {
		grass: [113, 134, 85],
		sand: [185, 168, 124],
		rock: [124, 129, 137],
		snow: [216, 229, 234],
	}[kind];
	for (let y = 0; y < 128; y++)
		for (let x = 0; x < 128; x++) {
			const i = (y * 128 + x) * 4,
				n = Math.sin(x * 73.13 + y * 19.73) * 43758.5453,
				noise = (n - Math.floor(n) - 0.5) * (kind === "rock" ? 45 : 25);
			for (let c = 0; c < 3; c++)
				pixels.data[i + c] =
					base[c] +
					noise +
					(kind === "grass" ? Math.sin(x * 0.4 + y * 2) * 9 : 0);
			const radius = Math.hypot(x - 64, y - 64) / 64;
			pixels.data[i + 3] = Math.max(0, 1 - radius * radius) * 240;
		}
	context.putImageData(pixels, 0, 0);
	splatTextures.set(kind, canvas);
	return canvas;
}
export function mapSurfaceTexture(soil) {
	const canvas = document.createElement("canvas");
	canvas.width = canvas.height = 4096;
	const ctx = canvas.getContext("2d"),
		scale = canvas.width / (SCENERY_HALF * 2);
	const colors = {
		forest: [99, 111, 77],
		harbor: [139, 139, 126],
		crystal: [76, 93, 108],
		ark: [140, 137, 125],
	};
	const pixels = ctx.createImageData(1024, 1024);
	for (let z = 0; z < 1024; z++)
		for (let x = 0; x < 1024; x++) {
			const wx = ((x / 1024) * 2 - 1) * SCENERY_HALF,
				wz = ((z / 1024) * 2 - 1) * SCENERY_HALF;
			const c = isWater(wx, wz) ? [43, 66, 68] : colors[regionAt(wx, wz).id];
			const noise =
				4 * Math.sin(wx * 0.27) * Math.cos(wz * 0.21) +
				3 * Math.sin(wx * 0.8 + wz * 0.72);
			const i = (z * 1024 + x) * 4;
			for (let k = 0; k < 3; k++) pixels.data[i + k] = c[k] + noise;
			pixels.data[i + 3] = 255;
		}
	const low = document.createElement("canvas");
	low.width = low.height = 1024;
	low.getContext("2d").putImageData(pixels, 0, 0);
	ctx.drawImage(low, 0, 0, 4096, 4096);
	ctx.scale(scale, scale);
	ctx.translate(SCENERY_HALF, SCENERY_HALF);
	if (soil) {
		const pattern = ctx.createPattern(soil, "repeat");
		pattern.setTransform(new DOMMatrix().scale(0.04));
		ctx.globalAlpha = 0.055;
		ctx.fillStyle = pattern;
		ctx.fillRect(
			-SCENERY_HALF,
			-SCENERY_HALF,
			SCENERY_HALF * 2,
			SCENERY_HALF * 2,
		);
		ctx.globalAlpha = 1;
	}
	for (const paint of getMapEdits().paint ?? [])
		ctx.drawImage(
			splatTexture(paint.texture),
			paint.x - paint.radius,
			paint.z - paint.radius,
			paint.radius * 2,
			paint.radius * 2,
		);

	function path(road) {
		ctx.beginPath();
		road.points.forEach(([x, z], i) =>
			i ? ctx.lineTo(x, z) : ctx.moveTo(x, z),
		);
	}
	ctx.lineJoin = ctx.lineCap = "round";
	for (const road of getMapRoads()) {
		path(road);
		ctx.strokeStyle = "#b4b2a1";
		ctx.lineWidth = road.width + 2;
		ctx.stroke();
		path(road);
		ctx.strokeStyle = "#626b6c";
		ctx.lineWidth = road.width;
		ctx.stroke();
		path(road);
		ctx.strokeStyle = "#d7c68d";
		ctx.lineWidth = 0.16;
		ctx.setLineDash([3, 4]);
		ctx.stroke();
		ctx.setLineDash([]);
	}
	for (const o of OBSTACLES) {
		if (!o.blocking) continue;
		ctx.fillStyle = "#222a242d";
		ctx.fillRect(o.x - o.w / 2 + 0.5, o.z - o.d / 2 + 0.7, o.w, o.d);
	}
	const texture = new THREE.CanvasTexture(canvas);
	texture.colorSpace = THREE.SRGBColorSpace;
	texture.anisotropy = 4;
	return texture;
}
function ocean() {
	const material = new THREE.ShaderMaterial({
		uniforms: { time: { value: 0 } },
		vertexShader: `
 uniform float time; varying vec3 world;
 void main(){vec3 p=position;vec4 w=modelMatrix*vec4(p,1.);w.y+=sin(w.x*.11+time*.8)*.07+sin(w.z*.16-time*1.1)*.045;world=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}`,
		fragmentShader: `
 uniform float time; varying vec3 world;
 void main(){float wave=sin(world.x*.047+world.z*.031+time*.5)*.5+sin(world.z*.071-world.x*.019-time*.7)*.25;
 vec3 normal=normalize(vec3(cos(world.x*.039+world.z*.012+time*.8)*.025,1.,sin(world.z*.053-world.x*.017-time)*.02));
 vec3 view=normalize(cameraPosition-world);float fresnel=pow(1.-max(dot(view,normal),0.),3.);
 vec3 color=mix(vec3(.12,.28,.32),vec3(.52,.67,.72),fresnel*.75)+wave*.009;
 float shore=abs(world.x-(174.+12.*sin(world.z*.021)));float foam=(1.-smoothstep(0.,3.,shore))*step(world.z,-105.);
 for(int i=0;i<3;i++){float z=-180.-float(i)*75.;float pier=(1.-smoothstep(7.,10.,abs(world.z-z)))*step(170.,world.x)*step(world.x,316.);foam=max(foam,pier);}
 color=mix(color,vec3(.73,.82,.79),foam*(.25+.15*sin(world.z*1.8+time*2.)));
 gl_FragColor=vec4(color,1.);
 #include <tonemapping_fragment>\n #include <colorspace_fragment> }`,
	});
	const sea = new THREE.Mesh(
		new THREE.PlaneGeometry(3000, 3000, 120, 120),
		material,
	);
	sea.rotation.x = -Math.PI / 2;
	sea.position.y = getMapEdits().editor?.environment.waterLevel ?? -1.65;
	sea.name = "Harbor water";
	sea.onBeforeRender = () => {
		material.uniforms.time.value = performance.now() / 1000;
	};
	return sea;
}
export function createRegionWorld(scene) {
	const env = getMapEdits().editor?.environment;
	scene.background = new THREE.Color(env?.skyColor ?? 0xacc0c4);
	scene.fog = new THREE.FogExp2(
		env?.skyColor ?? 0xacc0c4,
		0.0028 * (env?.fog ?? 1),
	);
	for (const light of scene.userData.regionLights ?? []) {
		scene.remove(light);
		light.shadow?.dispose();
	}
	const skyLight = new THREE.HemisphereLight(
		0xe2f3ff,
		0x766c50,
		(env?.ambient ?? 1) * 1.8,
	);
	scene.add(skyLight);
	const sun = new THREE.DirectionalLight(0xffe8c7, 2.1);
	const angle = (((env?.time ?? 12) - 6) / 24) * Math.PI * 2;
	sun.position.set(Math.cos(angle) * 260, Math.sin(angle) * 260, -180);
	sun.intensity = (env?.sun ?? 1) * 2.1;
	sun.castShadow = true;
	Object.assign(sun.shadow.camera, {
		left: -380,
		right: 380,
		top: 380,
		bottom: -380,
		near: 1,
		far: 700,
	});
	sun.shadow.camera.updateProjectionMatrix();
	sun.shadow.mapSize.set(2048, 2048);
	sun.shadow.normalBias = 0.12;
	scene.add(sun);
	scene.userData.regionLights = [skyLight, sun];
	const world = new THREE.Group();
	world.name = "Four regions";
	scene.add(world);
	if (env?.weather && env.weather !== "clear") {
		const positions = new Float32Array(2400 * 3);
		for (let i = 0; i < positions.length; i += 3) {
			positions[i] = (Math.random() - 0.5) * 140;
			positions[i + 1] = Math.random() * 60;
			positions[i + 2] = (Math.random() - 0.5) * 140;
		}
		const geometry = new THREE.BufferGeometry();
		geometry.setAttribute("position", new THREE.BufferAttribute(positions, 3));
		const material = new THREE.PointsMaterial({
			color: env.weather === "snow" ? 0xffffff : 0x9abacf,
			size: env.weather === "snow" ? 0.16 : 0.07,
			transparent: true,
			opacity: 0.65,
			depthWrite: false,
		});
		const weather = new THREE.Points(geometry, material);
		weather.frustumCulled = false;
		weather.onBeforeRender = (_r, _s, camera) => {
			weather.position.set(camera.position.x, 0, camera.position.z);
			const time =
				(performance.now() / 1000) * (env.weather === "snow" ? 2 : 15);
			const attribute = geometry.attributes.position;
			for (let i = 0; i < attribute.count; i++)
				attribute.setY(i, (((i * 0.413 - time) % 60) + 60) % 60);
			attribute.needsUpdate = true;
		};
		world.add(weather);
	}
	const geometry = new THREE.PlaneGeometry(
			SCENERY_HALF * 2,
			SCENERY_HALF * 2,
			270,
			270,
		),
		position = geometry.attributes.position;
	for (let i = 0; i < position.count; i++)
		position.setZ(i, terrainHeight(position.getX(i), -position.getY(i)));
	geometry.computeVertexNormals();
	const material = new THREE.MeshStandardMaterial({
		map: mapSurfaceTexture(),
		roughness: 0.96,
	});
	const ground = new THREE.Mesh(geometry, material);
	ground.rotation.x = -Math.PI / 2;
	ground.receiveShadow = true;
	ground.name = "Shared height field";
	ground.visible = false;
	world.add(ground, ocean());
	for (let iz = 0; iz < 9; iz++)
		for (let ix = 0; ix < 9; ix++) {
			const width = (SCENERY_HALF * 2) / 9,
				cx = -SCENERY_HALF + (ix + 0.5) * width,
				cz = -SCENERY_HALF + (iz + 0.5) * width;
			const chunkGeometry = new THREE.PlaneGeometry(width, width, 30, 30),
				vertices = chunkGeometry.attributes.position;
			for (let i = 0; i < vertices.count; i++)
				vertices.setZ(
					i,
					terrainHeight(vertices.getX(i) + cx, -vertices.getY(i) + cz),
				);
			const uv = chunkGeometry.attributes.uv;
			for (let i = 0; i < uv.count; i++)
				uv.setXY(i, (ix + uv.getX(i)) / 9, (8 - iz + uv.getY(i)) / 9);
			chunkGeometry.computeVertexNormals();
			const chunk = new THREE.Mesh(chunkGeometry, material);
			chunk.rotation.x = -Math.PI / 2;
			chunk.position.set(cx, 0, cz);
			chunk.receiveShadow = true;
			chunk.userData.terrainChunk = true;
			world.add(chunk);
		}
	const soilReady = new THREE.ImageLoader()
		.loadAsync("/environment/textures/city-soil.png")
		.then((image) => {
			const old = material.map;
			material.map = mapSurfaceTexture(image);
			old.dispose();
		})
		.catch(() => {});
	world.userData.assetsReady = Promise.all([
		loadCityAssets(world),
		soilReady,
		addForestCanopies(world).catch(() => {
			/* Keep the base map usable without the optional canopy image. */
		}),
	]);
	return world;
}
