import { ShaderMaterial } from "@babylonjs/core";

// Object-space veins stay fixed to the gun through recoil and view rotation.
export function createPackFinish(scene) {
	return new ShaderMaterial(
		"ion enamel",
		scene,
		{
			vertexSource: `precision highp float;
			attribute vec3 position, normal;
			uniform mat4 worldViewProjection;
			varying vec3 p, n;
			void main(){p=position;n=normalize(normal);gl_Position=worldViewProjection*vec4(position,1.0);}`,
			fragmentSource: `precision highp float;
			varying vec3 p, n;
			uniform float time;
			void main(){
				vec3 v=p*27.0;
				float field=sin(v.x*.8+v.z+1.7*sin(v.y+v.z*.6))+0.42*sin(v.z*2.7-v.y*1.5);
				float seam=1.0-smoothstep(.025,.17,abs(field));
				float halo=exp(-3.2*abs(field));
				float pulse=.7+.3*sin(time*2.2+v.z*.5);
				float light=.38+.62*abs(dot(normalize(n),normalize(vec3(.3,.88,.41))));
				vec3 body=mix(vec3(.10,.045,.18),vec3(.39,.17,.52),light);
				gl_FragColor=vec4(body+halo*vec3(.36,.035,.55)+pulse*seam*vec3(.65,.44,.82),1.0);
			}`,
		},
		{ attributes: ["position", "normal"], uniforms: ["worldViewProjection", "time"] },
	);
}
