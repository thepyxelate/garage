// Builds the shaders for what is in the scene without freezing the page. They are built for the off-screen buffer the
// composer draws into: for the canvas itself they would be different ones, and the right ones would then stop the first frame.
function compileScene(skip = []) {
  const rt = renderer.getRenderTarget(), kids = scene.children;
  scene.children = kids.filter((o) => !skip.includes(o)); renderer.setRenderTarget(composer.renderTarget1);
  try { return renderer.compileAsync(scene, camera); } finally { scene.children = kids; renderer.setRenderTarget(rt); }
}
/* ---- shader warm-up: compile every location and race prop before they are needed ---- */
async function warmup() {
  try {
    for (const id of ['strip', 'coast', 'rain']) if (!ENVS[id]) { ENVS[id] = buildStreet(id); ENVS[id].group.visible = false; }
    ensureRival(RIVAL_BASE); ensureTraffic();
    const extras = [rivalRig, trafficRig.body, trafficRig.dark, trafficRig.tail, flames[0], smoke[0]];
    for (const id of Object.keys(ENVS)) {
      if (race.active || roam.active) return;
      for (const [k, v] of Object.entries(ENVS)) v.group.visible = k === id;
      extras.forEach((o) => { o.visible = true; });
      const keepEnv = scene.environment; scene.environment = ENVS[id].env;
      const shadowWas = ENVS[id].sun.castShadow; ENVS[id].sun.castShadow = qLevel !== 'low';
      const p = compileScene();
      extras.forEach((o) => { o.visible = false; });
      ENVS[id].sun.castShadow = shadowWas;
      for (const [k, v] of Object.entries(ENVS)) v.group.visible = k === loc;
      scene.environment = keepEnv;
      await p;
    }
  } catch (e) { /* warm-up is best effort */ }
  if (!race.active && !roam.active) setLocation(loc);
}
