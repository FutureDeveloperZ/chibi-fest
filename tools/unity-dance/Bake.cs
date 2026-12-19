using System;
using System.Linq;
using System.IO;
using System.Collections.Generic;
using System.Globalization;
using BepInEx;
using UnityEngine;
using UnityEngine.Animations;
using UnityEngine.Playables;
[BepInPlugin("local.chibi.bake", "Local Dance Bake", "1.0.0")]
public class Bake : BaseUnityPlugin {
  GameObject root;
  Dictionary<string,Transform> bones = new Dictionary<string,Transform>();
  void Bone(string name,string parent,float x,float y,float z=0) {
    var t = new GameObject(name).transform;
    t.SetParent(parent==null?root.transform:bones[parent],false);
    t.localPosition=new Vector3(x,y,z);
    bones.Add(name,t);
  }
  void Awake() {
    try { Run(); } catch(Exception ex) { Logger.LogError(ex); }
    Application.Quit();
  }
  void Run() {
    CultureInfo.CurrentCulture=CultureInfo.InvariantCulture;
    root=new GameObject("DanceRig");
    Bone("Hips",null,0,1,0);
    Bone("Spine","Hips",0,.16f);
    Bone("Chest","Spine",0,.18f);
    Bone("Neck","Chest",0,.18f);
    Bone("Head","Neck",0,.14f);
    foreach(var s in new[]{"Left","Right"}) {
      float x=s=="Left"?-1:1;
      Bone(s+"Shoulder","Chest",x*.1f,.12f);
      Bone(s+"UpperArm",s+"Shoulder",x*.13f,0);
      Bone(s+"LowerArm",s+"UpperArm",x*.29f,0);
      Bone(s+"Hand",s+"LowerArm",x*.26f,0);
      Bone(s+"UpperLeg","Hips",x*.13f,-.04f);
      Bone(s+"LowerLeg",s+"UpperLeg",0,-.43f,.025f);
      Bone(s+"Foot",s+"LowerLeg",0,-.43f,-.025f);
      Bone(s+"Toes",s+"Foot",0,-.04f,.16f);
    }
    var human=new HumanDescription {
      human=bones.Keys.Select(n=>new HumanBone{boneName=n,humanName=ObjectNames(n),limit=new HumanLimit{useDefaultValues=true}}).ToArray(),
      skeleton=root.GetComponentsInChildren<Transform>().Select(t=>new SkeletonBone{name=t.name,position=t.localPosition,rotation=t.localRotation,scale=t.localScale}).ToArray(),
      upperArmTwist=.5f,lowerArmTwist=.5f,upperLegTwist=.5f,lowerLegTwist=.5f,armStretch=.05f,legStretch=.05f
    };
    var avatar=AvatarBuilder.BuildHumanAvatar(root,human);
    Logger.LogInfo("Bake avatar valid="+avatar.isValid+" human="+avatar.isHuman);
    if(!avatar.isValid || !avatar.isHuman) throw new Exception("Avatar creation failed");
    var animator=root.AddComponent<Animator>();
    animator.avatar=avatar;
    animator.cullingMode=AnimatorCullingMode.AlwaysAnimate;
    foreach(var file in Directory.GetFiles("../bundles")) {
      var bundle=AssetBundle.LoadFromFile(Path.GetFullPath(file));
      if(bundle==null) { Logger.LogWarning("Failed bundle "+file); continue; }
      try {
        int index=0;
        foreach(var clip in bundle.LoadAllAssets<AnimationClip>()) {
          if(!clip.humanMotion || clip.legacy || clip.length<=0) continue;
          try { Export(animator,clip,Path.GetFileName(file)+"-"+(++index)); }
          catch(Exception ex) { Logger.LogWarning(clip.name+" "+ex); }
        }
      } finally {bundle.Unload(true);}
    }
    Logger.LogInfo("Bake completed");
  }
  static string ObjectNames(string n) {
    return HumanTrait.BoneName.First(b=>b.Replace(" ","")==n);
  }
  void Export(Animator animator,AnimationClip clip,string key) {
    animator.Rebind();
    var graph=PlayableGraph.Create();
    try {
      graph.SetTimeUpdateMode(DirectorUpdateMode.Manual);
      var source=AnimationClipPlayable.Create(graph,clip);
      source.SetApplyFootIK(false);
      source.SetApplyPlayableIK(false);
      var output=AnimationPlayableOutput.Create(graph,"Bake",animator);
      output.SetSourcePlayable(source);
      graph.Play();
      var count=Math.Max(2,1+(int)Math.Round(clip.length*30));
      using(var writer=File.CreateText("../out/"+key+".tsv")) {
        writer.WriteLine(clip.name.Replace('\t',' ').Replace('\n',' '));
        writer.WriteLine(clip.length.ToString("R"));
        writer.WriteLine(string.Join("\t",bones.Keys));
        for(int i=0;i<count;i++) {
          source.SetTime(i*(double)clip.length/(count-1));
          graph.Evaluate(0);
          writer.WriteLine(string.Join("\t",bones.Values.Select(t=>Rotation(t.localRotation))));
        }
      }
    } finally {graph.Destroy();}
  }
  static string Rotation(Quaternion q) {
    return string.Join(",",new[]{-q.x,-q.y,q.z,q.w}.Select(v=>v.ToString("R")));
  }
}
