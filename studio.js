/* Purposeful, keyboard-operable event selector and a scroll-driven photo sequence. */
(() => {
  const list = document.querySelector('.je-event-list');
  const tabs = [...document.querySelectorAll('[data-event-tab]')];
  const panels = [...document.querySelectorAll('[data-event-panel]')];
  if (!list || tabs.length !== panels.length || !tabs.length) return;
  list.setAttribute('role','tablist');
  const choose = (i, focus = false) => {
    tabs.forEach((tab,j) => {
      tab.setAttribute('aria-selected',String(i === j));
      tab.tabIndex = i === j ? 0 : -1;
      panels[j].hidden = i !== j;
    });
    if (focus) tabs[i].focus();
  };
  tabs.forEach((tab,i) => {
    tab.id = 'choose-' + panels[i].id;
    tab.setAttribute('role','tab');
    panels[i].setAttribute('role','tabpanel');
    panels[i].setAttribute('aria-labelledby',tab.id);
    tab.addEventListener('click',() => choose(i));
    tab.addEventListener('keydown',event => {
      const step = {ArrowLeft:-1,ArrowRight:1}[event.key];
      if (step === undefined && !['Home','End'].includes(event.key)) return;
      event.preventDefault();
      choose(step ? (i + step + tabs.length) % tabs.length : event.key === 'Home' ? 0 : tabs.length - 1,true);
    });
  });
  choose(0);
  list.hidden = false;
})();

(() => {
  const reel = document.querySelector('.je-reel');
  if (!reel) return;
  const panels = [...reel.querySelectorAll('[data-scene-panel]')];
  const buttons = [...reel.querySelectorAll('[data-scene-tab]')];
  const nav = reel.querySelector('.je-scene-nav');
  const track = reel.querySelector('.je-reel-track');
  const frame = reel.querySelector('.je-reel-frame');
  const mode = matchMedia('(min-width:801px) and (min-height:625px) and (prefers-reduced-motion:no-preference)');
  if (!panels.length || panels.length !== buttons.length) return;
  reel.classList.add('has-controls');
  nav.hidden = false;
  let current = 0, manualAt = null, ticking = false;
  const show = (i) => {
    current = i;
    panels.forEach((panel,j) => {
      const isCurrent = i === j;
      panel.hidden = !mode.matches && !isCurrent;
      panel.classList.toggle('is-current',isCurrent);
      panel.setAttribute('aria-hidden',String(!isCurrent));
      buttons[j].setAttribute('aria-pressed',String(isCurrent));
    });
  };
  const update = () => {
    ticking = false;
    if (!mode.matches || (manualAt !== null && Math.abs(scrollY - manualAt) < 36)) return;
    manualAt = null;
    const pos = track.getBoundingClientRect();
    if (pos.bottom < 0 || pos.top > innerHeight) return;
    const pin = parseFloat(getComputedStyle(frame).top) || 0;
    const progress = Math.min(.999,Math.max(0,(pin - pos.top) / Math.max(1,pos.height - frame.offsetHeight)));
    const i = Math.floor(progress * panels.length);
    if (current !== i) show(i);
  };
  const queue = () => {if (!ticking) {ticking = true; requestAnimationFrame(update);}};
  const configure = () => {manualAt = null; reel.classList.toggle('is-pinned',mode.matches);show(current);queue();};
  buttons.forEach((button,i) => button.addEventListener('click',() => {manualAt = scrollY;show(i);}));
  addEventListener('scroll',queue,{passive:true});
  addEventListener('resize',queue,{passive:true});
  mode.addEventListener('change',configure);
  configure();
})();

(() => {
  const dialog = document.querySelector('.je-film-dialog');
  const opener = document.querySelector('[data-play-recap]');
  if (!dialog || !opener || typeof dialog.showModal !== 'function') return;
  const player = dialog.querySelector('video');
  opener.addEventListener('click', (event) => {
    event.preventDefault();
    dialog.showModal();
    dialog.dispatchEvent(new Event('recapchange'));
    player.play().catch(() => {});
  });
  dialog.querySelector('[data-close-recap]').addEventListener('click', () => dialog.close());
  dialog.addEventListener('click', (event) => {if (event.target === dialog) dialog.close();});
  dialog.addEventListener('close', () => {player.pause();opener.focus({preventScroll:true});dialog.dispatchEvent(new Event('recapchange'));});
})();

/* Decorative, silent footage. The still image stays usable if motion is
   disabled, the connection is metered, or the browser refuses autoplay. */
(() => {
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  const connection = navigator.connection;
  const recap = document.querySelector('.je-film-dialog');
  document.querySelectorAll('[data-background-film]').forEach(frame => {
    const video = frame.querySelector('video');
    const button = frame.querySelector('button');
    let visible = false, override = false, disabled = false;
    let userPaused = false, pending = false, attempt = 0;
    const shouldPlay = () => visible && !document.hidden && !recap?.open && !userPaused && !disabled &&
      (override || (!reduce.matches && !connection?.saveData && !/^(slow-)?2g$/.test(connection?.effectiveType || '')));
    const showState = moving => {
      frame.classList.toggle('is-moving', moving);
      const label = moving ? 'Pause background video' : 'Play background video';
      button.setAttribute('aria-label', label);
      button.title = label;
    };
    const sync = () => {
      if (!shouldPlay()) {
        if (pending) { pending = false; attempt++; }
        video.pause();
        showState(false);
        return;
      }
      if (pending || !video.paused) return;
      const current = ++attempt;
      video.muted = true;
      if (!video.getAttribute('src')) video.src = video.dataset.src;
      pending = true;
      video.play().catch(() => { if (current === attempt) showState(false); })
        .finally(() => { if (current === attempt) pending = false; });
    };
    video.addEventListener('playing', () => {
      if (shouldPlay()) { frame.classList.add('has-played'); showState(true); }
      else video.pause();
    });
    video.addEventListener('pause', () => { if (video.paused) showState(false); });
    video.addEventListener('error', () => {
      disabled = true;
      frame.classList.remove('has-played');
      showState(false);
      button.hidden = true;
    });
    button.addEventListener('click', () => {
      if (!video.paused || pending) userPaused = true;
      else { userPaused = false; override = true; visible = true; }
      sync();
    });
    if ('IntersectionObserver' in window) {
      new IntersectionObserver(([entry]) => {
        visible = entry.isIntersecting;
        sync();
      }, {threshold:.01}).observe(frame);
    }
    document.addEventListener('visibilitychange', sync);
    recap?.addEventListener('recapchange', sync);
    reduce.addEventListener('change', () => { override = false; sync(); });
    connection?.addEventListener?.('change', sync);
    button.hidden = false;
  });
})();
