(() => {
  const openBtn = document.getElementById('suggestGameBtn');
  const overlay = document.getElementById('suggestGameOverlay');
  const closeBtn = document.getElementById('suggestGameClose');
  const form = document.getElementById('suggestGameForm');
  const panel = overlay ? overlay.querySelector('.suggest-panel') : null;
  const sendBtn = document.getElementById('suggestGameSendBtn');
  const status = document.getElementById('suggestGameFormStatus');
  const turnstileMount = document.getElementById('suggestGameTurnstile');
  const formStage = document.getElementById('suggestGameFormStage');
  const successPanel = document.getElementById('suggestGameSuccessPanel');
  if (!openBtn || !overlay || !closeBtn || !form) return;

  const TURNSTILE_SITE_KEY = '0x4AAAAAAE3AJPCXDRsIdRB-';
  const SUGGEST_ENDPOINT = 'https://script.google.com/macros/s/AKfycbwjyNNxMouQFKP_Ry1uKhPbTqv5d_gZteGqRGeOYFW6r_ikTCwfVssUlQXc-NdsLKnH/exec';
  let turnstileToken = '';
  let turnstileWidgetId = null;
  let lastFocus = null;
  let submitting = false;
  let submissionSucceeded = false;

  const setStatus = (message = '', type = '') => {
    status.textContent = message;
    status.className = `suggest-form-status${type ? ` ${type}` : ''}`;
  };

  // Optional TEST diagnostics; no verification or submission behavior is changed.
  const traceTurnstile = (event, detail) => {
    try { window.mlTurnstileTrace?.('suggest', event, detail); } catch (_) {}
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
        action: 'suggest_game',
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

  const reset = () => {
    if (!submissionSucceeded) return;
    form.reset();
    submissionSucceeded = false;
    submitting = false;
    turnstileToken = '';
    setStatus('');
    formStage.hidden = false;
    successPanel.hidden = true;
    sendBtn.disabled = false;
    sendBtn.textContent = 'Submit Suggestion';
  };

  const open = () => {
    traceTurnstile('open', !!turnstileToken);
    lastFocus = document.activeElement;
    reset();
    overlay.classList.add('open');
    overlay.setAttribute('aria-hidden','false');
    document.body.classList.add('suggest-modal-open');
    closeBtn.focus();
    requestAnimationFrame(syncCloseForLayout);
    renderTurnstile();
  };
  const close = () => {
    traceTurnstile('close', !!turnstileToken);
    removeTurnstile();
    overlay.classList.remove('open');
    overlay.setAttribute('aria-hidden','true');
    document.body.classList.remove('suggest-modal-open');
    if (lastFocus && lastFocus.focus) lastFocus.focus();
  };

  openBtn.addEventListener('click', open);
  closeBtn.addEventListener('click', close);

  // Keep Suggest X inside the panel corner while following the visible viewport.
  const syncCloseToVisualViewport = () => {
    if (!panel) return;
    const rect = panel.getBoundingClientRect();
    const vv = window.visualViewport;
    const viewportTop = vv ? vv.offsetTop : 0;
    const viewportLeft = vv ? vv.offsetLeft : 0;
    const viewportWidth = vv ? vv.width : window.innerWidth;
    const buttonWidth = closeBtn.offsetWidth || 38;
    const inset = 16;
    const left = Math.min(
      rect.right - buttonWidth - inset,
      viewportLeft + viewportWidth - buttonWidth - inset
    );
    closeBtn.style.left = `${Math.round(left)}px`;
    closeBtn.style.right = 'auto';
    closeBtn.style.top = `${Math.round(Math.max(rect.top + inset, viewportTop + inset))}px`;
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
  window.addEventListener('resize', syncCloseForLayout);
  overlay.addEventListener('focusin', syncCloseForLayout);
  overlay.addEventListener('focusout', () => requestAnimationFrame(syncCloseForLayout));

  // Block any legacy backdrop-click close path before it can fire.
  overlay.addEventListener('click', event => {
    if (event.target === overlay) {
      event.preventDefault();
      event.stopImmediatePropagation();
    }
  }, true);

  // Suggest closes deliberately via the persistent X (or Escape).
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && overlay.classList.contains('open')) close(); });

  form.addEventListener('submit', async event => {
    event.preventDefault();
    if (submitting || submissionSucceeded || !overlay.classList.contains('open')) return;
    setStatus('');

    if (!form.reportValidity()) return;

    const emailInput = form.querySelector('input[name="entry.677551953"]');
    const emailValue = emailInput ? emailInput.value.trim() : '';
    const emailLooksComplete = /^[^\s@]+@[^\s@.]+(?:\.[^\s@.]+)+$/.test(emailValue);
    if (!emailLooksComplete) {
      setStatus('Please enter a complete email address (for example, name@example.com).', 'error');
      if (emailInput) emailInput.focus();
      return;
    }

    const platforms = Array.from(form.querySelectorAll('input[name="entry.1676898685"]:checked'))
      .map(input => input.value);
    if (!platforms.length) {
      setStatus('Please select at least one platform.', 'error');
      return;
    }
    traceTurnstile('submit-check', !!turnstileToken);
    if (!turnstileToken) {
      setStatus('Please complete the human verification first.', 'error');
      return;
    }

    const payload = {
      game: form.querySelector('input[name="entry.89218863"]')?.value || '',
      platforms,
      reason: form.querySelector('textarea[name="entry.1799484764"]')?.value || '',
      name: form.querySelector('input[name="entry.1649821304"]')?.value || '',
      email: emailValue,
      youtubeUsername: form.querySelector('input[name="entry.1861092300"]')?.value || '',
      website: '',
      turnstileToken
    };

    submitting = true;
    turnstileToken = '';
    sendBtn.disabled = true;
    sendBtn.textContent = 'Submitting…';
    setStatus('Submitting your suggestion…', 'sending');

    try {
      // Same proven request/response pattern used by Developer Contact.
      const response = await fetch(SUGGEST_ENDPOINT, {
        method: 'POST',
        headers: { 'Content-Type': 'text/plain;charset=UTF-8' },
        body: JSON.stringify(payload),
        redirect: 'follow'
      });
      const result = await response.json();
      if (!result.ok) throw new Error(result.message || 'Your suggestion could not be received. Please try again.');

      submitting = false;
      submissionSucceeded = true;
        traceTurnstile('submit-success');
      removeTurnstile();
      setStatus('');
      formStage.hidden = true;
      successPanel.hidden = false;
      scheduleDesktopClose();
      sendBtn.disabled = true;
      sendBtn.textContent = '✓ Submitted';

      // Preserve landscape behavior: phone landscape success state returns to the visible top.
      if (panel && window.matchMedia('(orientation: landscape) and (max-height: 500px)').matches) {
        panel.scrollTop = 0;
      }
    } catch (error) {
      traceTurnstile('submit-failed');
        console.error('Suggest A Game submission failed:', error);
      submitting = false;
      setStatus(error.message || 'Your suggestion could not be received. Please try again.', 'error');
      removeTurnstile();
      sendBtn.disabled = false;
      sendBtn.textContent = 'Submit Suggestion';
      renderTurnstile();
    }
  });
})();
