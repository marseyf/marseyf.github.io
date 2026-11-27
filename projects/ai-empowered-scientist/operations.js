(() => {
  const panel = document.querySelector(".routing");
  if (!panel) return;
  const briefs = [
    "Makes a visual concept I can inspect and returns it for approval before the build.",
    "Implements the agreed design or experiment and returns a working version for review.",
    "Opens the result, tests how it looks and behaves, and returns examples of anything that needs a fix.",
    "Reopens the sources and checks whether the comparison supports the claim. I use that review to decide what to do next."
  ];
  const roles = [...panel.querySelectorAll("button")];
  const paths = [...panel.querySelectorAll("[data-path]")];
  const handoff = document.querySelector(".handoff");
  function assign(index) {
    roles.forEach((role,i) => role.setAttribute("aria-pressed", String(i === index)));
    paths.forEach((path,i) => path.classList.toggle("active",i === index));
    handoff.querySelector("strong").textContent = roles[index].textContent;
    handoff.querySelector("span").textContent = briefs[index];
    panel.querySelector(".signal")?.remove();
    const signal = paths[index].cloneNode();
    signal.removeAttribute("data-path");
    signal.setAttribute("class","signal");
    panel.querySelector("svg").append(signal);
  }
  roles.forEach((role,i) => {
    role.disabled = false;
    role.addEventListener("click",() => assign(i));
  });
  const observer = new IntersectionObserver(entries => {
    if (entries.some(entry => entry.isIntersecting)) {
      assign(roles.findIndex(role => role.getAttribute("aria-pressed")==="true"));
      observer.disconnect();
    }
  });
  observer.observe(panel);
})();
