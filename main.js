(function () {
  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  document.querySelectorAll("[data-open-modal]").forEach(function (el) {
    el.addEventListener("click", function (e) {
      const id = el.getAttribute("data-open-modal");
      const dlg = id && document.getElementById(id);
      if (dlg && typeof dlg.showModal === "function") {
        e.preventDefault();
        dlg.showModal();
      }
    });
  });

  document.querySelectorAll(".modal").forEach(function (dialog) {
    dialog.addEventListener("click", function (e) {
      if (e.target === dialog) {
        dialog.close();
      }
    });
    dialog.querySelectorAll("[data-modal-close]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        dialog.close();
      });
    });
  });

  var intro = document.getElementById("modal-intro");
  if (intro && typeof intro.showModal === "function" && !reducedMotion) {
    var seen = sessionStorage.getItem("fincons_intro_modal");
    if (!seen) {
      window.setTimeout(function () {
        intro.showModal();
        sessionStorage.setItem("fincons_intro_modal", "1");
      }, 900);
    }
  }
})();

/**
 * Адаптация FlowingMenu (React + GSAP) под статический лендинг.
 * Классы с префиксом fm- чтобы не пересекаться с другими блоками.
 */
(function () {
  if (typeof gsap === "undefined") {
    return;
  }

  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
    return;
  }

  if (!window.matchMedia("(hover: hover)").matches) {
    return;
  }

  var animationDefaults = { duration: 0.6, ease: "expo.inOut" };

  function distMetric(x, y, x2, y2) {
    var xDiff = x - x2;
    var yDiff = y - y2;
    return xDiff * xDiff + yDiff * yDiff;
  }

  function findClosestEdge(mouseX, mouseY, width, height) {
    var topEdgeDist = distMetric(mouseX, mouseY, width / 2, 0);
    var bottomEdgeDist = distMetric(mouseX, mouseY, width / 2, height);
    return topEdgeDist < bottomEdgeDist ? "top" : "bottom";
  }

  function buildInner(text, repetitions) {
    var inner = document.createElement("div");
    inner.className = "fm-marquee__inner";
    for (var i = 0; i < repetitions; i++) {
      var part = document.createElement("div");
      part.className = "fm-marquee__part";
      var sp = document.createElement("span");
      sp.textContent = text;
      var img = document.createElement("div");
      img.className = "fm-marquee__img";
      part.appendChild(sp);
      part.appendChild(img);
      inner.appendChild(part);
    }
    return inner;
  }

  function setupMarqueeTween(innerEl, speed, animationRef) {
    if (!innerEl) {
      return;
    }
    var part = innerEl.querySelector(".fm-marquee__part");
    if (!part) {
      return;
    }
    var contentWidth = part.offsetWidth;
    if (contentWidth === 0) {
      return;
    }
    gsap.set(innerEl, { x: 0 });
    if (animationRef.tween) {
      animationRef.tween.kill();
    }
    animationRef.tween = gsap.to(innerEl, {
      x: -contentWidth,
      duration: speed,
      ease: "none",
      repeat: -1,
    });
  }

  function enhanceListItem(li, text, speed) {
    var animationRef = { tween: null };
    var itemRef = document.createElement("div");
    itemRef.className = "fm-item";

    var link = document.createElement("span");
    link.className = "fm-item__link";
    link.textContent = text;

    var marquee = document.createElement("div");
    marquee.className = "fm-marquee";
    marquee.setAttribute("aria-hidden", "true");

    var innerWrap = document.createElement("div");
    innerWrap.className = "fm-marquee__inner-wrap";

    var repetitions = 4;
    var innerHolder = { el: buildInner(text, repetitions) };
    innerWrap.appendChild(innerHolder.el);
    marquee.appendChild(innerWrap);

    itemRef.appendChild(link);
    itemRef.appendChild(marquee);

    li.textContent = "";
    li.appendChild(itemRef);

    function recalcRepetitions() {
      var innerEl = innerHolder.el;
      if (!innerEl) {
        return;
      }
      var part = innerEl.querySelector(".fm-marquee__part");
      if (!part) {
        return;
      }
      var contentWidth = part.offsetWidth;
      var vw = window.innerWidth;
      var needed = Math.ceil(vw / Math.max(contentWidth, 1)) + 3;
      var next = Math.max(4, needed);
      if (next !== repetitions) {
        repetitions = next;
        var fresh = buildInner(text, repetitions);
        innerWrap.replaceChild(fresh, innerEl);
        innerHolder.el = fresh;
        innerEl = fresh;
      }
      window.setTimeout(function () {
        setupMarqueeTween(innerHolder.el, speed, animationRef);
      }, 50);
    }

    function onEnter(ev) {
      var innerEl = innerHolder.el;
      if (!itemRef || !marquee || !innerEl) {
        return;
      }
      var rect = itemRef.getBoundingClientRect();
      var x = ev.clientX - rect.left;
      var y = ev.clientY - rect.top;
      var edge = findClosestEdge(x, y, rect.width, rect.height);

      gsap
        .timeline({ defaults: animationDefaults })
        .set(marquee, { y: edge === "top" ? "-101%" : "101%" }, 0)
        .set(innerEl, { y: edge === "top" ? "101%" : "-101%" }, 0)
        .to([marquee, innerEl], { y: "0%" }, 0);
    }

    function onLeave(ev) {
      var innerEl = innerHolder.el;
      if (!itemRef || !marquee || !innerEl) {
        return;
      }
      var rect = itemRef.getBoundingClientRect();
      var x = ev.clientX - rect.left;
      var y = ev.clientY - rect.top;
      var edge = findClosestEdge(x, y, rect.width, rect.height);

      gsap
        .timeline({ defaults: animationDefaults })
        .to(marquee, { y: edge === "top" ? "-101%" : "101%" }, 0)
        .to(innerEl, { y: edge === "top" ? "101%" : "-101%" }, 0);
    }

    itemRef.addEventListener("mouseenter", onEnter);
    itemRef.addEventListener("mouseleave", onLeave);

    recalcRepetitions();

    return {
      destroy: function () {
        if (animationRef.tween) {
          animationRef.tween.kill();
        }
        itemRef.removeEventListener("mouseenter", onEnter);
        itemRef.removeEventListener("mouseleave", onLeave);
      },
      recalc: recalcRepetitions,
    };
  }

  var resizeTimer;
  var instances = [];

  function enhanceList(ul) {
    if (ul.classList.contains("flowing-list--enhanced")) {
      return;
    }
    ul.classList.add("flowing-list--enhanced");

    var speed = parseFloat(ul.getAttribute("data-flowing-speed") || "15", 10);
    if (isNaN(speed) || speed < 4) {
      speed = 15;
    }

    var lis = Array.prototype.slice.call(ul.querySelectorAll(":scope > li"));
    lis.forEach(function (li) {
      var text = li.textContent.replace(/\s+/g, " ").trim();
      if (!text) {
        return;
      }
      var inst = enhanceListItem(li, text, speed);
      if (inst) {
        instances.push(inst);
      }
    });
  }

  function onResize() {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(function () {
      instances.forEach(function (i) {
        if (i.recalc) {
          i.recalc();
        }
      });
    }, 150);
  }

  document.querySelectorAll("ul.flowing-list, ol.flowing-list").forEach(enhanceList);
  window.addEventListener("resize", onResize);
})();
