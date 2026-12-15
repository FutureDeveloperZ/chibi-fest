// Offline diffuse transport for the game environments. No native dependency at runtime.
// The Blender positions use the same metres as Three.js. All flux is linear RGB.
#include <embree4/rtcore.h>
#include <algorithm>
#include <cmath>
#include <cstdint>
#include <vector>

struct V {
    float x,y,z;
    V operator+(V b) const {return {x+b.x,y+b.y,z+b.z};}
    V operator-(V b) const {return {x-b.x,y-b.y,z-b.z};}
    V operator*(float t) const {return {x*t,y*t,z*t};}
    float dot(V b) const {return x*b.x+y*b.y+z*b.z;}
    V cross(V b) const {return {y*b.z-z*b.y,z*b.x-x*b.z,x*b.y-y*b.x};}
    V unit() const {return *this*(1/std::sqrt(std::max(1.e-18f,dot(*this))));}
};
struct Light { V pos,color; float power,size,halo; };
struct Sample { V pos,normal; };

static bool blocked(RTCScene s,V p,V d,float reach) {
    RTCRay ray{};
    ray.org_x=p.x; ray.org_y=p.y; ray.org_z=p.z;
    ray.dir_x=d.x; ray.dir_y=d.y; ray.dir_z=d.z;
    ray.tnear=.003f; ray.tfar=reach; ray.mask=0xffffffff;
    rtcOccluded1(s,&ray);
    return ray.tfar<0;
}
static float random01(uint32_t &s){
    s^=s<<13;s^=s>>17;s^=s<<5;
    return float(s>>8)/16777216.f;
}
extern "C" void bake(const V* verts,int nv,const uint32_t *indices,int triangles,
 const Light* lights,int count,const Sample* pts,int samples,V* out,int quality,int outdoors) {
    auto device=rtcNewDevice("threads=6");
    auto scene=rtcNewScene(device);
    auto geo=rtcNewGeometry(device,RTC_GEOMETRY_TYPE_TRIANGLE);
    rtcSetSharedGeometryBuffer(geo,RTC_BUFFER_TYPE_VERTEX,0,RTC_FORMAT_FLOAT3,verts,0,12,nv);
    rtcSetSharedGeometryBuffer(geo,RTC_BUFFER_TYPE_INDEX,0,RTC_FORMAT_UINT3,indices,0,12,triangles);
    rtcCommitGeometry(geo);
    rtcAttachGeometry(scene,geo);
    rtcReleaseGeometry(geo);
    rtcCommitScene(scene);
    #pragma omp parallel for schedule(dynamic,512) num_threads(7)
    for(int i=0;i<samples;i++){
        uint32_t seed=(i+17)*2654435761u;
        V n=pts[i].normal;
        V p=pts[i].pos+n*.012f;
        V u=n.cross(std::abs(n.y)<.88?V{0,1,0}:V{0,0,1}).unit(),v=n.cross(u);
        float phase=6.2831853f*random01(seed);
        int rays=quality*8;
        float occ=0;
        for(int j=0;j<rays;j++){
            float a=phase+j*2.399963f,t=(j+.5f)/rays;
            V d=(u*cosf(a)+v*sinf(a))*sqrtf(t)+n*sqrtf(1-t);
            if(blocked(scene,p,d,.09f+1.89f*random01(seed)))occ+=1.f/rays;
        }
        float ao=1-.89f*occ;
        V sum=V{.145f,.17f,.215f}*((.94f+.19f*n.y)*ao*ao+.06f);
        if(outdoors){
            // Diffuse sky and moon come through real openings. The overhead test
            // keeps daylight off the lower floors without per-material exceptions.
            const V moon=V{1,.315,.32}.unit();
            if(!blocked(scene,p,V{0,1,0},48))
                sum=sum+V{.16,.242,.405}*(ao*std::max(.08f,.37f+.63f*n.y));
            float exposure=n.dot(moon);
            if(exposure>0&&!blocked(scene,p,moon,80))
                sum=sum+V{.37,.512,.81}*(exposure*ao);
        }
        for(int j=0;j<count;j++){
            auto l=lights[j];
            V d=l.pos-p;
            float d2=d.dot(d);
            if(d2>l.power*4.f+13.f)continue;
            float distance=sqrtf(.0001f+d2);
            float strength=l.power/(.82f+d2);
            float cosine=n.dot(d)/distance;
            float falloff=std::clamp(2.f-2.f*d2/(l.power*4.f+13.f),0.f,1.f);
            // Low-frequency diffuse interreflection, occluded direct emitter.
            float bounce=.054f*ao;
            if(cosine>.001f){
                int taps=quality*(strength>.17f?3:1);
                float visible=0;
                for(int k=0;k<taps;k++){
                    V jitter{random01(seed)-.5f,random01(seed)-.5f,random01(seed)-.5f};
                    if(!blocked(scene,p,d+jitter*(1.48f*l.size),.992f))visible+=1.f/taps;
                }
                bounce+=cosine*visible*(.65f+.35f*ao);
            }
            sum=sum+l.color*(falloff*strength*bounce);
        }
        out[i]=sum;
    }
    rtcReleaseScene(scene);
    rtcReleaseDevice(device);
}
