(() => {
  const panel = document.querySelector(".atlas");
  if (!panel) return;
  const plot = panel.querySelector(".plot");
  const inspector = panel.querySelector(".inspector");
  const colors = {applications:"#d08c53", methods:"#e9d8bd", latent:"#9eb5c3", evaluation:"#aa9786"};
  const shortTitles = {
    "space-time":"Space and time", metrics:"Evaluation", ldm:"Latent diffusion", dit:"Diffusion transformers",
    "ldm-paper":"Latent diffusion paper", "dit-paper":"DiT paper", ddpm:"DDPM", compression:"Compression"
  };

  function element(tag, text, className) {
    const item = document.createElement(tag);
    if (text) item.textContent = text;
    if (className) item.className = className;
    return item;
  }
  function source(label, url) {
    const link = element("a",label);
    link.href = url;
    return link;
  }

  function build(data) {
    const nodes = new Map(data.nodes.map(node => [node.id,node]));
    const groupNames = new Map(data.groups.map(group => [group.id,group.label]));
    const canvas = plot.querySelector("canvas");
    const ctx = canvas.getContext("2d");
    const targets = new Map();
    const major = new Set(["cardiodit","voldit","dit","dit-paper","metrics"]);
    let selected = null;
    let trail = data.trails[0];
    let animationStart = 0;
    let frame = 0;
    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
    const teaser = document.querySelector(".route-preview canvas");
    const positions = {voldit:[.16,.78], dit:[.48,.49], cardiodit:[.81,.22], "space-time":[.08,.56], metrics:[.22,.39], "dit-paper":[.66,.08], "ldm-paper":[.71,.83], ldm:[.89,.59], diffusion:[.56,.68], compression:[.46,.88], ddpm:[.29,.17], unet:[.72,.52]};
    for (const node of data.nodes) {
      if (positions[node.id]) [node.x,node.y] = positions[node.id];
    }
    function drawTeaser() {
      const ctx = teaser.getContext("2d");
      if (!ctx) return;
      const {width,height} = teaser.getBoundingClientRect();
      if (!width || !height) return;
      const scale = Math.min(window.devicePixelRatio || 1,2);
      teaser.width = Math.round(width*scale);teaser.height = Math.round(height*scale);
      ctx.scale(scale,scale);
      const points = data.trails[0].ids.map(id => nodes.get(id));
      function edge(a,b,color,weight) {
        ctx.beginPath();ctx.moveTo(a.x*width,a.y*height);ctx.lineTo(b.x*width,b.y*height);
        ctx.strokeStyle=color;ctx.lineWidth=weight;ctx.stroke();
      }
      for (const e of data.edges) edge(nodes.get(e.source),nodes.get(e.target),"#514a44",.55);
      for (let i=1;i<points.length;i++) edge(points[i-1],points[i],"#e4a247",2);
      for (const n of data.nodes) {
        const active=points.includes(n);
        ctx.fillStyle=active?"#efb059":colors[n.group];ctx.beginPath();
        ctx.arc(n.x*width,n.y*height,active?5:3,0,Math.PI*2);ctx.fill();
        if (active) {
          ctx.font="500 12px system-ui";ctx.fillStyle="#fff3e1";ctx.textAlign="center";
          ctx.fillText(n.label,n.x*width,n.y*height-13);
        }
      }
    }

    function neighbors(id) {
      return [...new Set(data.edges.filter(edge => edge.source===id || edge.target===id)
        .map(edge => edge.source===id ? edge.target : edge.source))];
    }
    function draw() {
      if (!ctx) return;
      const {width,height} = plot.getBoundingClientRect();
      if (!width || !height) return;
      const scale = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.round(width*scale);
      canvas.height = Math.round(height*scale);
      ctx.setTransform(scale,0,0,scale,0,0);
      const progress = animationStart && !reducedMotion.matches ? Math.min(1,(performance.now()-animationStart)/560) : 1;
      const drawn = new Set();
      for (const edge of data.edges) {
        const pair = [edge.source,edge.target].sort().join("/");
        if (drawn.has(pair)) continue;
        drawn.add(pair);
        const a = nodes.get(edge.source), b = nodes.get(edge.target);
        const inTrail = trail && trail.ids.includes(a.id) && trail.ids.includes(b.id)
          && Math.abs(trail.ids.indexOf(a.id)-trail.ids.indexOf(b.id))===1;
        const lit = trail ? inTrail : a.id===selected || b.id===selected;
        ctx.strokeStyle = lit && !trail ? "#e4a247" : "rgba(207,191,172,.24)";
        ctx.lineWidth = lit ? 1.3 : .8;
        ctx.beginPath();
        ctx.moveTo(a.x*width,a.y*height);
        ctx.lineTo(b.x*width,b.y*height);
        ctx.stroke();
      }
      if (trail) {
        for (let i=1;i<trail.ids.length;i++) {
          const a=nodes.get(trail.ids[i-1]), b=nodes.get(trail.ids[i]);
          const t=Math.max(0,Math.min(1,progress*(trail.ids.length-1)-(i-1)));
          ctx.beginPath();ctx.moveTo(a.x*width,a.y*height);
          ctx.lineTo((a.x+(b.x-a.x)*t)*width,(a.y+(b.y-a.y)*t)*height);
          ctx.strokeStyle="#edaa49";ctx.lineWidth=2.3;ctx.stroke();
        }
      }
      if (progress<1) {
        cancelAnimationFrame(frame);
        frame=requestAnimationFrame(draw);
      }
    }
    function show() {
      for (const [id,button] of targets) {
        button.setAttribute("aria-pressed",String(id===selected));
        button.dataset.inTrail = String(!!trail && trail.ids.includes(id));
      }
      for (const button of document.querySelectorAll(".trail"))
        button.setAttribute("aria-pressed",String(data.trails[Number(button.dataset.trail)]===trail));
      inspector.replaceChildren();
      if (trail) {
        inspector.append(element("p","Wiki connection","page-kind"),element("h3",trail.question),element("p",trail.answer));
        const links = element("div",null,"source-list");
        for (const ref of trail.sources) links.append(source(ref.label,ref.url));
        inspector.append(links);
      } else {
        const node = nodes.get(selected);
        inspector.append(element("p",node.type+" · "+groupNames.get(node.group),"page-kind"),element("h3",node.label));
        if (node.url) inspector.append(source("Read the paper",node.url));
        const related = neighbors(node.id);
        const noteLinks = element("div",null,"note-links");
        noteLinks.append(element("p","Connected pages"));
        for (const id of related) {
          const btn = element("button",shortTitles[id] || nodes.get(id).label,"text-action");
          btn.type = "button";
          btn.addEventListener("click",() => {pick(id);targets.get(id).focus({preventScroll:true});});
          noteLinks.append(btn);
        }
        inspector.append(noteLinks);
      }
      draw();
    }
    function pick(id) {selected=id;trail=null;show();}
    for (const node of data.nodes) {
      const button = element("button",null,"graph-node");
      button.type = "button";
      button.setAttribute("aria-label",node.label);
      button.title = node.label;
      button.dataset.minor = String(!major.has(node.id));
      button.style.left = node.x*100+"%";
      button.style.top = node.y*100+"%";
      button.style.setProperty("--dot",colors[node.group]);
      button.style.setProperty("--size",(7+neighbors(node.id).length*.65)+"px");
      button.append(element("span",shortTitles[node.id] || node.label));
      button.addEventListener("click",() => pick(node.id));
      targets.set(node.id,button);
      plot.append(button);
    }
    for (const group of data.groups) {
      const label = element("span",group.label);
      label.style.setProperty("--dot",colors[group.id]);
      panel.querySelector(".legend").append(label);
    }
    panel.querySelector(".atlas-count").textContent = data.nodes.length+" pages · "+data.edges.length+" links";
    for (const button of document.querySelectorAll(".trail")) {
      button.hidden = false;
      button.addEventListener("click",() => {
        selected=null;trail=data.trails[Number(button.dataset.trail)];animationStart=performance.now();show();
        targets.get(trail.ids[0]).focus({preventScroll:true});
        plot.scrollIntoView({block:"center",behavior:reducedMotion.matches?"instant":"smooth"});
      });
    }
    panel.hidden = false;
    show();
    new ResizeObserver(draw).observe(plot);
    new ResizeObserver(drawTeaser).observe(teaser);
  }

  fetch("assets/wiki-example.json").then(response => {
    if (!response.ok) throw new Error("Wiki excerpt unavailable");
    return response.json();
  }).then(build).catch(() => {document.querySelector(".atlas-error").hidden=false;});
})();
(() => {
  const button = document.getElementById("copy-prompt");
  const prompt = document.getElementById("starter-prompt");
  if (!button || !prompt) return;
  const status = document.getElementById("copy-status");
  button.hidden = false;
  button.addEventListener("click", async () => {
    try {
      await navigator.clipboard.writeText(prompt.innerText.trim());
      status.textContent = "Copied.";
    } catch {
      const selection = window.getSelection();
      const range = document.createRange();
      range.selectNodeContents(prompt);
      selection.removeAllRanges();
      selection.addRange(range);
      status.textContent = "Prompt selected. Use Copy.";
    }
  });
})();
