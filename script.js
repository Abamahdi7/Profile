(() => {
  'use strict';
  const root = document.documentElement;
  const german = new Map((window.PORTFOLIO_TRANSLATIONS || []).map(([de, en]) => [en, de]));
  const storage = {
    get(key) { try { return localStorage.getItem(key); } catch { return null; } },
    set(key, value) { try { localStorage.setItem(key, value); } catch { /* Preferences are optional. */ } }
  };
  const languageButtons = [...document.querySelectorAll('[data-language]')];
  const themeButton = document.querySelector('.theme-toggle');
  const colorScheme = matchMedia('(prefers-color-scheme: dark)');
  let language = 'en';
  let refreshNavigation = () => {};
  let refreshCreativeMotion = () => {};
  let refreshToolkitMotion = () => {};
  let explicitTheme = ['light', 'dark'].includes(storage.get('adam-theme'));

  // Retain node references so translating never replaces icons, links or focus.
  const textNodes = [];
  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  while (walker.nextNode()) {
    const node = walker.currentNode;
    if (node.parentElement.closest('script, style, .icon-library')) continue;
    const text = node.nodeValue.trim();
    if (german.has(text)) textNodes.push({ node, original: node.nodeValue, text });
  }
  const attributes = [];
  for (const element of document.querySelectorAll('[aria-label], [alt], meta[content]')) {
    for (const name of ['aria-label', 'alt', 'content']) {
      const value = element.getAttribute(name);
      if (german.has(value)) attributes.push({ element, name, value });
    }
  }
  const translate = text => language === 'de' ? (german.get(text) || text) : text;
  function updateThemeLabel() {
    const dark = root.dataset.theme === 'dark';
    themeButton.setAttribute('aria-pressed', String(dark));
    themeButton.setAttribute('aria-label', translate(dark ? 'Switch to light mode' : 'Switch to dark mode'));
  }
  function setLanguage(nextLanguage, persist = false) {
    language = nextLanguage === 'de' ? 'de' : 'en';
    root.lang = language;
    for (const { node, original, text } of textNodes) node.nodeValue = original.replace(text, translate(text));
    for (const { element, name, value } of attributes) element.setAttribute(name, translate(value));
    if (document.querySelector('.profile-window-wrap')?.dataset.windowState === 'minimized') document.querySelector('.window-minimize').setAttribute('aria-label', translate('Restore profile window'));
    document.title = language === 'en' ? 'Adam Abamahdi | Computer science · Software · Processes' : 'Adam Abamahdi | Informatik · Software · Prozesse';
    for (const button of languageButtons) button.setAttribute('aria-pressed', String(button.dataset.language === language));
    document.querySelector('.language-switch').setAttribute('aria-label', language === 'de' ? 'Sprache der Website' : 'Website language');
    updateThemeLabel();
    queueMicrotask(() => { refreshNavigation(); refreshCreativeMotion(); refreshToolkitMotion(); });
    if (persist) storage.set('adam-language', language);
  }
  function setTheme(theme, persist = false) {
    root.dataset.theme = theme === 'dark' ? 'dark' : 'light';
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', theme === 'dark' ? '#141516' : '#f7f6f2');
    updateThemeLabel();
    if (persist) { explicitTheme = true; storage.set('adam-theme', root.dataset.theme); }
  }
  document.querySelector('.language-switch').hidden = false;
  themeButton.hidden = false;
  for (const button of languageButtons) button.addEventListener('click', () => setLanguage(button.dataset.language, true));
  themeButton.addEventListener('click', () => setTheme(root.dataset.theme === 'dark' ? 'light' : 'dark', true));
  colorScheme.addEventListener('change', event => { if (!explicitTheme) setTheme(event.matches ? 'dark' : 'light'); });
  setLanguage(storage.get('adam-language'));
  setTheme(explicitTheme ? storage.get('adam-theme') : (colorScheme.matches ? 'dark' : 'light'));

  const menu = document.querySelector('.menu-toggle');
  const navigation = document.querySelector('#navigation');
  root.classList.add('js-enabled');
  menu.hidden = false;
  const mobile = matchMedia('(max-width: 800px)');
  function closeMenu(restoreFocus = false) {
    menu.setAttribute('aria-expanded', 'false');
    navigation.classList.remove('is-open');
    if (restoreFocus) menu.focus();
  }
  menu.addEventListener('click', () => {
    const expanded = menu.getAttribute('aria-expanded') === 'true';
    menu.setAttribute('aria-expanded', String(!expanded));
    navigation.classList.toggle('is-open', !expanded);
    refreshNavigation();
  });
  navigation.addEventListener('click', event => { if (event.target.closest('a')) closeMenu(); });
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape' && menu.getAttribute('aria-expanded') === 'true') closeMenu(true);
  });
  document.addEventListener('click', event => { if (!event.target.closest('.header-inner')) closeMenu(); });
  mobile.addEventListener('change', () => closeMenu());
  // Brackets move between real links on hover, focus and section changes.
  const links = [...navigation.querySelectorAll('a[href^="#"]')];
  let previewLink = null;
  let navigationFrame = 0;
  refreshNavigation = () => {
    if (navigationFrame) cancelAnimationFrame(navigationFrame);
    navigationFrame = requestAnimationFrame(() => {
      navigationFrame = 0;
      const focused = links.find(link => link === document.activeElement);
      const link = previewLink || focused || links.find(link => link.hasAttribute('aria-current')) || links[0];
      const bounds = link.getBoundingClientRect();
      if (!bounds.width) { navigation.classList.remove('is-ready'); return; }
      navigation.style.setProperty('--nav-x', `${link.offsetLeft}px`);
      navigation.style.setProperty('--nav-y', `${link.offsetTop}px`);
      navigation.style.setProperty('--nav-width', `${bounds.width}px`);
      navigation.style.setProperty('--nav-height', `${bounds.height}px`);
      navigation.classList.add('is-ready');
    });
  };
  navigation.addEventListener('pointerover', event => {
    const link = event.target.closest('a');
    if (link) { previewLink = link; refreshNavigation(); }
  });
  navigation.addEventListener('pointerleave', () => { previewLink = null; refreshNavigation(); });
  navigation.addEventListener('focusin', refreshNavigation);
  navigation.addEventListener('focusout', () => queueMicrotask(() => refreshNavigation()));
  addEventListener('resize', refreshNavigation, { passive: true });
  document.fonts.ready.then(() => refreshNavigation());
  refreshNavigation();
  if ('IntersectionObserver' in window) {
    const observer = new IntersectionObserver(entries => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        for (const link of links) {
          if (link.hash === `#${entry.target.id}`) link.setAttribute('aria-current', 'location');
          else link.removeAttribute('aria-current');
        }
        refreshNavigation();
      }
    }, { rootMargin: '-18% 0px -60% 0px', threshold: 0 });
    for (const link of links) {
      const section = document.querySelector(link.hash);
      if (section) observer.observe(section);
    }
  }

  // One scheduled frame per update; no perpetual animation loop.
  let scrollFrame = 0;
  function updateScroll() {
    const maxScroll = root.scrollHeight - innerHeight;
    root.style.setProperty('--scroll-progress', maxScroll > 0 ? Math.min(1, scrollY / maxScroll) : 0);
    document.querySelector('.site-header').classList.toggle('is-scrolled', scrollY > 16);
    scrollFrame = 0;
  }
  function scheduleScroll() { if (!scrollFrame) scrollFrame = requestAnimationFrame(updateScroll); }
  addEventListener('scroll', scheduleScroll, { passive: true });
  addEventListener('resize', scheduleScroll, { passive: true });
  document.addEventListener('toggle', scheduleScroll, true);
  updateScroll();


  // A self-contained motion study; pause off screen and respect motion preferences.
  const studio = document.querySelector('.studio-panel');
  const motionButton = studio?.querySelector('.creative-motion-toggle');
  if (studio && motionButton) {
    const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
    let motionWanted = storage.get('adam-creative-motion') !== 'off';
    let explicitCreativeMotion = storage.get('adam-creative-motion') === 'on';
    let inView = false;
    refreshCreativeMotion = () => {
      const enabled = motionWanted && (!reducedMotion.matches || explicitCreativeMotion);
      studio.classList.toggle('is-playing', enabled);
      studio.classList.toggle('is-visible', inView && !document.hidden);
      motionButton.disabled = false;
      studio.classList.toggle('motion-opt-in', explicitCreativeMotion && motionWanted);
      motionButton.setAttribute('aria-pressed', String(enabled));
      motionButton.setAttribute('aria-label', translate(enabled ? 'Pause motion' : 'Play motion'));
    };
    motionButton.hidden = false;
    motionButton.addEventListener('click', () => {
      const enabled = motionWanted && (!reducedMotion.matches || explicitCreativeMotion);
      motionWanted = !enabled;
      explicitCreativeMotion = motionWanted;
      storage.set('adam-creative-motion', motionWanted ? 'on' : 'off');
      refreshCreativeMotion();
    });
    reducedMotion.addEventListener('change', refreshCreativeMotion);
    document.addEventListener('visibilitychange', refreshCreativeMotion);
    if ('IntersectionObserver' in window) {
      const studioObserver = new IntersectionObserver(entries => {
        inView = entries[0].isIntersecting;
        refreshCreativeMotion();
      }, { threshold: 0.15 });
      studioObserver.observe(studio);
    } else inView = true;
    refreshCreativeMotion();
  }

  // Float the skills only while visible, with a separate pause control.
  const toolkit = document.querySelector('.toolkit-groups');
  const floatButton = document.querySelector('.toolkit-motion-toggle');
  if (toolkit && floatButton) {
    const reduce = matchMedia('(prefers-reduced-motion: reduce)');
    let floatingWanted = storage.get('adam-skill-motion') !== 'off';
    let explicitSkillMotion = storage.get('adam-skill-motion') === 'on';
    refreshToolkitMotion = () => {
      const enabled = floatingWanted && (!reduce.matches || explicitSkillMotion);
      toolkit.classList.toggle('float-enabled', enabled);
      toolkit.classList.toggle('is-window-visible', !document.hidden);
      floatButton.disabled = false;
      toolkit.classList.toggle('motion-opt-in', explicitSkillMotion && floatingWanted);
      floatButton.setAttribute('aria-pressed', String(enabled));
      floatButton.setAttribute('aria-label', translate(enabled ? 'Pause skill floating' : 'Play skill floating'));
    };
    floatButton.hidden = false;
    floatButton.addEventListener('click', () => {
      const enabled = floatingWanted && (!reduce.matches || explicitSkillMotion);
      floatingWanted = !enabled;
      explicitSkillMotion = floatingWanted;
      storage.set('adam-skill-motion', floatingWanted ? 'on' : 'off');
      refreshToolkitMotion();
    });
    reduce.addEventListener('change', refreshToolkitMotion);
    document.addEventListener('visibilitychange', refreshToolkitMotion);
    const items = [...toolkit.querySelectorAll('.skill-items li')];
    if ('IntersectionObserver' in window) {
      const floatObserver = new IntersectionObserver(entries => {
        for (const entry of entries) entry.target.classList.toggle('is-visible', entry.isIntersecting);
      });
      items.forEach(item => floatObserver.observe(item));
    } else items.forEach(item => item.classList.add('is-visible'));
    refreshToolkitMotion();
  }
  // Tap or keyboard activation pins a language card's reverse side.
  document.querySelectorAll('.language-card').forEach(card => {
    card.addEventListener('click', () => {
      card.setAttribute('aria-pressed', String(card.getAttribute('aria-pressed') !== 'true'));
    });
  });
  const profileWindow = document.querySelector('.profile-window-wrap');
  if (profileWindow) {
    const body = profileWindow.querySelector('.window-body');
    const reopen = profileWindow.querySelector('.profile-reopen');
    const minimize = profileWindow.querySelector('.window-minimize');
    const setState = state => {
      profileWindow.dataset.windowState = state;
      const visible = state === 'open';
      body.inert = !visible;
      minimize.setAttribute('aria-expanded', String(visible));
      minimize.setAttribute('aria-label', translate(state === 'minimized' ? 'Restore profile window' : 'Minimize profile window'));
      reopen.hidden = state !== 'closed';
      if (state === 'closed') reopen.focus();
    };
    minimize.addEventListener('click', () => setState(profileWindow.dataset.windowState === 'minimized' ? 'open' : 'minimized'));
    profileWindow.querySelector('.window-restore').addEventListener('click', () => setState('open'));
    profileWindow.querySelector('.window-close').addEventListener('click', () => setState('closed'));
    reopen.addEventListener('click', () => { setState('open'); minimize.focus(); });
  }
})();
