import * as THREE from "three";

export function createHarborWater(scene, footprints) {
	const time = { value: 0 };
	const shapes = Array.from({ length: 16 }, (_, i) => {
		const box = footprints[i];
		return box
			? new THREE.Vector4(box.x, box.z, box.w / 2, box.d / 2)
			: new THREE.Vector4(1000, 1000, 0, 0);
	});
	const waves = `
		float heightAt(vec2 p) {
			return .075*sin(dot(p,vec2(.49,.83))-time*1.15)
				+.036*sin(dot(p,vec2(-1.13,.63))-time*1.7)
				+.018*sin(dot(p,vec2(2.24,1.18))+time*2.);
		}
	`;
	const material = new THREE.ShaderMaterial({
		uniforms: { time, structures: { value: shapes } },
		vertexShader: `
			uniform float time;
			varying vec3 world;
			${waves}
			void main() {
				vec4 p=modelMatrix*vec4(position,1.);
				p.y+=heightAt(p.xz);
				world=p.xyz;
				gl_Position=projectionMatrix*viewMatrix*p;
			}
		`,
		fragmentShader: `
			uniform float time;
			uniform vec4 structures[16];
			varying vec3 world;
			${waves}
			float rectangleDistance(vec2 p, vec4 box) {
				vec2 q=abs(p-box.xy)-box.zw;
				return length(max(q,0.))+min(max(q.x,q.y),0.);
			}
			void main() {
				vec2 p=world.xz;
				float h=heightAt(p),epsilon=.08;
				vec3 normal=normalize(vec3(
					(h-heightAt(p+vec2(epsilon,0.)))/epsilon,
					1.,(h-heightAt(p+vec2(0.,epsilon)))/epsilon));
				vec3 view=normalize(cameraPosition-world);
				float fresnel=.04+.96*pow(1.-max(dot(normal,view),0.),5.);
				vec3 reflection=reflect(-view,normal);
				vec3 sky=mix(vec3(.49,.65,.71),vec3(.23,.43,.59),clamp(reflection.y,0.,1.));
				vec3 color=mix(vec3(.045,.19,.23),sky,fresnel*.87);
				vec3 halfVector=normalize(view+normalize(vec3(-.4,.8,.3)));
				color+=vec3(1.,.89,.64)*pow(max(dot(normal,halfVector),0.),180.)*.65;

				float distanceToWall=abs(p.y+11.);
				for(int i=0;i<16;i++)
					distanceToWall=min(distanceToWall,abs(rectangleDistance(p,structures[i])));
				// Low, irregular foam bands build and fade as the ripples meet each footprint.
				float noise=sin(p.x*9.+sin(p.y*7.))*sin(p.y*12.-time*1.3);
				float pulse=.5+.5*sin(distanceToWall*12.-time*2.5+sin(p.x*1.6+p.y));
				float wash=exp(-distanceToWall*3.2)*smoothstep(.32,.86,pulse+noise*.22);
				float contact=exp(-distanceToWall*15.)*(.28+.2*sin(time*1.3+p.x+p.y));
				color=mix(color,vec3(.77,.86,.81),clamp(wash*.65+contact,0.,.8));
				float haze=smoothstep(38.,135.,distance(cameraPosition,world));
				color=mix(color,vec3(.58,.69,.72),haze);
				gl_FragColor=vec4(color,1.);
				#include <tonemapping_fragment>
				#include <colorspace_fragment>
			}
		`,
	});
	const mesh = new THREE.Mesh(
		new THREE.PlaneGeometry(240, 160, 240, 160),
		material,
	);
	mesh.rotation.x = -Math.PI / 2;
	mesh.position.set(0, -0.82, -73);
	scene.add(mesh);
	return {
		mesh,
		update(seconds) {
			time.value = seconds;
		},
	};
}
