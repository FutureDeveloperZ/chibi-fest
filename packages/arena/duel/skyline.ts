/** Recessed bays on the 2 m × 3 m grid in tools/duel/skyline.py. */
export const skylineGLSL = /* glsl */ `
  float windowSeed(vec3 cell) {
    vec3 v = fract(cell * vec3(.1031,.1137,.0973));
    v += dot(v, v.zyx + 17.23);
    return fract((v.x + v.y) * v.z);
  }

  vec3 facade(vec3 tint, vec3 site, vec3 normal, vec3 noise, out float glazing, out float warmLight) {
    vec2 plane = abs(normal.x) > abs(normal.z) ? site.zx : site.xz;
    vec2 bay = vec2(plane.x * .5, site.y / 3.);
    vec2 cell = floor(bay);
    vec2 uv = fract(bay);
    float wall = floor(plane.y + .5);
    float room = windowSeed(vec3(cell, wall));
    float blind = windowSeed(vec3(cell.yx, wall + 7.));
    float style = windowSeed(vec3(wall, 4., 1.));
    float row = windowSeed(vec3(cell.y, wall, 13.));
    float column = windowSeed(vec3(cell.x, wall, 5.));
    vec2 aa = clamp(fwidth(bay) * .55, .002, .5);

    // Three architectural sections – ribbon glazing, inset residential windows and
    // concrete service cores. A partial room collapse exposes shadow behind the lintel.
    float core = step(.87,column);
    float ribbon = step(.67,style);
    vec2 span = mix(vec2(.335,.257),vec2(.464,.342),style)-vec2(.136,.06)*core;
    span.x+=ribbon*.037;
    vec2 edge = abs(uv - vec2(.5, .546));
    vec2 mask = 1. - smoothstep(span-aa, span+aa, edge);
    float recess = mask.x*mask.y*smoothstep(.021,.075,room);
    float mullion = smoothstep(.024-aa.x,.024+aa.x,edge.x);
    float transom = smoothstep(.022-aa.y,.022+aa.y,abs(uv.y-.675));
    float intact = step(.19, room);
    float openPart = 1. - smoothstep(blind+.38-aa.y,blind+.38+aa.y,uv.y);
    float bars = mix(1.,mullion,step(.23,style))*mix(1.,transom,step(.34,style));
    glazing = recess*intact*openPart*bars;
    warmLight = glazing*smoothstep(.912,.982,room)*(.22+.47*blind);

    float ledge = smoothstep(.094-aa.y,.094+aa.y,uv.y);
    float spall = smoothstep(.27,.57,noise.g+.17*room);
    vec3 wallColor = tint * mix(.42,1.,ledge)*(.67+.5*row)*(.5+.61*spall);
    vec3 pane = mix(vec3(.012,.017,.028),vec3(.136,.176,.218),.87*blind+.13*noise.b);
    // Keep the broken bays dark. Warm interiors and pale roller shades break up the glass.
    vec3 cavity=mix(vec3(.011,.009,.019),pane,openPart);
    cavity=mix(cavity,vec3(.235,.164,.12)*(.28+blind),.6*(1.-openPart));
    cavity*=.44+.56*smoothstep(.04,.235,.546+span.y-uv.y);
    cavity=mix(vec3(.008,.009,.014),mix(tint*.56,cavity,bars),intact);
    return mix(wallColor, cavity, recess);
  }
`
