(() => {
  const openBtn = document.getElementById('developerShowcaseBtn');
  const overlay = document.getElementById('developerShowcaseOverlay');
  const closeBtn = document.getElementById('developerShowcaseClose');
  const form = document.getElementById('developerContactForm');
  const sendBtn = document.getElementById('developerSendBtn');
  const status = document.getElementById('developerFormStatus');
  const turnstileMount = document.getElementById('developerTurnstile');
  const formStage = document.getElementById('developerFormStage');
  const successPanel = document.getElementById('developerSuccessPanel');
  if (!openBtn || !overlay || !closeBtn) return;

  const panel = overlay.querySelector('.developer-panel');
  const developerCards = overlay.querySelector('.developer-cards');

  // Replace the legacy hard-coded public cards with the sanitized database showcase feed.
  // Developer Provided: the Admin "Provided by Developer" relationship is
  // the single source of truth for this rail. Join those relationships to the
  // already-loaded game records; no game/company IDs are hard-coded here.
  const providedRows = Array.isArray(window.PUBLIC_DEVELOPER_PROVIDED_GAMES)
    ? window.PUBLIC_DEVELOPER_PROVIDED_GAMES.slice()
    : [];
  const gamesById = new Map(
    (Array.isArray(window.RAW) ? window.RAW : [])
      .map(game => [Number(game?.id), game])
      .filter(([id]) => Number.isInteger(id))
  );

  if (developerCards) {
    const showcaseRows = Array.isArray(window.PUBLIC_DEVELOPER_SHOWCASE) ? window.PUBLIC_DEVELOPER_SHOWCASE : [];
    const profileByCompany = new Map();
    for (const row of showcaseRows) {
      const name = String(row?.public_display_name || '').trim().toLowerCase();
      if (name && !profileByCompany.has(name)) profileByCompany.set(name, row);
    }
    const companyOrder = company => {
      const profile = profileByCompany.get(String(company || '').trim().toLowerCase());
      const value = Number(profile?.public_display_order);
      return Number.isFinite(value) ? value : Number.MAX_SAFE_INTEGER;
    };
    const settings = window.PUBLIC_DEVELOPER_RAIL_SETTINGS || { sort: 'RECENT', limit: null };
    const mode = String(settings.sort || 'RECENT').toUpperCase();
    let rows = providedRows
      .map(relation => ({ relation, game: gamesById.get(Number(relation?.game_id)) }))
      .filter(({ relation, game }) => game && String(relation?.provided_by || '').trim());

    rows.sort((a, b) => {
      const aCompany = String(a.relation.provided_by || '').trim();
      const bCompany = String(b.relation.provided_by || '').trim();
      if (mode === 'GAME_NAME') {
        return String(a.game.n || '').localeCompare(String(b.game.n || ''), undefined, { sensitivity: 'base' });
      }
      if (mode === 'DEVELOPER') {
        const orderDiff = companyOrder(aCompany) - companyOrder(bCompany);
        if (orderDiff) return orderDiff;
        const companyDiff = aCompany.localeCompare(bCompany, undefined, { sensitivity: 'base' });
        if (companyDiff) return companyDiff;
        return String(a.game.n || '').localeCompare(String(b.game.n || ''), undefined, { sensitivity: 'base' });
      }
      const aDate = Date.parse(String(a.relation.provided_at || ''));
      const bDate = Date.parse(String(b.relation.provided_at || ''));
      const aTime = Number.isFinite(aDate) ? aDate : -Infinity;
      const bTime = Number.isFinite(bDate) ? bDate : -Infinity;
      if (bTime !== aTime) return bTime - aTime;
      return String(a.game.n || '').localeCompare(String(b.game.n || ''), undefined, { sensitivity: 'base' });
    });

    const limit = Number(settings.limit);
    if (Number.isInteger(limit) && limit > 0) rows = rows.slice(0, limit);
    const fragment = document.createDocumentFragment();
    for (const { relation, game } of rows) {
      const videoId = String(game.v || '').trim();
      const playlistId = String(game.pl || '').trim();
      if (!videoId && !playlistId) continue;

      const title = String(game.n || '').trim();
      const company = String(relation.provided_by || '').trim();
      const href = String(game.u || '').trim()
        || (playlistId
          ? `https://www.youtube.com/playlist?list=${encodeURIComponent(playlistId)}`
          : `https://youtu.be/${encodeURIComponent(videoId)}`);

      const card = document.createElement('a');
      card.className = 'developer-card';
      card.href = href;
      if (playlistId) {
        card.dataset.playlistId = playlistId;
        card.dataset.playlistTitle = title;
      } else {
        card.dataset.videoId = videoId;
        card.dataset.videoTitle = title;
      }

      const thumbWrap = document.createElement('div');
      thumbWrap.className = 'developer-card-thumb';
      const img = document.createElement('img');
      if (videoId) img.src = `https://i.ytimg.com/vi/${encodeURIComponent(videoId)}/hqdefault.jpg`;
      img.alt = `${title} walkthrough thumbnail`;
      thumbWrap.appendChild(img);

      const top = document.createElement('div');
      top.className = 'developer-card-top';
      const strong = document.createElement('strong');
      strong.textContent = title;
      const studio = document.createElement('span');
      studio.textContent = company;
      top.append(strong, studio);

      const meta = document.createElement('div');
      meta.className = 'developer-card-meta';
      // Trophy Points: use the same metric precedence as Game Guides.
      const gs = String(game.g ?? '').trim();
      const hasTP = Number.isInteger(game.tp) && game.tp >= 0;
      const ct = String(game.completion_type ?? '').trim();
      const appendMeta = (parent, value, className = '') => {
        const span = document.createElement('span');
        if (className) span.className = className;
        span.textContent = value;
        parent.appendChild(span);
      };
      const points = gs && hasTP ? document.createElement('div') : meta;
      if (points !== meta) {
        points.className = 'developer-points-stack';
        meta.appendChild(points);
      }
      if (gs) appendMeta(points, gs);
      if (hasTP) appendMeta(points, `${game.tp.toLocaleString('en-US')} TP`, 'developer-tp-badge');
      if (!gs && !hasTP && ct) appendMeta(meta, ct, 'developer-ct-badge');
      const time = String(game.t ?? '').trim();
      if (time) appendMeta(meta, time);

      const qualityCode = String(game.q || '').trim().toLowerCase();
      const managedQuality = window.QUALITY_BADGES?.[qualityCode];
      if (managedQuality?.imageUrl) {
        const qualitySpan = document.createElement('span');
        qualitySpan.className = 'developer-card-quality';
        const qualityImg = document.createElement('img');
        const qualityLabel = managedQuality.displayName || managedQuality.code || game.q;
        qualityImg.className = 'quality-badge';
        qualityImg.src = managedQuality.imageUrl;
        qualityImg.alt = String(qualityLabel || '');
        qualityImg.title = String(qualityLabel || '');
        qualitySpan.appendChild(qualityImg);
        thumbWrap.appendChild(qualitySpan);
      }

      const link = document.createElement('div');
      link.className = 'developer-card-link';
      link.textContent = 'Watch walkthrough →';

      card.append(thumbWrap, top, meta, link);
      fragment.appendChild(card);
    }

    developerCards.replaceChildren(fragment);
  }

  // permanent mobile Developer Showcase indicator ABOVE the card rail.
  // Recalculate when the hidden Developer overlay becomes visible so the bar exists before the first swipe.
  if (developerCards) {
    const indicator = document.createElement('div');
    indicator.className = 'developer-scroll-indicator';
    indicator.setAttribute('aria-hidden', 'true');
    const thumb = document.createElement('div');
    thumb.className = 'developer-scroll-indicator-thumb';
    indicator.appendChild(thumb);
    developerCards.insertAdjacentElement('beforebegin', indicator);

    const syncDeveloperScrollIndicator = () => {
      const viewport = developerCards.clientWidth;
      const total = developerCards.scrollWidth;
      const maxScroll = Math.max(0, total - viewport);
      const track = indicator.clientWidth;
      const thumbWidth = total > 0 ? Math.max(34, track * Math.min(1, viewport / total)) : track;
      const maxThumbTravel = Math.max(0, track - thumbWidth);
      const progress = maxScroll > 0 ? developerCards.scrollLeft / maxScroll : 0;
      thumb.style.width = `${thumbWidth}px`;
      thumb.style.transform = `translateX(${maxThumbTravel * progress}px)`;
      indicator.hidden = total <= viewport + 1;
    };

    developerCards.addEventListener('scroll', syncDeveloperScrollIndicator, { passive: true });
    window.addEventListener('resize', syncDeveloperScrollIndicator, { passive: true });
    if (window.ResizeObserver) {
      new ResizeObserver(syncDeveloperScrollIndicator).observe(developerCards);
    }
    requestAnimationFrame(syncDeveloperScrollIndicator);
  }

  const TURNSTILE_SITE_KEY = '0x4AAAAAAE3AJPCXDRsIdRB-';
  const CONTACT_ENDPOINT = 'https://script.google.com/macros/s/AKfycbws5IDNItlGS2LJpUiHkszoAqgkYBgjcxLWe9e083QjusoS2TAPhwvNXDm4scjORjCWrQ/exec';
  let turnstileToken = '';
  let turnstileWidgetId = null;
  let lastFocus = null;
  let submissionSucceeded = false;
  let submitting = false;
  let developerMediaSuspended = false;

  const setStatus = (message, type = '') => {
    if (!status) return;
    status.textContent = message;
    status.className = `developer-form-status${type ? ` ${type}` : ''}`;
  };

  // Optional TEST diagnostics; no verification or submission behavior is changed.
  const traceTurnstile = (event, detail) => {
    try { window.mlTurnstileTrace?.('developer', event, detail); } catch (_) {}
  };
  const loadTurnstile = () => {
    traceTurnstile('api-request');
    if (typeof window.turnstile?.render === 'function') {
      traceTurnstile('api-already-ready');
      return Promise.resolve();
    }
    if (window.mlTurnstileLoadPromise) {
      traceTurnstile('api-existing-script');
      return window.mlTurnstileLoadPromise;
    }
    // Recover from an orphaned or failed script left by a previous attempt.
    document.querySelector('script[data-marklynx-turnstile]')?.remove();
    const script = document.createElement('script');
    script.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
    script.async = true;
    script.defer = true;
    script.dataset.marklynxTurnstile = '1';
    const pending = new Promise((resolve, reject) => {
      const finish = (failure) => {
        clearTimeout(timer);
        script.onload = script.onerror = null;
        if (failure) {
          script.remove();
          reject(new Error(failure));
        } else resolve();
      };
      const timer = setTimeout(() => {
        traceTurnstile('api-timeout');
        finish('Verification API load timed out');
      }, 20000);
      script.onload = () => {
        if (typeof window.turnstile?.render === 'function') {
          traceTurnstile('api-load');
          finish();
        } else {
          traceTurnstile('api-error');
          finish('Verification API unavailable');
        }
      };
      script.onerror = () => {
        traceTurnstile('api-error');
        finish('Verification API could not load');
      };
      try { document.head.appendChild(script); }
      catch (_) { traceTurnstile('api-error'); finish('Verification script could not be attached'); }
    });
    const shared = pending.finally(() => {
      if (window.mlTurnstileLoadPromise === shared) delete window.mlTurnstileLoadPromise;
    });
    window.mlTurnstileLoadPromise = shared;
    return shared;
  };

  let verificationGeneration = 0;
  let widgetGeneration = -1;
  let renderingGeneration = null;
  const verificationVisible = () => overlay.classList.contains('open') && !submissionSucceeded && !submitting;
  const removeTurnstile = () => {
    verificationGeneration++;
    renderingGeneration = null;
    turnstileToken = '';
    if (turnstileWidgetId === null) return true;
    try {
      window.turnstile.remove(turnstileWidgetId);
      turnstileWidgetId = null;
      widgetGeneration = -1;
      traceTurnstile('removed');
      return true;
    } catch (_) {
      traceTurnstile('remove-failed');
      // Do not create another widget if the existing widget could not be removed.
      return false;
    }
  };
  const renderTurnstile = async () => {
    traceTurnstile('render-request', turnstileWidgetId !== null);
    if (!turnstileMount || !verificationVisible() || renderingGeneration !== null) return;
    if (turnstileWidgetId !== null) {
      if (widgetGeneration === verificationGeneration) return;
      if (!removeTurnstile()) {
        setStatus('Human verification could not restart. Please refresh this page and try again.', 'error');
        return;
      }
    }
    const generation = verificationGeneration;
    renderingGeneration = generation;
    const isCurrent = () => generation === verificationGeneration && verificationVisible();
    try {
      await loadTurnstile();
      if (!isCurrent()) { traceTurnstile('render-cancelled'); return; }
      traceTurnstile('render-start');
      turnstileWidgetId = window.turnstile.render(turnstileMount, {
        sitekey: TURNSTILE_SITE_KEY,
        theme: 'dark',
        action: 'developer_contact',
        callback: token => {
          if (!isCurrent()) return;
          traceTurnstile('verified', !!token);
          turnstileToken = token;
          setStatus('');
        },
        'expired-callback': () => {
          if (!isCurrent()) return;
          traceTurnstile('expired');
          turnstileToken = '';
          setStatus('Human verification expired. Please complete it again.', 'error');
        },
        'timeout-callback': () => {
          if (!isCurrent()) return;
          traceTurnstile('widget-timeout');
          turnstileToken = '';
          setStatus('Human verification timed out. Please try again or reopen this form.', 'error');
        },
        'error-callback': code => {
          if (!isCurrent()) return;
          traceTurnstile('widget-error', code);
          turnstileToken = '';
          setStatus('Human verification could not load. Please try again or reopen this form.', 'error');
        }
      });
      widgetGeneration = generation;
      traceTurnstile('render-return', turnstileWidgetId !== null);
    } catch (error) {
      if (!isCurrent()) return;
      turnstileToken = '';
      traceTurnstile('render-or-load-failed');
      console.error('Turnstile failed to load:', error);
      setStatus('Human verification could not load. Close and reopen this form to retry.', 'error');
    } finally {
      if (renderingGeneration === generation) renderingGeneration = null;
    }
  };

  const resetForNewSubmission = () => {
    if (!submissionSucceeded || !form) return;
    form.reset();
    submissionSucceeded = false;
    turnstileToken = '';
    setStatus('');
    if (formStage) formStage.hidden = false;
    if (successPanel) successPanel.hidden = true;
    if (sendBtn) {
      sendBtn.disabled = false;
      sendBtn.textContent = 'Send Message';
    }
  };

  const open = () => {
    traceTurnstile('open', !!turnstileToken);
    lastFocus = document.activeElement;
    resetForNewSubmission();
    overlay.classList.add('open');
    overlay.setAttribute('aria-hidden', 'false');
    requestAnimationFrame(() => window.dispatchEvent(new Event('resize')));
    document.body.classList.add('developer-modal-open');
    closeBtn.focus();
    scheduleDesktopClose();
    renderTurnstile();
  };

  const close = () => {
    traceTurnstile('close', !!turnstileToken);
    removeTurnstile();
    overlay.classList.remove('open');
    overlay.setAttribute('aria-hidden', 'true');
    document.body.classList.remove('developer-modal-open');
    if (lastFocus && lastFocus.focus) lastFocus.focus();
  };

  openBtn.addEventListener('click', open);
  closeBtn.addEventListener('click', close);

  // iOS uses a smaller/panned visual viewport while the keyboard is open.
  // Keep the already-fixed mobile close button inside that visible viewport when a form field has focus.
  const syncCloseToVisualViewport = () => {
    if (!window.visualViewport || !window.matchMedia('(max-width: 900px)').matches) {
      closeBtn.style.removeProperty('top');
      return;
    }
    closeBtn.style.top = `${Math.round(window.visualViewport.offsetTop + 16)}px`;
  };

  // Use the existing mobile layout criteria; preserve the original mobile positioning.
  const mobileCloseLayout = window.matchMedia('(max-width: 900px), (orientation: landscape) and (max-height: 500px), (pointer: coarse)');
  let desktopPositionApplied = false;
  const syncDesktopClose = () => {
    if (!panel || !overlay.classList.contains('open')) return;
    const rect = panel.getBoundingClientRect();
    const vv = window.visualViewport;
    const viewportTop = vv ? vv.offsetTop : 0;
    const viewportLeft = vv ? vv.offsetLeft : 0;
    const viewportWidth = vv ? vv.width : window.innerWidth;
    const viewportHeight = vv ? vv.height : window.innerHeight;
    const buttonWidth = closeBtn.offsetWidth || 38;
    const buttonHeight = closeBtn.offsetHeight || 38;
    const inset = 16;
    const left = Math.max(viewportLeft, Math.min(rect.right - buttonWidth - inset,
      viewportLeft + viewportWidth - buttonWidth - inset));
    const top = Math.max(viewportTop, Math.min(Math.max(rect.top + inset, viewportTop + inset),
      rect.bottom - buttonHeight, viewportTop + viewportHeight - buttonHeight));
    closeBtn.style.left = `${Math.round(left)}px`;
    closeBtn.style.right = 'auto';
    closeBtn.style.top = `${Math.round(top)}px`;
    desktopPositionApplied = true;
  };
  const syncCloseForLayout = () => {
    if (!mobileCloseLayout.matches) {
      syncDesktopClose();
      return;
    }
    if (desktopPositionApplied) {
      // Remove desktop-only inline offsets when changing into a mobile layout.
      for (const property of ['left', 'right', 'top']) closeBtn.style.removeProperty(property);
      desktopPositionApplied = false;
    }
    syncCloseToVisualViewport();
  };
  const scheduleDesktopClose = () => {
    if (!mobileCloseLayout.matches) requestAnimationFrame(() => {
      if (!mobileCloseLayout.matches) syncDesktopClose();
    });
  };
  const desktopPanelObserver = panel && window.ResizeObserver ? new ResizeObserver(() => {
    if (!mobileCloseLayout.matches) syncDesktopClose();
  }) : null;
  const syncDesktopObserver = () => {
    if (desktopPanelObserver) {
      if (mobileCloseLayout.matches) desktopPanelObserver.disconnect();
      else desktopPanelObserver.observe(panel);
    }
  };
  syncDesktopObserver();
  mobileCloseLayout.addEventListener('change', () => {
    syncDesktopObserver();
    syncCloseForLayout();
  });


  if (window.visualViewport) {
    window.visualViewport.addEventListener('resize', syncCloseForLayout);
    window.visualViewport.addEventListener('scroll', syncCloseForLayout);
  }
  window.addEventListener('resize', () => {
    if (!mobileCloseLayout.matches || desktopPositionApplied) syncCloseForLayout();
  });
  overlay.addEventListener('focusin', syncCloseForLayout);
  overlay.addEventListener('focusout', () => requestAnimationFrame(syncCloseForLayout));

  // Keep developer-supported media inside the Mark Lynx player.
  // Hide (rather than close/reset) the Developer overlay while media is open,
  // then restore the existing form state with fresh verification when the media modal closes.
  const suspendForMedia = () => {
    traceTurnstile('media-suspend');
    removeTurnstile();
    developerMediaSuspended = true;
    overlay.classList.remove('open');
    overlay.setAttribute('aria-hidden', 'true');
  };

  const restoreAfterMedia = () => {
    if (!developerMediaSuspended) return;
    developerMediaSuspended = false;
    traceTurnstile('media-restore');
    overlay.classList.add('open');
    overlay.setAttribute('aria-hidden', 'false');
    document.body.classList.add('developer-modal-open');
    if (closeBtn) closeBtn.focus();
    scheduleDesktopClose();
    renderTurnstile();
  };

  // Mobile browsers can lose the media modal's JavaScript close callback while
  // the YouTube iframe is active. Watch the actual shared media modal instead:
  // whenever Developer media was suspended and that modal stops being open,
  // restore the existing Developer overlay. Desktop keeps the callback as the
  // immediate path; this observer is the device-independent safety net.
  const sharedMediaOverlay = document.getElementById('videoModalOverlay');
  if (sharedMediaOverlay) {
    // while Developer media is open on a phone in landscape,
    // backdrop taps must not close the shared player. The X remains the close control.
    sharedMediaOverlay.addEventListener('click', event => {
      const landscapePhone = window.matchMedia('(orientation: landscape) and (max-height: 500px)').matches;
      if (developerMediaSuspended && landscapePhone && event.target === sharedMediaOverlay) {
        event.stopImmediatePropagation();
      }
    }, true);

    new MutationObserver(() => {
      if (developerMediaSuspended && !sharedMediaOverlay.classList.contains('open')) {
        restoreAfterMedia();
      }
    }).observe(sharedMediaOverlay, { attributes: true, attributeFilter: ['class'] });
  }

  const findDeveloperGame = card => {
    const playlistId = card.dataset.playlistId || '';
    const videoId = card.dataset.videoId || '';
    return (window.RAW || []).find(game =>
      (playlistId && game.pl === playlistId) || (videoId && game.v === videoId)
    ) || null;
  };

  overlay.querySelectorAll('.developer-card[data-video-id], .developer-card[data-playlist-id]').forEach(card => {
    const game = findDeveloperGame(card);
    const titleNode = card.querySelector('.developer-card-top strong');
    if (game?.n && titleNode) titleNode.textContent = game.n;


    card.addEventListener('click', event => {
      const playlistId = card.dataset.playlistId || '';
      const videoId = card.dataset.videoId || '';
      const liveGame = findDeveloperGame(card);
      const title = liveGame?.n || card.dataset.videoTitle || card.dataset.playlistTitle || '';
      const opener = playlistId ? window.openPlaylistModal : window.openVideoModal;
      if (typeof opener !== 'function') return;
      event.preventDefault();
      // Open synchronously inside the original tap/click so mobile autoplay keeps
      // the visitor's user activation.
      suspendForMedia();
      opener(playlistId || videoId, title, restoreAfterMedia);
    });
  });
  // Developer closes deliberately via the persistent X (or Escape), not by clicking the backdrop.
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape' && overlay.classList.contains('open')) close();
  });

  if (form) {
    form.addEventListener('submit', async event => {
      event.preventDefault();
      if (submitting || submissionSucceeded || !overlay.classList.contains('open')) return;
      setStatus('');

      if (!form.reportValidity()) return;

      const emailInput = form.querySelector('input[name="email"]');
      const emailValue = emailInput ? emailInput.value.trim() : '';
      const emailLooksComplete = /^[^\s@]+@[^\s@.]+(?:\.[^\s@.]+)+$/.test(emailValue);
      if (!emailLooksComplete) {
        setStatus('Please enter a complete email address (for example, name@example.com).', 'error');
        if (emailInput) emailInput.focus();
        return;
      }

      traceTurnstile('submit-check', !!turnstileToken);
    if (!turnstileToken) {
        setStatus('Please complete the human verification first.', 'error');
        return;
      }

      const data = new FormData(form);
      const payload = {
        name: data.get('name') || '',
        studio: data.get('studio') || '',
        email: data.get('email') || '',
        game: data.get('game') || '',
        platforms: data.get('platforms') || '',
        message: data.get('message') || '',
        website: data.get('website') || '',
        turnstileToken
      };

      submitting = true;
      turnstileToken = '';
      sendBtn.disabled = true;
      sendBtn.textContent = 'Sending…';
      setStatus('Sending your message…', 'sending');

      try {
        // text/plain keeps this a simple cross-origin POST and avoids a CORS preflight.
        const response = await fetch(CONTACT_ENDPOINT, {
          method: 'POST',
          headers: { 'Content-Type': 'text/plain;charset=UTF-8' },
          body: JSON.stringify(payload),
          redirect: 'follow'
        });
        const result = await response.json();
        if (!result.ok) throw new Error(result.message || 'Message could not be sent.');

        submissionSucceeded = true;
        traceTurnstile('submit-success');
        removeTurnstile();
        setStatus('');
        if (formStage) formStage.hidden = true;
        if (successPanel) successPanel.hidden = false;
        scheduleDesktopClose();
        sendBtn.disabled = true;
        sendBtn.textContent = '✓ Message Sent';
      } catch (error) {
        traceTurnstile('submit-failed');
        console.error('Developer contact submission failed:', error);
        setStatus(error.message || 'Your message could not be sent. Please try again.', 'error');
        removeTurnstile();
      } finally {
        submitting = false;
        if (!submissionSucceeded) {
          renderTurnstile();
          sendBtn.disabled = false;
          sendBtn.textContent = 'Send Message';
        }
      }
    });
  }
})();
