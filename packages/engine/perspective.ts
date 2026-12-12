import type {Input,Mode} from '../simulation/types'
export function firstPerson(mode:Mode){return mode==='strike'||mode==='royale'||mode==='zombies'}
/** Planar camera transform shared by mouse, analog stick and touch. */
export function relative(input:Input,yaw:number):Input{
 const sin=Math.sin(yaw),cos=Math.cos(yaw)
 return {...input,x:input.x*cos-input.z*sin,z:input.x*sin+input.z*cos,aimX:sin,aimZ:-cos}
}
