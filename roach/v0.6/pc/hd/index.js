// 高畫質層：疊喺原本遊戲上面，玩法、碰撞、計分完全唔掂
import { dress } from './drive.js';
import { loadLook, look, refresh } from './look.js';
import { swapItems } from './items.js';
import { dressBug } from './bug.js';
import { makePost } from './post.js';
export async function install(ctx, note = () => {}) {
  const { crew, gl, scene, cam, lights, tier } = ctx, kin = Object.values(crew); note('光影'); await loadLook(gl); note('人物');
  const H = await Promise.all(kin.map(dress)); note('物件'); const swap = await swapItems(ctx.items); dressBug(ctx.flyG); refresh(scene);
  const post = makePost(gl, scene, cam, tier), sh = lights.key.shadow; sh.mapSize.setScalar(tier > 1 ? 4096 : 2048); sh.map?.dispose(); sh.map = null; sh.radius = 3;
  return { H, post, look, degrade() { if (post.scale > .6) { post.scale = +(post.scale - .12).toFixed(2); return true; } if (post.ao) { post.ao = false; return true; } return false; }, render(dt, t) { swap(); for (const h of H) h.update(); lights.key.intensity = 1.0; lights.hemi.intensity = 0; look.giBath.value = lights.bath.intensity > 0 || cam.position.z < 18.8 && false ? 1 : .14; lights.bath.intensity *= .25; if (lights.tv) lights.tv.intensity *= .7; post.render(t); } };
}
