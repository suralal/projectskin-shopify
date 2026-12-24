(() => {
  const q = (selector, context = document) => context.querySelector(selector);
  const qa = (selector, context = document) => [...context.querySelectorAll(selector)];

  const scrollRail = (rail, direction) => {
    if (!rail) return;
    rail.scrollBy({ left: rail.clientWidth * 0.72 * direction, behavior: 'smooth' });
  };

  const initProduct = (root) => {
    if (!root || root.dataset.pdpReady === 'true') return;
    root.dataset.pdpReady = 'true';

    qa('[data-pdp-swatches] input', root).forEach((input) => {
      input.addEventListener('change', () => {
        const label = q('[data-pdp-swatch-label]', root);
        const stickyVariant = q('.pdp-sticky-atc__variant', root);
        if (label) label.textContent = input.value;
        if (stickyVariant) stickyVariant.textContent = input.value;
      });
    });

    qa('[data-pdp-purchase]', root).forEach((purchase) => {
      const frequency = q('[data-pdp-frequency]', purchase);
      const select = q('select[name="selling_plan"]', frequency);
      qa('input[type="radio"]', purchase).forEach((radio) => {
        radio.addEventListener('change', () => {
          qa('.pdp-purchase__option', purchase).forEach((option) => {
            option.classList.toggle('is-active', q('input', option)?.checked === true);
          });
          const subscribing = radio.checked && radio.value === 'subscribe';
          if (frequency) frequency.hidden = !subscribing;
          if (select) select.disabled = !subscribing;
        });
      });
      if (select) select.disabled = true;
    });

    q('[data-pdp-buy-now]', root)?.addEventListener('click', async (event) => {
      event.preventDefault();
      const button = event.currentTarget;
      const form = button.closest('form');
      if (!form) return;

      button.disabled = true;
      const previous = button.textContent;
      button.textContent = 'Opening checkout…';

      try {
        // FlexyPe is the live payment rail.
        if (typeof window.handleFlexyBuyNow === 'function') {
          window.handleFlexyBuyNow(button);
          setTimeout(() => { button.textContent = previous; button.disabled = false; }, 2500);
          return;
        }
        if (typeof window.openFlexyCheckout === 'function') {
          const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
          const timeout = controller ? setTimeout(() => controller.abort(), 6000) : null;
          const fetchOpts = { method: 'POST', body: new FormData(form), headers: { Accept: 'application/json' } };
          if (controller) fetchOpts.signal = controller.signal;
          const response = await fetch('/cart/add.js', fetchOpts);
          if (timeout) clearTimeout(timeout);
          if (!response.ok) throw new Error('Unable to prepare checkout');
          window.openFlexyCheckout();
          setTimeout(() => { button.textContent = previous; button.disabled = false; }, 2500);
          return;
        }

        // Legacy Shopflo bridge (if still present).
        if (window.PurityShopflo?.buyNow) {
          const opened = await window.PurityShopflo.buyNow(event);
          if (opened) {
            setTimeout(() => { button.textContent = previous; button.disabled = false; }, 2500);
            return;
          }
        } else if (typeof window.handleFloBuyNowBtn === 'function') {
          window.handleFloBuyNowBtn(event);
          setTimeout(() => { button.textContent = previous; button.disabled = false; }, 2500);
          return;
        }

        button.textContent = 'Preparing checkout…';
        const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
        const timeout = controller ? setTimeout(() => controller.abort(), 6000) : null;
        const fetchOpts = { method: 'POST', body: new FormData(form), headers: { Accept: 'application/json' } };
        if (controller) fetchOpts.signal = controller.signal;
        const response = await fetch('/cart/add.js', fetchOpts);
        if (timeout) clearTimeout(timeout);
        if (!response.ok) throw new Error('Unable to prepare checkout');
        const shop = window.PurityTheme?.shopUrl || (window.Shopify?.shop ? `https://${window.Shopify.shop}` : '');
        window.location.assign(`${shop}/checkout`);
      } catch (error) {
        console.error(error);
        button.textContent = 'Please try again';
        setTimeout(() => { button.textContent = previous; button.disabled = false; }, 1400);
      }
    });

    qa('[data-pdp-action-dir]', root).forEach((button) => {
      button.addEventListener('click', () => scrollRail(q('[data-pdp-action-rail]', root), button.dataset.pdpActionDir === 'next' ? 1 : -1));
    });
    qa('[data-pdp-pair-dir]', root).forEach((button) => {
      button.addEventListener('click', () => scrollRail(q('[data-pdp-pair-rail]', root), button.dataset.pdpPairDir === 'next' ? 1 : -1));
    });

    qa('[data-pdp-may-like]', root).forEach((block) => {
      const rail = q('[data-may-like-rail]', block);
      const prev = q('[data-may-like-prev]', block);
      const next = q('[data-may-like-next]', block);
      if (!rail || (!prev && !next)) return;

      const updateArrows = () => {
        const max = Math.max(0, rail.scrollWidth - rail.clientWidth);
        const canScroll = max > 2;
        if (prev) {
          prev.disabled = !canScroll || rail.scrollLeft <= 2;
        }
        if (next) {
          next.disabled = !canScroll || rail.scrollLeft >= max - 2;
        }
      };

      const step = (direction) => {
        const card = rail.querySelector('.pdp-may-like__card');
        const gap = Number.parseFloat(getComputedStyle(rail).columnGap || getComputedStyle(rail).gap) || 10;
        const distance = (card?.getBoundingClientRect().width || rail.clientWidth * 0.86) + gap;
        rail.scrollBy({ left: direction * distance, behavior: 'smooth' });
      };

      prev?.addEventListener('click', () => step(-1));
      next?.addEventListener('click', () => step(1));
      rail.addEventListener('scroll', updateArrows, { passive: true });
      if (typeof ResizeObserver !== 'undefined') {
        new ResizeObserver(updateArrows).observe(rail);
      }
      updateArrows();
    });

    const videoDialog = q('[data-pdp-video-dialog]', root);
    const dialogVideo = q('[data-pdp-dialog-video]', videoDialog);
    qa('[data-pdp-video-open]', root).forEach((button) => {
      button.addEventListener('click', () => {
        const url = button.dataset.videoUrl;
        if (!videoDialog || !dialogVideo || !url) return;
        dialogVideo.src = url;
        videoDialog.showModal();
        dialogVideo.play().catch(() => {});
      });
    });
    q('[data-pdp-video-close]', root)?.addEventListener('click', () => {
      dialogVideo?.pause();
      if (dialogVideo) dialogVideo.removeAttribute('src');
      videoDialog?.close();
    });
    videoDialog?.addEventListener('click', (event) => {
      if (event.target !== videoDialog) return;
      dialogVideo?.pause();
      videoDialog.close();
    });

    const questionDialog = q('[data-pdp-question-dialog]', root);
    q('[data-pdp-question-open]', root)?.addEventListener('click', () => questionDialog?.showModal());
    q('[data-pdp-question-close]', root)?.addEventListener('click', () => questionDialog?.close());
    questionDialog?.addEventListener('click', (event) => {
      if (event.target === questionDialog) questionDialog.close();
    });

    const thumbnailGallery = q('[data-thumbnail-gallery]', root);
    if (thumbnailGallery) {
      const track = q('[data-thumbnail-track]', thumbnailGallery);
      const stage = q('[data-thumbnail-stage]', thumbnailGallery);
      const thumbs = qa('[data-thumbnail-index]', thumbnailGallery);
      const slides = qa('[data-thumbnail-slide]', thumbnailGallery);
      const counter = q('[data-thumbnail-counter]', thumbnailGallery);
      const dots = qa('[data-thumbnail-dot]', thumbnailGallery);
      let activeIndex = 0;
      let pointerStart = null;

      const selectMedia = (nextIndex, focusThumbnail = false) => {
        if (!slides.length) return;
        activeIndex = (nextIndex + slides.length) % slides.length;
        if (track) track.style.transform = `translate3d(-${activeIndex * 100}%, 0, 0)`;
        slides.forEach((slide, index) => {
          const active = index === activeIndex;
          slide.classList.toggle('is-active', active);
          slide.setAttribute('aria-hidden', active ? 'false' : 'true');
          const video = q('video', slide);
          if (video && !active) video.pause();
        });
        thumbs.forEach((thumb, index) => {
          const active = index === activeIndex;
          thumb.classList.toggle('is-active', active);
          thumb.setAttribute('aria-current', active ? 'true' : 'false');
          if (active) {
            const rail = thumb.parentElement;
            if (rail && rail.scrollWidth > rail.clientWidth) {
              rail.scrollTo({ left: thumb.offsetLeft - (rail.clientWidth - thumb.offsetWidth) / 2, behavior: 'smooth' });
            }
            if (rail && rail.scrollHeight > rail.clientHeight) {
              rail.scrollTo({ top: thumb.offsetTop - (rail.clientHeight - thumb.offsetHeight) / 2, behavior: 'smooth' });
            }
          }
        });
        dots.forEach((dot, index) => dot.classList.toggle('is-active', index === activeIndex));
        if (counter) counter.textContent = `${activeIndex + 1}/${slides.length}`;
        if (focusThumbnail) thumbs[activeIndex]?.focus();
      };

      thumbs.forEach((thumb, index) => thumb.addEventListener('click', () => selectMedia(index)));
      dots.forEach((dot, index) => dot.addEventListener('click', () => selectMedia(index)));
      qa('[data-thumbnail-dir]', thumbnailGallery).forEach((button) => {
        button.addEventListener('click', () => selectMedia(activeIndex + (button.dataset.thumbnailDir === 'next' ? 1 : -1)));
      });
      stage?.addEventListener('keydown', (event) => {
        if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
        event.preventDefault();
        selectMedia(activeIndex + (event.key === 'ArrowRight' ? 1 : -1), true);
      });
      stage?.addEventListener('pointerdown', (event) => {
        if (event.pointerType === 'mouse' && event.button !== 0) return;
        pointerStart = { x: event.clientX, y: event.clientY };
      });
      stage?.addEventListener('pointerup', (event) => {
        if (!pointerStart) return;
        const deltaX = event.clientX - pointerStart.x;
        const deltaY = event.clientY - pointerStart.y;
        pointerStart = null;
        if (Math.abs(deltaX) < 42 || Math.abs(deltaX) < Math.abs(deltaY)) return;
        selectMedia(activeIndex + (deltaX < 0 ? 1 : -1));
      });
      stage?.addEventListener('pointercancel', () => { pointerStart = null; });
      root.addEventListener('product:variant-change', (event) => {
        const mediaId = event.detail?.variant?.featured_media?.id || event.detail?.variant?.featured_image?.id;
        if (!mediaId) return;
        const mediaIndex = slides.findIndex((slide) => Number(slide.dataset.mediaId) === Number(mediaId));
        if (mediaIndex >= 0) selectMedia(mediaIndex);
      });
      selectMedia(0);
    }

    root.addEventListener('product:variant-change', (event) => {
      const variant = event.detail?.variant;
      if (!variant) return;
      const formattedPrice = money(variant.price);
      const stickyId = q('.pdp-sticky-atc input[name="id"]', root);
      const stickyPrice = q('.pdp-sticky-atc__product span', root);
      const stickyVariant = q('.pdp-sticky-atc__variant', root);
      const stickySubmit = q('.pdp-sticky-atc .pdp-atc', root);
      const mainSubmit = q('[data-product-submit]', root);
      if (stickyId) stickyId.value = variant.id;
      if (stickyPrice) stickyPrice.textContent = formattedPrice;
      if (stickyVariant) stickyVariant.textContent = variant.title;
      if (stickySubmit) {
        stickySubmit.disabled = !variant.available;
        stickySubmit.textContent = variant.available
          ? (stickySubmit.dataset.addLabel || mainSubmit?.dataset.addLabel || 'Add to cart')
          : 'Sold out';
      }
      if (mainSubmit) {
        mainSubmit.disabled = !variant.available;
        mainSubmit.textContent = variant.available
          ? (mainSubmit.dataset.addLabel || 'Add to cart')
          : 'Sold out';
      }
    });

    const gallery = q('.pdp-gallery', root);
    const media = qa('[data-product-media]', gallery);
    if (gallery && !thumbnailGallery && media.length > 1 && matchMedia('(max-width: 899px)').matches) {
      const dots = document.createElement('div');
      dots.className = 'pdp-gallery-dots';
      media.forEach((item, index) => {
        const dot = document.createElement('button');
        dot.type = 'button';
        dot.setAttribute('aria-label', `View product image ${index + 1}`);
        dot.classList.toggle('is-active', index === 0);
        dot.addEventListener('click', () => item.scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' }));
        dots.appendChild(dot);
      });
      gallery.after(dots);
      let queued = false;
      gallery.addEventListener('scroll', () => {
        if (queued) return;
        queued = true;
        requestAnimationFrame(() => {
          const center = gallery.scrollLeft + gallery.clientWidth / 2;
          let active = 0;
          let closest = Infinity;
          media.forEach((item, index) => {
            const distance = Math.abs(item.offsetLeft + item.offsetWidth / 2 - center);
            if (distance < closest) {
              closest = distance;
              active = index;
            }
          });
          qa('button', dots).forEach((dot, index) => dot.classList.toggle('is-active', index === active));
          queued = false;
        });
      }, { passive: true });
    }
  };

  const initShare = (context = document) => {
    qa('[data-pdp-share]', context).forEach((root) => {
      if (root.dataset.pdpReady === 'true') return;
      root.dataset.pdpReady = 'true';
      const toggle = q('[data-pdp-share-toggle]', root);
      const menu = q('[data-pdp-share-menu]', root);
      if (!toggle || !menu) return;

      const shareUrl = q('[data-copy-url]', root)?.getAttribute('data-copy-url') || window.location.href;
      const shareTitle = document.title || 'Project Skin';
      const canNativeShare = typeof navigator.share === 'function';

      const setOpen = (open) => {
        root.classList.toggle('is-open', open);
        toggle.setAttribute('aria-expanded', open ? 'true' : 'false');
        menu.hidden = !open;
        document.documentElement.classList.toggle('pdp-share-open', open);
      };

      const placeMenu = () => {
        if (menu.hidden) return;
        const rect = toggle.getBoundingClientRect();
        const menuWidth = Math.min(220, window.innerWidth - 24);
        let left = rect.left;
        if (left + menuWidth > window.innerWidth - 12) {
          left = Math.max(12, window.innerWidth - menuWidth - 12);
        }
        if (left < 12) left = 12;
        menu.style.setProperty('--pdp-share-left', `${Math.round(left)}px`);
        menu.style.setProperty('--pdp-share-top', `${Math.round(rect.bottom + 8)}px`);
        menu.style.setProperty('--pdp-share-width', `${menuWidth}px`);
      };

      toggle.addEventListener('click', async (event) => {
        event.preventDefault();
        event.stopPropagation();

        // Prefer the OS share sheet on phones — avoids clipped custom popovers.
        if (canNativeShare && matchMedia('(max-width: 900px)').matches) {
          try {
            await navigator.share({ title: shareTitle, url: shareUrl, text: shareTitle });
            setOpen(false);
            return;
          } catch (error) {
            if (error && error.name === 'AbortError') return;
          }
        }

        const willOpen = menu.hidden;
        setOpen(willOpen);
        if (willOpen) placeMenu();
      });

      document.addEventListener('click', (event) => {
        if (!root.contains(event.target)) setOpen(false);
      });

      document.addEventListener('keydown', (event) => {
        if (event.key === 'Escape') setOpen(false);
      });

      window.addEventListener('resize', () => {
        if (!menu.hidden) placeMenu();
      }, { passive: true });
    });

    qa('[data-copy-link]', context).forEach((button) => {
      if (button.dataset.pdpReady === 'true') return;
      button.dataset.pdpReady = 'true';
      button.addEventListener('click', async () => {
        const url = button.getAttribute('data-copy-url') || window.location.href;
        try {
          await navigator.clipboard.writeText(url);
        } catch (error) {
          const input = document.createElement('input');
          input.value = url;
          document.body.appendChild(input);
          input.select();
          document.execCommand('copy');
          input.remove();
        }
        const feedback = q('[data-copy-feedback]', button);
        if (feedback) {
          const doneLabel = button.getAttribute('data-copy-done');
          if (doneLabel) feedback.textContent = doneLabel;
          feedback.hidden = false;
          window.clearTimeout(button._copyTimer);
          button._copyTimer = window.setTimeout(() => {
            feedback.hidden = true;
          }, 1800);
        }
        const openAfter = button.getAttribute('data-open-after-copy');
        if (openAfter) window.open(openAfter, '_blank', 'noopener,noreferrer');
      });
    });
  };

  const initActivesMotion = (context = document) => {
    qa('[data-pdp-actives]', context).forEach((section) => {
      if (section.dataset.activesMotion === 'true') return;
      section.dataset.activesMotion = 'true';

      qa('.ps-ingredient', section).forEach((card, index) => {
        card.style.setProperty('--i', String(index));
      });

      const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      if (reduceMotion || window.Shopify?.designMode) {
        section.classList.add('is-inview');
        return;
      }

      if (typeof IntersectionObserver === 'undefined') {
        section.classList.add('is-inview');
        return;
      }

      const observer = new IntersectionObserver((entries) => {
        entries.forEach((entry) => {
          if (!entry.isIntersecting) return;
          section.classList.add('is-inview');
          observer.disconnect();
        });
      }, { threshold: 0.22, rootMargin: '0px 0px -8% 0px' });

      observer.observe(section);
    });
  };

  const initActives = (context = document) => {
    initActivesMotion(context);

    qa('[data-pdp-actives]', context).forEach((section) => {
      if (section.dataset.pdpReady === 'true') return;
      section.dataset.pdpReady = 'true';
      const dialog = q('[data-active-dialog]', section);
      if (!dialog) return;
      const title = q('[data-active-dialog-title]', dialog);
      const benefit = q('[data-active-dialog-benefit]', dialog);
      const body = q('[data-active-dialog-body]', dialog);
      const close = () => dialog.close();

      q('[data-active-close]', dialog)?.addEventListener('click', close);
      dialog.addEventListener('click', (event) => {
        if (event.target === dialog) close();
      });

      qa('[data-active-open]', section).forEach((tile) => {
        tile.addEventListener('click', () => {
          if (title) title.textContent = tile.getAttribute('data-active-title') || '';
          if (benefit) benefit.textContent = tile.getAttribute('data-active-benefit') || '';
          if (body) body.innerHTML = q('[data-active-content]', tile)?.innerHTML || '';
          dialog.showModal();
        });
      });
    });

    qa('a[href="#ProductIngredients"]', context).forEach((link) => {
      if (link.dataset.pdpReady === 'true') return;
      link.dataset.pdpReady = 'true';
      link.addEventListener('click', () => {
        const root = q('#ProductIngredients');
        if (!root) return;
        const details = [...root.querySelectorAll('details')].find((item) =>
          (item.querySelector('summary')?.textContent || '').toLowerCase().includes('full ingredients')
        );
        if (details) details.open = true;
      });
    });

    qa('[data-pdp-cert-open], a[href="#ProductCertificates"]', context).forEach((link) => {
      if (link.dataset.pdpCertReady === 'true') return;
      link.dataset.pdpCertReady = 'true';
      link.addEventListener('click', (event) => {
        const tab = q('#ProductCertificates');
        if (!tab) return;
        event.preventDefault();
        tab.open = true;
        tab.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
      });
    });
  };

  let isReviewModalOpening = false;

  const getReviewCustomer = () => {
    const cfg = window.PS_REVIEW_WRITER || {};
    return {
      email: cfg.email || null,
      name: cfg.name || null,
      loggedIn: !!cfg.loggedIn,
      loginUrl: cfg.loginUrl || '/account/login'
    };
  };

  const enhanceJudgemeModal = () => {
    const customer = getReviewCustomer();
    const modal = document.querySelector('.jdgm-write-review-modal');
    if (!modal) return false;

    const emailInput = modal.querySelector(
      'input[type="email"], input[name="email"], input[name="reviewer_email"], input[name="verification_email"], input[id*="email" i]'
    );
    const nameInput = modal.querySelector(
      'input[name="name"], input[name="reviewer_name"], input[autocomplete="name"], input[id*="name" i]:not([type="email"])'
    );

    if (customer.email && emailInput) {
      emailInput.value = customer.email;
      emailInput.dispatchEvent(new Event('input', { bubbles: true }));
      emailInput.dispatchEvent(new Event('change', { bubbles: true }));
      emailInput.setAttribute('readonly', 'readonly');
      emailInput.setAttribute('aria-readonly', 'true');
    }
    // Prefill every email field (verification + about-you).
    modal.querySelectorAll('input[type="email"]').forEach((input) => {
      if (!customer.email) return;
      input.value = customer.email;
      input.dispatchEvent(new Event('input', { bubbles: true }));
      input.dispatchEvent(new Event('change', { bubbles: true }));
      input.setAttribute('readonly', 'readonly');
    });
    if (customer.name && nameInput && !nameInput.value) {
      nameInput.value = customer.name;
      nameInput.dispatchEvent(new Event('input', { bubbles: true }));
      nameInput.dispatchEvent(new Event('change', { bubbles: true }));
    }

    if (!modal.querySelector('.ps-review-verify-hint')) {
      const hint = document.createElement('p');
      hint.className = 'ps-review-verify-hint';
      hint.setAttribute('role', 'note');
      hint.innerHTML = customer.loggedIn
        ? 'Signed in — email matched for <strong>Verified Buyer</strong> (no inbox step).'
        : 'Use your <strong>order email</strong> for Verified Buyer. Stay on this page.';

      const after =
        modal.querySelector('.jdgm-write-review-modal__product-title') ||
        modal.querySelector('.jdgm-write-review-modal__page--review-form-intro .jdgm-write-review-modal__title') ||
        modal.querySelector('.jdgm-write-review-modal__header') ||
        modal.querySelector('h2, h3, [role="heading"]');
      const content =
        modal.querySelector('.jdgm-write-review-modal__content') ||
        modal.querySelector('.jdgm-write-review-modal__form') ||
        modal.querySelector('form');

      if (after && after.parentNode) {
        after.parentNode.insertBefore(hint, after.nextSibling);
      } else if (content) {
        content.insertBefore(hint, content.firstChild);
      } else {
        return false;
      }
    }

    modal.classList.add('jdgm-write-review-modal--compact', 'ps-review-modal--fit', 'ps-review-modal--flat');

    const clearBox = (el) => {
      if (!el || !el.style) return;
      el.style.setProperty('min-height', '0', 'important');
      el.style.setProperty('height', 'auto', 'important');
      el.style.setProperty('max-height', 'none', 'important');
      el.style.setProperty('overflow', 'visible', 'important');
      el.style.setProperty('transform', 'none', 'important');
      el.style.setProperty('left', 'auto', 'important');
      el.style.setProperty('right', 'auto', 'important');
      el.style.setProperty('top', 'auto', 'important');
      el.style.setProperty('bottom', 'auto', 'important');
      el.style.setProperty('inset', 'auto', 'important');
    };

    const hideEl = (el) => {
      if (!el) return;
      el.style.setProperty('display', 'none', 'important');
      el.setAttribute('aria-hidden', 'true');
      el.setAttribute('hidden', '');
    };

    const showBlock = (el) => {
      if (!el) return;
      clearBox(el);
      el.style.setProperty('display', 'block', 'important');
      el.style.setProperty('opacity', '1', 'important');
      el.style.setProperty('visibility', 'visible', 'important');
      el.style.setProperty('position', 'relative', 'important');
      el.style.setProperty('pointer-events', 'auto', 'important');
      el.style.setProperty('width', '100%', 'important');
      el.style.setProperty('flex', '0 0 auto', 'important');
      el.removeAttribute('hidden');
      el.setAttribute('aria-hidden', 'false');
    };

    // Outer shell scrolls if needed; inner boxes never clip.
    modal.style.setProperty('overflow-x', 'hidden', 'important');
    modal.style.setProperty('overflow-y', 'auto', 'important');
    modal.style.setProperty('align-items', 'flex-start', 'important');

    const container = modal.querySelector('.jdgm-write-review-modal__container');
    if (container) {
      clearBox(container);
      container.style.setProperty('display', 'block', 'important');
      container.style.setProperty('width', 'min(100%, 420px)', 'important');
      container.style.setProperty('max-width', '420px', 'important');
      container.style.setProperty('overflow-x', 'hidden', 'important');
      container.style.setProperty('overflow-y', 'visible', 'important');
    }

    clearBox(modal.querySelector('.jdgm-write-review-modal__content'));
    clearBox(modal.querySelector('.jdgm-write-review-modal__form'));
    clearBox(modal.querySelector('.jdgm-write-review-modal__body'));

    // Kill Judge.me horizontal section/slider track — stack the useful steps.
    const sections = modal.querySelector('.jdgm-write-review-modal__sections');
    if (sections) {
      clearBox(sections);
      sections.style.setProperty('display', 'flex', 'important');
      sections.style.setProperty('flex-direction', 'column', 'important');
      sections.style.setProperty('width', '100%', 'important');
      sections.style.setProperty('transform', 'none', 'important');
    }

    const sliderContainer = modal.querySelector('.jdgm-write-review-modal__slider-container');
    if (sliderContainer) {
      clearBox(sliderContainer);
      sliderContainer.style.setProperty('display', 'flex', 'important');
      sliderContainer.style.setProperty('flex-direction', 'column', 'important');
      sliderContainer.style.setProperty('width', '100%', 'important');
      sliderContainer.style.setProperty('transform', 'none', 'important');
    }

    modal.querySelectorAll('.jdgm-write-review-modal__section').forEach((section) => {
      clearBox(section);
      section.style.setProperty('display', 'flex', 'important');
      section.style.setProperty('flex-direction', 'column', 'important');
      section.style.setProperty('width', '100%', 'important');
      section.style.setProperty('flex', '0 0 auto', 'important');
      section.classList.add('current-section');
    });

    // Hide email-hop + thank-you + optional media chrome. Keep rating + review + about.
    const hideSelectors = [
      '.jdgm-write-review-modal__page--confirm-email',
      '.jdgm-write-review-modal__page--check-email',
      '.jdgm-write-review-modal__page--thank-you',
      '.jdgm-write-review-modal__page--share-media',
      '.jdgm-write-review-modal__section--page--thank-you',
      '.jdgm-write-review-modal__section--thank-you'
    ];
    hideSelectors.forEach((sel) => {
      modal.querySelectorAll(sel).forEach(hideEl);
    });

    const keepSelectors = [
      '.jdgm-write-review-modal__page--review-form-intro',
      '.jdgm-write-review-modal__page--review-details',
      '.jdgm-write-review-modal__page--about-you',
      '.jdgm-write-review-modal__page--rating',
      '.jdgm-write-review-modal__page--reviewer-info'
    ];
    keepSelectors.forEach((sel) => {
      modal.querySelectorAll(sel).forEach((page) => {
        showBlock(page);
        page.classList.remove('jdgm--off', 'jdgm-write-review-modal__page--hidden');
        page.classList.add('jdgm--on', 'is-active', 'jdgm-write-review-modal__page--active', 'current-page');
      });
    });

    // Drop duplicate stars/product on the details step.
    modal
      .querySelectorAll(
        [
          '.jdgm-write-review-modal__page--review-details .jdgm-write-review-modal__product',
          '.jdgm-write-review-modal__page--review-details .jdgm-write-review-modal__product-image',
          '.jdgm-write-review-modal__page--review-details .jdgm-write-review-modal__product-title',
          '.jdgm-write-review-modal__page--review-details .jdgm-write-review-modal__stars',
          '.jdgm-write-review-modal__page--review-details .jdgm-write-review-modal__rating-labels',
          '.jdgm-write-review-modal__page--review-details .jdgm-write-review-modal__stars-labels'
        ].join(',')
      )
      .forEach(hideEl);

    // Kill vertical centering that leaves a tall empty rating stage.
    modal.querySelectorAll('.jdgm-write-review-modal__form, .jdgm-write-review-modal__page, .jdgm-write-review-modal__page-header').forEach((el) => {
      el.style.setProperty('justify-content', 'flex-start', 'important');
      el.style.setProperty('align-items', 'stretch', 'important');
      el.style.setProperty('min-height', '0', 'important');
      el.style.setProperty('height', 'auto', 'important');
    });

    // Show the slider section (holds details/about/media) but not thank-you.
    const sliderSection = modal.querySelector('.jdgm-write-review-modal__section--slider');
    if (sliderSection) {
      sliderSection.style.setProperty('display', 'flex', 'important');
      sliderSection.removeAttribute('hidden');
      sliderSection.setAttribute('aria-hidden', 'false');
      sliderSection.classList.add('current-section');
    }

    modal.querySelectorAll('.jdgm-write-review-modal__nav-btn-back').forEach(hideEl);

    const nextBtns = Array.from(modal.querySelectorAll('.jdgm-write-review-modal__nav-btn-next'));
    nextBtns.forEach((btn, idx) => {
      if (idx < nextBtns.length - 1) {
        hideEl(btn);
      } else {
        btn.style.setProperty('display', 'block', 'important');
        btn.style.setProperty('width', '100%', 'important');
        const label = (btn.textContent || '').trim().toLowerCase();
        if (label === 'next' || label === 'continue' || label === 'verify email') {
          btn.textContent = 'Submit review';
        }
      }
    });

    modal.dataset.psEnhanced = '1';
    return !!(emailInput || modal.querySelector('.ps-review-verify-hint'));
  };

  const watchJudgemeModalPrefill = () => {
    let tries = 0;
    const tick = () => {
      tries += 1;
      enhanceJudgemeModal();
      if (tries >= 40) return;
      window.setTimeout(tick, 150);
    };
    tick();
    if (typeof MutationObserver === 'undefined') return;
    let scheduled = false;
    const observer = new MutationObserver(() => {
      if (scheduled) return;
      scheduled = true;
      window.requestAnimationFrame(() => {
        scheduled = false;
        if (!document.querySelector('.jdgm-write-review-modal')) return;
        enhanceJudgemeModal();
      });
    });
    observer.observe(document.body, {
      childList: true,
      subtree: true,
      attributes: true,
      attributeFilter: ['style', 'class', 'hidden', 'aria-hidden']
    });
    window.setTimeout(() => observer.disconnect(), 20000);
  };

  const showReviewFallback = (productId) => {
    const dialog = document.getElementById('PsReviewFallback');
    if (!dialog || typeof dialog.showModal !== 'function') return false;
    dialog.dataset.productId = productId || '';
    const loginLink = dialog.querySelector('.ps-review-fallback__secondary, .ps-review-fallback__hint a[href*="login"]');
    if (loginLink && loginLink.getAttribute('href')) {
      try {
        const returnTo = window.location.pathname + window.location.search + '#judgeme';
        const base = loginLink.getAttribute('href').split('?')[0];
        loginLink.setAttribute('href', base + '?return_url=' + encodeURIComponent(returnTo));
      } catch (e) {}
    }
    if (!dialog.open) dialog.showModal();
    return true;
  };

  const triggerJudgemeWriteReview = (triggerEl) => {
    if (isReviewModalOpening) return;
    isReviewModalOpening = true;
    setTimeout(() => { isReviewModalOpening = false; }, 900);

    const root = document.getElementById('judgeme_product_reviews') || document.querySelector('.jdgm-review-widget');
    let productId = triggerEl ? triggerEl.getAttribute('data-product-id') : null;
    if (!productId && root) {
      productId = root.getAttribute('data-product-id') || root.getAttribute('data-id');
    }

    if (window.jdgmSettings) {
      window.jdgmSettings.enable_review_videos = false;
      window.jdgmSettings.modal_write_review_flow = true;
      window.jdgmSettings.review_form_button_color = '#111827';
      window.jdgmSettings.review_form_button_text_color = '#ffffff';
    }

    const tryOpenModal = () => {
      if (!(window.jdgm && window.jdgm._WriteReviewModal && window.jdgm.$ && typeof window.jdgm.$ === 'function' && productId)) {
        return false;
      }
      try {
        document.querySelectorAll('.jdgm-review-widget-modal.jdgm-write-review-modal').forEach((m) => m.remove());
        const modal = new window.jdgm._WriteReviewModal(window.jdgm.$);
        modal.setup('jdgm-review-widget-modal', productId).then((ok) => {
          if (ok) {
            modal.showModalPage();
            watchJudgemeModalPrefill();
          } else {
            showReviewFallback(productId);
          }
        }).catch(() => {
          showReviewFallback(productId);
        });
        return true;
      } catch (err) {
        console.warn('[Judge.me] Error invoking _WriteReviewModal:', err);
        return false;
      }
    };

    if (tryOpenModal()) return;

    const scrollTarget = document.getElementById('PdpReviews') || root;
    if (scrollTarget) {
      const topOffset = scrollTarget.getBoundingClientRect().top + window.pageYOffset - 80;
      window.scrollTo({ top: topOffset, behavior: 'smooth' });
    }

    const nativeBtn = document.querySelector('.jdgm-write-rev-link, [data-testid="write-review-button"], .jm-action-buttons__button');
    if (nativeBtn && nativeBtn !== triggerEl) {
      nativeBtn.click();
      watchJudgemeModalPrefill();
      return;
    }

    if (window.jdgm && typeof window.jdgm.openForm === 'function' && root && window.jdgm.$) {
      try {
        window.jdgm.openForm(window.jdgm.$(root));
        watchJudgemeModalPrefill();
        return;
      } catch (e) {}
    }

    let attempts = 0;
    const interval = setInterval(() => {
      attempts += 1;
      if (tryOpenModal()) {
        clearInterval(interval);
        return;
      }
      const btn = document.querySelector('.jdgm-write-rev-link, [data-testid="write-review-button"]');
      if (btn) {
        clearInterval(interval);
        btn.click();
        watchJudgemeModalPrefill();
        return;
      }
      if (attempts >= 12) {
        clearInterval(interval);
        // Stay on-site — never open Judge.me / email in a new tab
        showReviewFallback(productId);
      }
    }, 200);
  };

  window.triggerJudgemeWriteReview = triggerJudgemeWriteReview;

  document.addEventListener('click', (event) => {
    const retry = event.target.closest('[data-ps-review-retry]');
    if (retry) {
      event.preventDefault();
      const dialog = document.getElementById('PsReviewFallback');
      const productId = (dialog && dialog.dataset.productId) || null;
      if (dialog && dialog.open) dialog.close();
      const proxy = document.createElement('button');
      proxy.setAttribute('data-write-review-trigger', '');
      if (productId) proxy.setAttribute('data-product-id', productId);
      triggerJudgemeWriteReview(proxy);
      return;
    }

    const writeTrigger = event.target.closest('[data-write-review-trigger], .pdp-reviews-fallback__write, .pdp-reviews__write-trigger-btn, .pdp-rating__write-btn');
    if (writeTrigger) {
      event.preventDefault();
      event.stopPropagation();
      triggerJudgemeWriteReview(writeTrigger);
      return;
    }

    const badgeTrigger = event.target.closest('.jdgm-prev-badge, .jdgm-prev-badge__stars, .jdgm-prev-badge__text, a[href="#PdpReviews"], a[href="#judgeme_product_reviews"], a[href="#judgeme"]');
    if (badgeTrigger) {
      event.preventDefault();
      event.stopPropagation();
      const scrollTarget = document.getElementById('PdpReviews') || document.querySelector('.pdp-reviews-phd-root');
      if (scrollTarget) {
        const topOffset = scrollTarget.getBoundingClientRect().top + window.pageYOffset - 80;
        window.scrollTo({ top: topOffset, behavior: 'smooth' });
      }
      return;
    }
  }, true);

  const autoConsolidateReviews = () => {
    const root = document.getElementById('judgeme_product_reviews');
    if (!root) return;
    const hasReviews = root.querySelector('.jdgm-rev') || (root.dataset.numberOfReviews && parseInt(root.dataset.numberOfReviews, 10) > 0);
    if (hasReviews) {
      document.querySelectorAll('.pdp-reviews-fallback, .pdp-reviews-judgeme__verified').forEach((el) => {
        el.style.setProperty('display', 'none', 'important');
      });
      root.classList.remove('jdgm-widget--with-fallback');
    }
  };

  const initReviews = (context = document) => {
    autoConsolidateReviews();

    const root = document.getElementById('judgeme_product_reviews');
    if (root && typeof MutationObserver !== 'undefined') {
      const observer = new MutationObserver(() => {
        autoConsolidateReviews();
      });
      observer.observe(root, { childList: true, subtree: true });
    }

    if (window.location.hash === '#judgeme_product_reviews' || window.location.hash === '#judgeme') {
      window.setTimeout(() => {
        triggerJudgemeWriteReview(document.querySelector('[data-write-review-trigger]'));
      }, 600);
    }
  };

  const init = (context = document) => {
    qa('[data-pdp-root]', context).forEach(initProduct);
    initShare(context);
    initActives(context);
    initReviews(context);
  };

  init();
  document.addEventListener('shopify:section:load', (event) => init(event.target));
})();
