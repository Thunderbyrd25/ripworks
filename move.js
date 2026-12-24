// Ripworks moved from thunderbyrd25.github.io/ripworks to ripworks.app. Browsers keep saves per address, so the old
// address hands its save over once: gzipped into the part of the link after #, which browsers never send to a server,
// and the new address stores it before the game starts. Runs before ui.js.
(() => {
  const HOME = 'https://ripworks.app/', KEY = 'ripworks-save', MAX = 1.5e6; // longest link we trust every browser with
  const b64 = u8 => { let s = ''; for (let i = 0; i < u8.length; i += 0x8000) s += String.fromCharCode.apply(null, u8.subarray(i, i + 0x8000)); return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); };
  const unb64 = t => Uint8Array.from(atob(t.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));
  const pipe = (data, s) => new Response(new Blob([data]).stream().pipeThrough(s)).arrayBuffer();
  const ok = d => d && [1, 2, 3].includes(d.v) && d.own != null;

  if (/(^|\.)github\.io$/.test(location.hostname)) { // the old address: hand over and go
    window.RIP_MOVING = true; let raw = null; try { raw = localStorage.getItem(KEY); } catch {}
    const go = h => location.replace(HOME + h);
    const by = raw => { // too big for a link (or no gzip in this browser): offer the save as a file instead
      const u = URL.createObjectURL(new Blob([raw], { type: 'text/plain' }));
      document.body.innerHTML = `<main style="max-width:34em;margin:12vh auto;padding:0 20px;font:17px/1.5 system-ui,sans-serif"><h1>Ripworks has moved to ripworks.app</h1><p>Your save is too big to carry over by itself. Download it, then open ripworks.app and choose Settings, Load save file.</p><p><a download="ripworks-save.txt" href="${u}" style="font-weight:700">Download my save</a> &nbsp; <a href="${HOME}">Go to ripworks.app</a></p></main>`;
    };
    if (!raw) return go('');
    if (typeof CompressionStream !== 'function') return by(raw);
    pipe(raw, new CompressionStream('gzip')).then(z => { const t = b64(new Uint8Array(z)); if (t.length > MAX) by(raw); else go('#move=' + t); }).catch(() => by(raw));
    return;
  }

  if (location.hash.startsWith('#move=')) { // the new address: keep the save unless this browser already has a newer one here
    const t = location.hash.slice(6); history.replaceState(null, '', location.pathname + location.search);
    window.RIP_MOVE_IN = (async () => {
      try {
        const txt = new TextDecoder().decode(await pipe(unb64(t), new DecompressionStream('gzip'))), d = JSON.parse(txt); if (!ok(d)) return;
        let cur = null; try { cur = JSON.parse(localStorage.getItem(KEY)); } catch {} if (ok(cur) && (cur.at || 0) >= (d.at || 0)) return;
        localStorage.setItem(KEY, txt); window.RIP_MOVED = true;
      } catch {} // a broken link only means starting fresh; the old address still has the save
    })();
  }
})();
