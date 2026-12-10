import { Effect, MeshBuilder, ShaderMaterial } from "@babylonjs/core";

const WAVES = `
	float heightAt(vec2 p) {
		return 0.075 * sin(dot(p, vec2(0.49, 0.83)) - time * 1.15)
			+ 0.036 * sin(dot(p, vec2(-1.13, 0.63)) - time * 1.7)
			+ 0.018 * sin(dot(p, vec2(2.24, 1.18)) + time * 2.0);
	}
`;

function registerHarborWaterShaders() {
	if (Effect.ShadersStore.harborWaterVertexShader) return;
	Effect.ShadersStore.harborWaterVertexShader = `
		precision highp float;
		attribute vec3 position;
		uniform mat4 world;
		uniform mat4 viewProjection;
		uniform float time;
		varying vec3 vWorld;
		${WAVES}
		void main(void) {
			vec4 p = world * vec4(position, 1.0);
			p.y += heightAt(p.xz);
			vWorld = p.xyz;
			gl_Position = viewProjection * p;
		}
	`;
	Effect.ShadersStore.harborWaterFragmentShader = `
		precision highp float;
		uniform float time;
		uniform vec3 cameraPosition;
		uniform float exposure;
		uniform vec4 structures[16];
		varying vec3 vWorld;
		${WAVES}
		float rectangleDistance(vec2 p, vec4 box) {
			vec2 q = abs(p - box.xy) - box.zw;
			return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0);
		}
		vec3 acesToneMap(vec3 x) {
			const float a = 2.51;
			const float b = 0.03;
			const float c = 2.43;
			const float d = 0.59;
			const float e = 0.14;
			return clamp((x * (a * x + b)) / (x * (c * x + d) + e), 0.0, 1.0);
		}
		void main(void) {
			vec2 p = vWorld.xz;
			float h = heightAt(p);
			float epsilon = 0.08;
			vec3 normal = normalize(vec3(
				(h - heightAt(p + vec2(epsilon, 0.0))) / epsilon,
				1.0,
				(h - heightAt(p + vec2(0.0, epsilon))) / epsilon
			));
			vec3 view = normalize(cameraPosition - vWorld);
			float fresnel = 0.04 + 0.96 * pow(1.0 - max(dot(normal, view), 0.0), 5.0);
			vec3 reflection = reflect(-view, normal);
			vec3 sky = mix(vec3(0.49, 0.65, 0.71), vec3(0.23, 0.43, 0.59), clamp(reflection.y, 0.0, 1.0));
			vec3 color = mix(vec3(0.045, 0.19, 0.23), sky, fresnel * 0.87);
			vec3 halfVector = normalize(view + normalize(vec3(-0.4, 0.8, 0.3)));
			color += vec3(1.0, 0.89, 0.64) * pow(max(dot(normal, halfVector), 0.0), 180.0) * 0.65;

			float distanceToWall = abs(p.y + 11.0);
			for (int i = 0; i < 16; i++) {
				distanceToWall = min(distanceToWall, abs(rectangleDistance(p, structures[i])));
			}
			// Low, irregular foam bands build and fade as the ripples meet each footprint.
			float noise = sin(p.x * 9.0 + sin(p.y * 7.0)) * sin(p.y * 12.0 - time * 1.3);
			float pulse = 0.5 + 0.5 * sin(distanceToWall * 12.0 - time * 2.5 + sin(p.x * 1.6 + p.y));
			float wash = exp(-distanceToWall * 3.2) * smoothstep(0.32, 0.86, pulse + noise * 0.22);
			float contact = exp(-distanceToWall * 15.0) * (0.28 + 0.2 * sin(time * 1.3 + p.x + p.y));
			color = mix(color, vec3(0.77, 0.86, 0.81), clamp(wash * 0.65 + contact, 0.0, 0.8));
			float haze = smoothstep(38.0, 135.0, distance(cameraPosition, vWorld));
			color = mix(color, vec3(0.58, 0.69, 0.72), haze);

			color = acesToneMap(color * exposure);
			color = pow(color, vec3(1.0 / 2.2));
			gl_FragColor = vec4(color, 1.0);
		}
	`;
}

export function createHarborWater(scene, footprints) {
	registerHarborWaterShaders();

	const flatStructures = new Array(64);
	for (let i = 0; i < 16; i++) {
		const box = footprints[i];
		const o = i * 4;
		if (box) {
			flatStructures[o] = box.x;
			flatStructures[o + 1] = box.z;
			flatStructures[o + 2] = box.w / 2;
			flatStructures[o + 3] = box.d / 2;
		} else {
			flatStructures[o] = 1000;
			flatStructures[o + 1] = 1000;
			flatStructures[o + 2] = 0;
			flatStructures[o + 3] = 0;
		}
	}

	const material = new ShaderMaterial(
		"harborWaterMat",
		scene,
		{ vertex: "harborWater", fragment: "harborWater" },
		{
			attributes: ["position"],
			uniforms: [
				"world",
				"viewProjection",
				"time",
				"cameraPosition",
				"exposure",
				"structures",
			],
		},
	);
	material.backFaceCulling = false;
	material.setFloat("time", 0);
	material.setFloat(
		"exposure",
		scene.imageProcessingConfiguration?.exposure ?? 1.05,
	);
	material.setArray4("structures", flatStructures);

	const mesh = MeshBuilder.CreateGround(
		"harborWater",
		{
			width: 240,
			height: 160,
			subdivisionsX: 240,
			subdivisionsY: 160,
		},
		scene,
	);
	mesh.material = material;
	mesh.position.set(0, -0.82, -73);
	mesh.isPickable = false;

	const observer = scene.onBeforeRenderObservable.add(() => {
		const cam = scene.activeCamera;
		if (cam) {
			material.setVector3("cameraPosition", cam.globalPosition ?? cam.position);
		}
		material.setFloat(
			"exposure",
			scene.imageProcessingConfiguration?.exposure ?? 1.05,
		);
	});
	mesh.onDisposeObservable.addOnce(() => {
		scene.onBeforeRenderObservable.remove(observer);
	});

	return {
		mesh,
		material,
		setStructures(flat64) {
			material.setArray4("structures", flat64);
		},
		update(seconds) {
			material.setFloat("time", seconds);
		},
	};
}
