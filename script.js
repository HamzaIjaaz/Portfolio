/* =========================================================
   Alex Rivera — Portfolio interactions
   ========================================================= */
(() => {
  const $ = (s, c = document) => c.querySelector(s);
  const $$ = (s, c = document) => [...c.querySelectorAll(s)];
  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const finePointer = window.matchMedia("(hover: hover) and (pointer: fine)").matches;
  const lerp = (a, b, t) => a + (b - a) * t;
  const clamp = (v, min, max) => Math.min(max, Math.max(min, v));
  const TZ = "Europe/Lisbon";

  /* ---------- Split headings into masked words ---------- */
  $$(".reveal-text").forEach((el) => {
    let i = 0;
    const out = document.createDocumentFragment();
    const makeWord = (word, wrapperTag) => {
      const rw = document.createElement("span");
      rw.className = "rw";
      const inner = document.createElement("span");
      inner.style.setProperty("--i", i++);
      if (wrapperTag) {
        const w = document.createElement(wrapperTag);
        w.textContent = word;
        inner.appendChild(w);
      } else inner.textContent = word;
      rw.appendChild(inner);
      return rw;
    };
    el.childNodes.forEach((node) => {
      const tag = node.nodeType === 1 ? node.tagName.toLowerCase() : null;
      node.textContent.split(/(\s+)/).forEach((w) => {
        if (!w) return;
        if (/^\s+$/.test(w)) out.appendChild(document.createTextNode(" "));
        else out.appendChild(makeWord(w, tag));
      });
    });
    el.textContent = "";
    el.appendChild(out);
  });

  /* ---------- Reveal on scroll ---------- */
  $$(".reveal").forEach((el) => {
    if (el.dataset.delay) el.style.setProperty("--d", `${el.dataset.delay}ms`);
  });
  $$(".facts, .timeline ol, .contact-list").forEach((group) => {
    $$(".reveal", group).forEach((el, idx) => el.style.setProperty("--d", `${idx * 80}ms`));
  });

  const revealObserver = new IntersectionObserver(
    (entries) => {
      entries.forEach((entry) => {
        if (!entry.isIntersecting) return;
        entry.target.classList.add("is-in");
        $$("[data-count]", entry.target).forEach(runCounter);
        revealObserver.unobserve(entry.target);
      });
    },
    { threshold: 0.15, rootMargin: "0px 0px -8% 0px" }
  );
  $$(".reveal, .reveal-text, .reveal-clip").forEach((el) => revealObserver.observe(el));

  /* ---------- Counters ---------- */
  function runCounter(el) {
    if (el.dataset.done) return;
    el.dataset.done = "1";
    const target = parseFloat(el.dataset.count);
    const decimals = parseInt(el.dataset.decimals || "0", 10);
    const suffix = el.dataset.suffix || "";
    const fmt = (v) => v.toFixed(decimals) + suffix;
    if (reduceMotion) { el.textContent = fmt(target); return; }
    const start = performance.now();
    const tick = (now) => {
      const p = clamp((now - start) / 1800, 0, 1);
      el.textContent = fmt(target * (1 - Math.pow(1 - p, 4)));
      if (p < 1) requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  }

  /* ---------- Hero intro ---------- */
  const heroTitle = $(".hero-title");
  $$(".hero-title .word").forEach((w, idx) => (w.style.transitionDelay = `${150 + idx * 90}ms`));
  requestAnimationFrame(() => requestAnimationFrame(() => heroTitle.classList.add("is-in")));

  /* ---------- Desk scene: code typing on the monitor ---------- */
  const codeEl = $("#code");
  const CODE = [
    [["const ", "k"], ["engineer = {"]],
    [["  "], ["name", "p"], [": "], ['"Alex Rivera"', "s"], [","]],
    [["  "], ["role", "p"], [": "], ['"Full Stack"', "s"], [","]],
    [["  "], ["stack", "p"], [": ["], ['"React"', "s"], [", "], ['"Node"', "s"], [","]],
    [["    "], ['"Postgres"', "s"], [", "], ['"AWS"', "s"], ["],"]],
    [["  "], ["shipping", "p"], [": "], ["true", "c"], [","]],
    [["};"]],
    [["// open to work", "m"]],
  ];
  const totalChars = CODE.reduce((n, line) => n + line.reduce((m, [t]) => m + t.length, 0), 0);
  let typed = reduceMotion ? totalChars : 0;
  let caretOn = true;

  function renderCode() {
    const frag = document.createDocumentFragment();
    let left = typed;
    CODE.forEach((line, li) => {
      if (left <= 0 && li > 0) return;
      if (li > 0) frag.appendChild(document.createTextNode("\n"));
      line.forEach(([text, cls]) => {
        if (left <= 0) return;
        const part = document.createElement("span");
        if (cls) part.className = cls;
        part.textContent = text.slice(0, left);
        left -= text.length;
        frag.appendChild(part);
      });
    });
    const caret = document.createElement("span");
    caret.className = "caret";
    caret.textContent = caretOn ? "▍" : " ";
    frag.appendChild(caret);
    codeEl.replaceChildren(frag);
  }
  renderCode();
  if (!reduceMotion) {
    setTimeout(function typeNext() {
      typed++;
      renderCode();
      if (typed < totalChars) setTimeout(typeNext, 28 + Math.random() * 60);
    }, 900);
  }
  setInterval(() => { caretOn = !caretOn; renderCode(); }, 530);

  /* ---------- Desk scene: the lamp ---------- */
  const hero = $("#hero");
  const cord = $(".cord");
  const lampSpots = $$(".hot");
  const setLamp = (on) => {
    hero.classList.toggle("lights-off", !on);
    if (on && !reduceMotion) {
      hero.classList.remove("flicker");
      void hero.offsetWidth; // restart the animation
      hero.classList.add("flicker");
    }
    lampSpots.forEach((b) => {
      b.setAttribute("aria-pressed", String(on));
      b.setAttribute("aria-label", on ? "Turn the desk lamp off" : "Turn the desk lamp on");
    });
  };
  const toggleLamp = () => setLamp(hero.classList.contains("lights-off"));
  cord.addEventListener("click", () => {
    cord.classList.add("pulled");
    setTimeout(() => { cord.classList.remove("pulled"); toggleLamp(); }, 140);
  });
  $(".hot-lamp").addEventListener("click", toggleLamp);
  /* ---------- Nav: scrolled state, hide on scroll down, active link ---------- */
  const nav = $("#nav");
  const links = $$(".nav-links a");
  let lastY = window.scrollY;

  const sectionObserver = new IntersectionObserver(
    (entries) => {
      entries.forEach((entry) => {
        if (!entry.isIntersecting) return;
        links.forEach((a) => a.classList.toggle("active", a.getAttribute("href") === `#${entry.target.id}`));
      });
    },
    { rootMargin: "-45% 0px -50% 0px" }
  );
  $$("main section[id]").forEach((s) => sectionObserver.observe(s));

  /* ---------- Mobile menu ---------- */
  const menuBtn = $(".menu-btn");
  const mobileMenu = $(".mobile-menu");
  const setMenu = (open) => {
    document.body.classList.toggle("menu-open", open);
    menuBtn.setAttribute("aria-expanded", String(open));
    mobileMenu.setAttribute("aria-hidden", String(!open));
  };
  menuBtn.addEventListener("click", () => setMenu(!document.body.classList.contains("menu-open")));
  $$("a", mobileMenu).forEach((a) => a.addEventListener("click", () => setMenu(false)));
  window.addEventListener("keydown", (e) => e.key === "Escape" && setMenu(false));

  /* ---------- Scroll + pointer driven loop ---------- */
  const progressBar = $(".progress span");
  const marqueeTrack = $(".marquee-track");
  const parallaxEls = $$(".parallax");
  const cases = $$(".case");
  const scene = $(".scene");
  const heroInner = $(".hero-inner");
  const wide = window.matchMedia("(min-width: 901px)");

  let marqueeX = 0;
  let velocity = 0;
  let mouseX = 0, mouseY = 0, px = 0, py = 0;

  window.addEventListener("mousemove", (e) => {
    mouseX = e.clientX / window.innerWidth - 0.5;
    mouseY = e.clientY / window.innerHeight - 0.5;
  }, { passive: true });

  function animate() {
    const y = window.scrollY;
    const vh = window.innerHeight;
    const max = document.documentElement.scrollHeight - vh;

    progressBar.style.transform = `scaleX(${max > 0 ? y / max : 0})`;
    nav.classList.toggle("is-scrolled", y > 20);
    if (!document.body.classList.contains("menu-open")) nav.classList.toggle("is-hidden", y > lastY && y > 400);
    velocity += (y - lastY) * 0.06;
    lastY = y;

    if (!reduceMotion) {
      // hero: the camera pushes into the desk as you scroll away, text lifts and fades
      if (y < vh * 1.3) {
        const p = clamp(y / vh, 0, 1);
        px = lerp(px, mouseX, 0.06);
        py = lerp(py, mouseY, 0.06);
        if (wide.matches) {
          // camera pushes into the desk on scroll, drifts a little with the pointer
          scene.style.transform = `translate3d(${-px * 18}px, ${p * 40 - py * 10}px, 0) scale(${1.03 + p * 0.14})`;
          heroInner.style.transform = `translate3d(0, ${p * 110}px, 0)`;
          heroInner.style.opacity = String(1 - p * 1.1);
        } else {
          scene.style.transform = "";
          heroInner.style.transform = "";
          heroInner.style.opacity = "";
        }
      }

      parallaxEls.forEach((el) => {
        const rect = el.parentElement.getBoundingClientRect();
        const offset = (rect.top + rect.height / 2 - vh / 2) * parseFloat(el.dataset.speed || "0.1");
        el.style.transform = `translate3d(0, ${offset}px, 0) scale(1.08)`;
      });

      velocity *= 0.9;
      const half = marqueeTrack.scrollWidth / 2;
      marqueeX -= 0.6 + Math.abs(velocity);
      if (marqueeX <= -half) marqueeX += half;
      marqueeTrack.style.transform = `translate3d(${marqueeX}px, 0, 0) skewX(${clamp(-velocity * 0.6, -8, 8)}deg)`;
    }

    cases.forEach((c) => {
      const rect = c.getBoundingClientRect();
      const bar = $(".case-progress span", c);
      if (bar) bar.style.transform = `scaleX(${clamp((vh * 0.6 - rect.top) / rect.height, 0, 1)})`;
    });

    requestAnimationFrame(animate);
  }
  requestAnimationFrame(animate);

  /* ---------- Custom cursor ---------- */
  if (finePointer && !reduceMotion) {
    const cursor = $(".cursor");
    let cx = 0, cy = 0, tx = 0, ty = 0;
    window.addEventListener("mousemove", (e) => {
      tx = e.clientX; ty = e.clientY;
      cursor.classList.add("is-visible");
    }, { passive: true });
    document.addEventListener("mouseleave", () => cursor.classList.remove("is-visible"));
    const loop = () => {
      cx = lerp(cx, tx, 0.2);
      cy = lerp(cy, ty, 0.2);
      cursor.style.transform = `translate3d(${cx}px, ${cy}px, 0) translate(-50%, -50%)`;
      requestAnimationFrame(loop);
    };
    loop();
    $$("a, button, .project-visual, .chips label, .tool-cloud span").forEach((el) => {
      el.addEventListener("mouseenter", () => cursor.classList.add("is-hover"));
      el.addEventListener("mouseleave", () => cursor.classList.remove("is-hover"));
    });

    /* magnetic buttons */
    $$(".magnetic").forEach((el) => {
      el.addEventListener("mousemove", (e) => {
        const r = el.getBoundingClientRect();
        el.style.transform = `translate(${(e.clientX - r.left - r.width / 2) * 0.25}px, ${(e.clientY - r.top - r.height / 2) * 0.35}px)`;
      });
      el.addEventListener("mouseleave", () => (el.style.transform = ""));
    });

    /* 3D tilt on project visuals */
    $$(".tilt").forEach((el) => {
      el.addEventListener("mousemove", (e) => {
        const r = el.getBoundingClientRect();
        const tx2 = (e.clientX - r.left) / r.width - 0.5;
        const ty2 = (e.clientY - r.top) / r.height - 0.5;
        el.style.transform = `perspective(1000px) rotateY(${tx2 * 8}deg) rotateX(${-ty2 * 8}deg)`;
      });
      el.addEventListener("mouseleave", () => (el.style.transform = ""));
    });

    /* spotlight on stack cards */
    $$(".stack-card").forEach((card) => {
      card.addEventListener("mousemove", (e) => {
        const r = card.getBoundingClientRect();
        card.style.setProperty("--mx", `${e.clientX - r.left}px`);
        card.style.setProperty("--my", `${e.clientY - r.top}px`);
      });
    });
  }

  /* ---------- Project filters ---------- */
  const filters = $$(".filter");
  filters.forEach((btn) =>
    btn.addEventListener("click", () => {
      const cat = btn.dataset.filter;
      filters.forEach((b) => {
        b.classList.toggle("active", b === btn);
        b.setAttribute("aria-selected", String(b === btn));
      });
      $$(".project").forEach((p) => p.classList.toggle("is-filtered", cat !== "all" && p.dataset.cat !== cat));
    })
  );
  $$(".project-visual").forEach((v) =>
    v.addEventListener("click", () => $("#cases").scrollIntoView({ behavior: reduceMotion ? "auto" : "smooth" }))
  );

  /* ---------- Contact form ---------- */
  const form = $("#contactForm");
  const f = form.elements;
  const status = $(".form-status", form);
  const submitBtn = $("button[type=submit]", form);
  const label = $(".btn-label", submitBtn);
  const emailRe = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

  $$(".field input, .field textarea", form).forEach((input) =>
    input.addEventListener("input", () => input.parentElement.classList.remove("has-error"))
  );

  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    status.className = "form-status";
    status.textContent = "";

    const data = {
      name: f.name.value.trim(),
      email: f.email.value.trim(),
      message: f.message.value.trim(),
      interest: $$("input[name=interest]:checked", form).map((i) => i.value),
      budget: ($("input[name=budget]:checked", form) || {}).value || "",
      company_site: f.company_site.value,
    };

    const errors = [];
    if (!data.name) errors.push("name");
    if (!emailRe.test(data.email)) errors.push("email");
    if (data.message.length < 10) errors.push("message");
    if (errors.length) {
      errors.forEach((n) => f[n].parentElement.classList.add("has-error"));
      status.classList.add("err");
      status.textContent = "Please fill in your name, a valid email and a short message (10+ characters).";
      f[errors[0]].focus();
      return;
    }

    submitBtn.disabled = true;
    label.textContent = "Sending…";
    try {
      const res = await fetch("/api/contact", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(json.error || "Request failed");
      form.reset();
      status.classList.add("ok");
      status.textContent = "Thanks — your message is in. I'll reply within one business day.";
    } catch (err) {
      if (location.protocol === "file:" || err instanceof TypeError) {
        const body = `${data.message}\n\nInterest: ${data.interest.join(", ") || "—"}\nBudget: ${data.budget || "—"}\n\n— ${data.name} (${data.email})`;
        location.href = `mailto:hello@alexrivera.dev?subject=${encodeURIComponent("Project inquiry from " + data.name)}&body=${encodeURIComponent(body)}`;
        status.classList.add("ok");
        status.textContent = "Opening your email app to send the message…";
      } else {
        status.classList.add("err");
        status.textContent = `Something went wrong: ${err.message}. You can also email hello@alexrivera.dev.`;
      }
    } finally {
      submitBtn.disabled = false;
      label.textContent = "Send message";
    }
  });

  /* ---------- Clocks + year ---------- */
  const heroTime = $("#heroTime");
  const localTime = $("#localTime");
  const updateTime = () => {
    const now = new Date();
    heroTime.textContent = new Intl.DateTimeFormat("en-US", { hour: "numeric", minute: "2-digit", timeZone: TZ, timeZoneName: "short" })
      .format(now).replace("AM", "am").replace("PM", "pm");
    localTime.textContent = new Intl.DateTimeFormat("en-GB", { hour: "2-digit", minute: "2-digit", timeZone: TZ, timeZoneName: "short" }).format(now);
  };
  updateTime();
  setInterval(updateTime, 30000);
  $("#year").textContent = new Date().getFullYear();
})();
