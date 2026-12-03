document.addEventListener("DOMContentLoaded", () => {
  const root = document.documentElement;
  const scroller = document.scrollingElement ?? root;
  const manual = document.querySelector(".content");
  const story = document.querySelector("#introduccio");
  const brand = document.querySelector(".brand");
  const cover = brand.querySelector("h1");
  const layout = document.querySelector(".layout");
  const card = document.querySelector(".sidebar");
  const chapters = [...manual.querySelectorAll(":scope > section:not(#introduccio)")];
  const map = document.querySelector("#mapa");
  const clues = document.querySelector("#pistes");
  const faq = document.querySelector("#faq");
  const credits = document.querySelector("#credits");
  const nav = document.querySelector(".main-nav");
  const links = [...nav.querySelectorAll("a")];
  const skipLink = document.querySelector(".skip-link");
  const reduce = matchMedia("(prefers-reduced-motion: reduce)");
  const mouse = matchMedia("(hover: hover) and (pointer: fine)");
  const compact = matchMedia("(max-width: 53rem)");
  let timeline;
  let frame = 0;
  let resizeFrame = 0;
  let previousPosition = -1;
  let pointerX = 0;
  let pointerY = 0;
  let renderedPointerX = 0;
  let renderedPointerY = 0;
  let activeLink;
  let measureTimer;
  let navigationFrame = 0;

  function between(value, start, end) {
    return Math.min(1, Math.max(0, (value - start) / (end - start)));
  }

  function ease(value, start, end) {
    const t = between(value, start, end);
    return t * t * (3 - 2 * t);
  }

  function lift(value) {
    return (4 * value * (1 - value)) ** 2;
  }

  function pullPaper(distance, length) {
    if (length === 0) return 0;
    const edge = Math.min(64, length / 4);
    if (distance < edge) {
      const progress = Math.max(0, distance) / edge;
      return edge * progress * progress * (2 - progress);
    }
    if (distance > length - edge) {
      const remaining = Math.max(0, length - distance) / edge;
      return length - edge * remaining * remaining * (2 - remaining);
    }
    return distance;
  }

  function setStyles(element, properties) {
    for (const [name, value] of Object.entries(properties)) {
      const next = String(value);
      if (element.style.getPropertyValue(name) !== next) element.style.setProperty(name, next);
    }
  }

  function readPosition() {
    return between(scroller.scrollTop, 0, timeline.limit) * timeline.end;
  }

  function stopNavigation() {
    if (navigationFrame) {
      cancelAnimationFrame(navigationFrame);
      navigationFrame = 0;
    }
  }

  function seek(position, smooth = false) {
    stopNavigation();
    const target = position / timeline.end * timeline.limit;
    const start = scroller.scrollTop;
    const distance = target - start;
    if (!smooth || Math.abs(distance) < 2) {
      window.scrollTo({ top: target, behavior: "instant" });
      schedule();
      return;
    }

    const duration = Math.min(3400, 420 + Math.abs(distance) * 0.48);
    let started;
    function advance(time) {
      started ??= time;
      const progress = between(time - started, 0, duration);
      window.scrollTo({ top: start + distance * ease(progress, 0, 1), behavior: "instant" });
      drawNow();
      navigationFrame = progress < 1 ? requestAnimationFrame(advance) : 0;
    }
    navigationFrame = requestAnimationFrame(advance);
  }

  function markCurrent(link) {
    if (link === activeLink) return;
    activeLink?.removeAttribute("aria-current");
    link?.setAttribute("aria-current", "location");
    activeLink = link;
  }

  function markHash() {
    const hash = location.hash === "#main" ? "#introduccio" : location.hash;
    markCurrent(links.find((link) => link.hash === hash));
  }

  function render() {
    frame = 0;
    if (!timeline) {
      return;
    }

    const position = readPosition();
    const parallax = mouse.matches ? 1 : 0;
    const nextPointerX = pointerX * parallax;
    const nextPointerY = pointerY * parallax;
    if (nextPointerX !== renderedPointerX || nextPointerY !== renderedPointerY) {
      renderedPointerX = nextPointerX;
      renderedPointerY = nextPointerY;
      setStyles(root, { "--pointer-x": nextPointerX, "--pointer-y": nextPointerY });
    }

    if (position === previousPosition) {
      return;
    }

    previousPosition = position;
    const {
      lidEnd, storyEnd, storyHoldEnd, storyReadEnd, manualStart, manualEnd,
      boardStart, boardLanded, boardPause, boardEnd, manualDone, end,
      storyOverflow, manualLength, mapPull, finalPull, sceneHeight, paperClearance
    } = timeline;
    const opening = between(position, 0, lidEnd);
    const lidLift = ease(opening, 0, 0.54);
    const lidSlide = ease(opening, 0.24, 1);
    const storyAway = ease(position, storyReadEnd, manualStart);
    const storyLift = ease(position, lidEnd, storyEnd);
    const book = between(position, manualStart, manualEnd);
    const bookCarry = between(book, 0, 0.78);
    const bookTravel = ease(bookCarry, 0, 1);
    const board = between(position, boardStart, boardLanded);
    const note = between(position, manualDone, end);
    const bookLift = lift(bookCarry);
    const boardLift = lift(board);
    const cardLift = lift(note);
    const cardTravel = ease(note, 0, 1);
    const fold = ease(board, 0.5, 0.94);
    const caseFrame = 1 - ease(book, 0, 1);
    const boardFocus = ease(board, 0, 0.88) * (1 - ease(position, boardPause, boardEnd));
    layout.classList.toggle("board-open", fold >= 0.5);

    // El mapa és una pausa del mateix recorregut que estira el manual.
    const pull = position < boardStart
      ? pullPaper(position - manualEnd, mapPull)
      : mapPull + pullPaper(position - boardEnd, finalPull - mapPull);
    const paperFrame = bookTravel * (1 - boardFocus);
    const unfurl = ease(book, 0.52, 1);
    // Al posar la fitxa, el manual s'aparta per deixar-la sobre la taula.
    const paperPull = pull + paperClearance * cardTravel;
    const exposed = Math.min(manualLength, Math.max(0, sceneHeight - 24) * unfurl + paperPull);

    setStyles(brand, {
      "--lid-lift": lidLift,
      "--lid-slide": lidSlide,
      "--lid-contact": opening === 0 ? 1 : 0
    });
    setStyles(root, {
      "--camera-case": caseFrame,
      "--camera-paper": paperFrame,
      "--scroll-cue": 1 - lidLift
    });
    setStyles(layout, {
      "--board-lift": boardLift,
      "--board-contact": boardLift === 0 ? 1 : 0,
      "--board-travel": ease(board, 0, 1),
      "--board-fold": fold,
      "--board-flat": ease(fold, 0.8, 1),
      "--board-layer": board >= 0.15 ? (board < 0.96 ? 8 : 6) : 2
    });

    // El dibuix del paper roman a mida real: només es revela el plec que surt.
    setStyles(manual, {
      "--book-travel": bookTravel,
      "--book-lift": bookLift,
      "--roll-contact": bookLift === 0 ? 1 : 0,
      "--book-contact": bookCarry === 1 ? 1 : 0,
      "--roll-opacity": 1 - ease(exposed, manualLength - 28, manualLength),
      "--book-layer": book > 0 ? 7 : 4,
      "--book-show": exposed + "px",
      "--book-pull": paperPull + "px"
    });
    manual.classList.toggle("manual-active", position >= manualStart);
    story.classList.toggle("reading-plane", storyLift === 1);
    story.classList.toggle("story-out", storyAway === 1);
    setStyles(story, {
      "--story-exit": storyAway,
      "--story-lift": storyLift,
      "--story-contact": 1 - storyLift,
      "--story-pull": storyOverflow ? storyOverflow * ease(position, storyHoldEnd, storyReadEnd) + "px" : "0px"
    });
    const trayCovered = lidSlide === 0;
    const storyInert = trayCovered || storyAway === 1;
    if (story.inert !== storyInert) story.inert = storyInert;
    for (const [chapter, offset] of timeline.chapterOffsets) {
      const covered = exposed <= offset;
      if (chapter.inert !== covered) chapter.inert = covered;
    }

    setStyles(card, {
      "--card-travel": cardTravel,
      "--card-lift": cardLift,
      "--card-layer": note >= 0.15 ? 8 : 2,
      "--card-shadow": cardLift === 0 ? 1 : 0
    });
    if (card.inert !== trayCovered) card.inert = trayCovered;
    markCurrent(timeline.indexStops.findLast(({ target }) => target <= position + 1)?.link);
  }

  function drawNow() {
    cancelAnimationFrame(frame);
    render();
  }

  function schedule() {
    if (!frame) {
      frame = requestAnimationFrame(render);
    }
  }

  function measure(keepDestination = false) {
    const navSpace = compact.matches ? Math.ceil(nav.getBoundingClientRect().bottom) : 0;
    root.style.setProperty("--nav-space", navSpace + "px");
    if (!root.classList.contains("unboxing")) {
      return;
    }

    const previous = timeline;
    const position = previous && readPosition();
    const cardHeight = card.offsetHeight;
    const coverWidth = cover.offsetWidth;
    const coverHeight = cover.offsetHeight;
    const cardScale = Math.min(1, coverWidth * 0.43 / card.offsetWidth, coverHeight * 0.74 / cardHeight);
    setStyles(card, { "--card-height": cardHeight + "px", "--card-packed-scale": cardScale });
    const dimensions = getComputedStyle(root);
    const sceneHeight = parseFloat(dimensions.getPropertyValue("--scene-height"))
      || Math.max(128, scroller.clientHeight - navSpace);
    const unit = Math.min(900, Math.max(470, sceneHeight * 1.12));
    const lidEnd = Math.round(unit * 1.2);
    const storyEnd = lidEnd + Math.round(unit * 1.1);
    const storyLength = story.offsetHeight;
    const storyScale = Math.min(1, coverWidth * 0.84 / story.offsetWidth, coverHeight * 0.69 / storyLength);
    setStyles(story, { "--story-height": storyLength + "px", "--story-packed-scale": storyScale });
    const storyOverflow = Math.max(0, storyLength - sceneHeight + 42);
    const storyHoldEnd = storyEnd + Math.round(unit * 0.63);
    const storyReadEnd = storyHoldEnd + storyOverflow;
    const manualStart = storyReadEnd + Math.round(unit * 0.62);
    const manualEnd = manualStart + Math.round(unit * 1.45);
    const chapterOffsets = new Map(chapters.map((chapter) => [chapter, chapter.offsetTop]));
    const mapPull = Math.max(1, chapterOffsets.get(map) - 25);
    const boardStart = manualEnd + mapPull;
    const boardLanded = boardStart + Math.round(unit * 1.23);
    const boardPause = boardLanded + Math.round(unit * 0.35);
    const boardEnd = boardPause + Math.round(unit * 0.5);
    const manualLength = manual.offsetHeight;
    manual.style.setProperty("--manual-height", manualLength + "px");
    const endWindow = parseFloat(dimensions.getPropertyValue("--manual-end-window")) || sceneHeight * 0.72;
    const naturalPull = Math.max(mapPull, manualLength - endWindow);
    const faqOffset = chapterOffsets.get(faq);
    const creditsOffset = chapterOffsets.get(credits);

    // Les últimes dues entrades necessiten espai propi de lectura.
    const faqPull = Math.max(chapterOffsets.get(clues) - 24, faqOffset - sceneHeight * 0.18);
    const finalPull = Math.ceil(Math.max(naturalPull, faqPull + 80, creditsOffset - sceneHeight * 0.42));
    // La fitxa cobreix una mica la vora inferior del manual quan aterra.
    const paperClearance = cardHeight - 20 - (finalPull - (manualLength - endWindow));
    const destinations = new Map([[story, storyEnd]]);
    for (const [chapter, top] of chapterOffsets) {
      const offset = chapter === faq ? faqPull : Math.max(0, top - 25);
      const target = chapter === map ? boardLanded
        : top > chapterOffsets.get(map) ? boardEnd + Math.min(offset, finalPull) - mapPull
        : manualEnd + offset;
      destinations.set(chapter, target);
    }
    const manualDone = boardEnd + finalPull - mapPull;
    const end = manualDone + Math.round(unit * 0.98);
    const indexStops = links.map((link) => ({
      link,
      target: destinations.get(document.getElementById(link.hash.slice(1)))
    }));

    timeline = {
      lidEnd, storyEnd, storyHoldEnd, storyReadEnd, manualStart, manualEnd,
      boardStart, boardLanded, boardPause, boardEnd, manualDone, end,
      storyOverflow, manualLength, mapPull, finalPull, sceneHeight, chapterOffsets, destinations, indexStops, paperClearance, limit: 1
    };

    root.style.setProperty("--track", end + "px");
    story.style.setProperty("--story-overflow", storyOverflow + "px");
    for (const [chapter, offset] of chapterOffsets) {
      chapter.style.setProperty("--paper-offset", offset + "px");
    }
    timeline.limit = Math.max(1, scroller.scrollHeight - scroller.clientHeight);

    previousPosition = -1;
    if (previous && !navigationFrame) {
      const stop = keepDestination && previous.indexStops.find(({ target }) => Math.abs(position - target) < 1);
      if (stop) {
        navigate(stop.link.hash);
      } else if (position >= previous.manualDone - 1) {
        const progress = between(position, previous.manualDone, previous.end);
        seek(manualDone + progress * (end - manualDone));
      }
    }
    schedule();
  }

  function navigate(hash, smooth = false) {
    if (!timeline) return;

    const section = hash === "#main" ? story : document.getElementById(hash.slice(1));
    const target = hash ? timeline.destinations.get(section) : 0;
    if (target !== undefined) seek(target, smooth);
    return section;
  }

  function configure() {
    stopNavigation();
    clearTimeout(measureTimer);
    if (reduce.matches) {
      root.classList.remove("unboxing");
      timeline = undefined;
      markHash();
      for (const piece of [story, ...chapters, card]) {
        piece.inert = false;
      }
      measure();
      if (location.hash) {
        document.getElementById(location.hash.slice(1))?.scrollIntoView();
      }
    } else {
      root.classList.add("unboxing");
      measure();
      if (location.hash) {
        navigate(location.hash);
      }
    }
  }

  for (const link of [skipLink, ...links]) {
    link.addEventListener("click", (event) => {
      if (!timeline || event.button || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) {
        return;
      }
      event.preventDefault();
      if (location.hash !== link.hash) {
        history.pushState(null, "", link.hash);
      }
      const keyboard = event.detail === 0;
      const section = navigate(link.hash, !keyboard && link !== skipLink);
      if (section && (keyboard || link === skipLink) && !(section === map && compact.matches)) {
        drawNow();
        section.tabIndex = -1;
        section.focus({ preventScroll: true });
      }
    });
  }

  window.addEventListener("hashchange", () => {
    if (timeline) navigate(location.hash);
    else markHash();
  });
  window.addEventListener("scroll", schedule, { passive: true });
  window.addEventListener("wheel", stopNavigation, { passive: true });
  window.addEventListener("pointerdown", stopNavigation, { passive: true });
  window.addEventListener("keydown", (event) => {
    if (["ArrowUp", "ArrowDown", "PageUp", "PageDown", "Home", "End", " "].includes(event.key)) {
      stopNavigation();
    }
  });
  window.addEventListener("resize", () => {
    if (resizeFrame) return;
    resizeFrame = requestAnimationFrame(() => {
      resizeFrame = 0;
      measure(true);
    });
  });

  // Mesura quan s'ha assentat l'alçada animada del FAQ.
  new ResizeObserver(() => {
    if (!timeline || manual.offsetHeight === timeline.manualLength) return;
    clearTimeout(measureTimer);
    measureTimer = setTimeout(measure, 80);
  }).observe(manual);

  faq.addEventListener("focusin", (event) => {
    if (!timeline || !event.target.matches("summary:focus-visible")) return;
    const bounds = event.target.getBoundingClientRect();
    const top = compact.matches ? nav.offsetHeight : 0;
    const faqStart = timeline.destinations.get(faq);
    if (bounds.top < top) {
      seek(faqStart);
    } else if (bounds.bottom > scroller.clientHeight) {
      seek(Math.min(timeline.manualDone, Math.max(faqStart, readPosition() + bounds.bottom - scroller.clientHeight + 20)));
    }
  });

  reduce.addEventListener("change", configure);
  mouse.addEventListener("change", schedule);

  window.addEventListener("pointermove", (event) => {
    if (event.pointerType === "mouse" && !(event.buttons & 1) && mouse.matches && timeline) {
      pointerX = event.clientX / innerWidth * 2 - 1;
      pointerY = event.clientY / innerHeight * 2 - 1;
      schedule();
    }
  }, { passive: true });

  root.addEventListener("pointerleave", (event) => {
    if (event.buttons & 1) return;
    pointerX = 0;
    pointerY = 0;
    schedule();
  });

  configure();
});
