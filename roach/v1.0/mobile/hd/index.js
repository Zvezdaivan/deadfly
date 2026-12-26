// 高畫質層：疊喺原本遊戲上面，玩法、碰撞、計分完全唔掂。手機同電腦共用，手機用細貼圖同慳力計法
import * as T from '../vendor/three.module.js';
import { LITE } from '../js/kit.js';
import { dress } from './drive.js';
import { loadLook, look, refresh } from './look.js';
import { swapItems } from './items.js';
import { dressBug } from './bug.js';
import { makePost } from './post.js';
import { DEF } from '../js/scene.js';
export async function install(ctx, note = () => {}) {
  const { crew, gl, scene, cam, lights, tier } = ctx, kin = Object.values(crew); note('光影'); await loadLook(gl); note('人物');
  const H = await Promise.all(kin.map(dress)); note('物件'); const swap = await swapItems(ctx.items); dressBug(ctx.flyG); refresh(scene);
  const post = makePost(gl, scene, cam, tier), sh = lights.key.shadow; sh.mapSize.setScalar(tier > 1 ? 4096 : LITE ? 1536 : 2048); sh.normalBias = LITE ? .22 : .16; sh.bias = -.0012; sh.map?.dispose(); sh.map = null; sh.radius = LITE ? 2 : 3;
  // 唔夠順就逐級慳。慳咗但係冇快到（例如部機慳電模式鎖住 30 格），就還原，唔再白白降畫質
  const steps = [...(LITE ? [.72, .6, .5] : [.68, .56]).map((s) => [() => { post.scale = s; }, ((was) => () => { post.scale = was; })]), [() => { post.ao = false; }, () => () => { post.ao = true; }]]; let at = 0, undo = null, before = 0, locked = false;
  const degrade = (fps) => { if (locked) return fps >= 26; if (undo && fps < before * 1.07) { undo(); locked = true; return true; } if (at >= steps.length) return LITE && fps >= 26; const [go, back] = steps[at++]; undo = back(post.scale); before = fps; go(); return true; };
  // 鏡頭望唔到嘅人唔畫、唔計骨架；遠睇就慳返睫毛、牙同脷
  const fr = new T.Frustum(), vp = new T.Matrix4(), ball = new T.Sphere(new T.Vector3(), 11), tiny = H.map((h) => h.meshes.filter((m) => ['lashes', 'tongue', 'teeth'].includes(m.name)));
  const people = () => { fr.setFromProjectionMatrix(vp.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse)); H.forEach((h, i) => { ball.center.copy(h.p.pos); ball.center.y = 7; h.rig.visible = fr.intersectsSphere(ball); if (!h.rig.visible) return; const D = ball.center.distanceTo(cam.position), near = D < 24; h.lod(D > (h.far ? 25 : 29)); for (const m of tiny[i]) m.visible = near; h.update(); }); };
  // 手機：開場 85% 解像度，連續四秒夠順先升到 100%；之後慢返就降，唔再升
  let good = 0, raised = !LITE; const tune = (fps, dt) => { if (raised || at) return; good = fps > 56 ? good + dt : 0; if (good > 4) { raised = true; post.scale = 1; } };
  const lamps = LITE ? [lights.tv, lights.lamp, lights.pc, lights.bath] : [];
  return { H, post, look, degrade, tune, render(dt, t) {
    swap(); people(); lights.key.intensity = (DEF?.keyHD ?? 1.0) * (DEF?.dim ?? 1); if (DEF?.cast) { look.gi0 ??= look.giM.value; look.giM.value = look.gi0 * (DEF.dim ?? 1); } lights.hemi.intensity = 0; look.giBath.value = lights.bath.intensity > 0 ? 1 : .14; lights.bath.intensity *= .25; if (lights.tv) lights.tv.intensity *= .7;
    lamps.forEach((l, i) => { const k = l.visible ? l.intensity : 0; look.giL.value[i].set(l.position.x, l.position.y, l.position.z, l.distance); look.giC.value[i].set(l.color.r * k, l.color.g * k, l.color.b * k, 6 ** (1.5 - l.decay)); }); post.render(t);
  } };
}
