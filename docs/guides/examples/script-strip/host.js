(function () {
  "use strict";

  const el = document.getElementById("strip");
  const band = el.parentElement;
  const fold = document.getElementById("fold");
  const next = document.getElementById("next");
  const note = document.getElementById("note");
  let ids = [];
  let from = 0;

  function say(text) {
    note.textContent = text;
  }

  // The host does the fetching (as in the script form). The strip never makes a request.
  async function loadData(jsonUrl) {
    const meta = await (await fetch(jsonUrl)).json();
    const file = meta?.vectors?.file;
    if (typeof file !== "string" || !/^[A-Za-z0-9][A-Za-z0-9._-]*$/.test(file)) return { ...meta };
    const block = await (await fetch(new URL(file, new URL(jsonUrl, location.href)))).arrayBuffer();
    return { ...meta, vectors: { ...meta.vectors, data: block } };
  }

  // Dots only: no text, no control, no motion. The provenance is the page's to show elsewhere.
  const strip = EmbeddingsTumbler.mountStrip(el, { seed: 7 });

  function highlightNext() {
    const chosen = ids.slice(from, from + 5);
    from = (from + 5) % Math.max(1, ids.length);
    const lit = strip.highlight(chosen);
    say("Showing " + strip.info().count + " points, " + lit + " highlighted.");
  }

  fold.addEventListener("click", function () {
    const folded = band.classList.toggle("folded");
    fold.setAttribute("aria-expanded", folded ? "false" : "true");
    fold.setAttribute("aria-label", folded ? "Expand" : "Collapse");
  });
  next.addEventListener("click", highlightNext);

  loadData("space.json")
    .then(function (data) {
      const result = strip.update(data);
      if (!result.ok) {
        say("The strip refused the data (" + result.code + "): " + result.message);
        return;
      }
      ids = data.points.map(function (p) {
        return p.id;
      });
      // One value per point: here its place in the file, oldest first. The strip colours
      // the lowest value cool and the highest warm; what the value means is the page's to say.
      // A Map, so any id works as a key (an id such as "__proto__" included).
      const order = new Map();
      ids.forEach(function (id, i) {
        order.set(id, i);
      });
      strip.tone(order);
      highlightNext();
    })
    .catch(function (error) {
      say("Could not load the data: " + error.message);
    });
})();
