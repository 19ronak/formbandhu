(function () {
  function detectPortalId() {
    const metaEl = document.getElementById('fb-portal-meta');
    if (metaEl && metaEl.dataset && metaEl.dataset.portalId) {
      return metaEl.dataset.portalId;
    }
    const params = new URLSearchParams(window.location.search);
    const mode = params.get('mode');
    if (mode === 'admission') return 'test-admission-portal';
    if (window.location.pathname.includes('test-portal')) return 'test-scholarship-portal';
    return null;
  }

  function setNativeValue(element, value) {
    const stringVal = value === undefined || value === null ? '' : String(value);

    if (element.tagName === 'SELECT') {
      const selectEl = element;
      const matchOption = Array.from(selectEl.options).find(
        (opt) => opt.value === stringVal || opt.textContent.trim() === stringVal
      );
      if (matchOption) {
        selectEl.value = matchOption.value;
      } else {
        selectEl.value = stringVal;
      }
      selectEl.dispatchEvent(new Event('input', { bubbles: true }));
      selectEl.dispatchEvent(new Event('change', { bubbles: true }));
      return true;
    }

    if (element.type === 'checkbox') {
      const checked = Boolean(value) && value !== 'false';
      const proto = HTMLInputElement.prototype;
      const descriptor = Object.getOwnPropertyDescriptor(proto, 'checked');
      if (descriptor && descriptor.set) {
        descriptor.set.call(element, checked);
      } else {
        element.checked = checked;
      }
      element.dispatchEvent(new Event('input', { bubbles: true }));
      element.dispatchEvent(new Event('change', { bubbles: true }));
      return true;
    }

    if (element.type === 'radio') {
      const name = element.name;
      const radios = document.querySelectorAll(`input[type="radio"][name="${CSS.escape(name)}"]`);
      let matched = false;
      radios.forEach((r) => {
        if (r.value === stringVal) {
          r.checked = true;
          r.dispatchEvent(new Event('input', { bubbles: true }));
          r.dispatchEvent(new Event('change', { bubbles: true }));
          matched = true;
        }
      });
      return matched;
    }

    const proto =
      element.tagName === 'TEXTAREA' ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype;
    const valueSetter = Object.getOwnPropertyDescriptor(proto, 'value')?.set;
    if (valueSetter) {
      valueSetter.call(element, stringVal);
    } else {
      element.value = stringVal;
    }
    element.dispatchEvent(new Event('input', { bubbles: true }));
    element.dispatchEvent(new Event('change', { bubbles: true }));
    return true;
  }

  chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
    if (message.type === 'FORMBANDHU_PING') {
      sendResponse({ portalId: detectPortalId() });
      return true;
    }

    if (message.type === 'FORMBANDHU_FILL') {
      const { mappings, payload, transferId } = message;
      let filledCount = 0;
      let missingCount = 0;
      const missingFields = [];

      for (const mapping of mappings || []) {
        const val = payload ? payload[mapping.sourceField] : undefined;
        if (val === undefined || val === null || val === '') {
          continue;
        }
        const el = document.querySelector(mapping.targetSelector);
        if (!el) {
          missingCount += 1;
          missingFields.push(mapping.targetLabel || mapping.targetSelector);
          continue;
        }
        const ok = setNativeValue(el, val);
        if (ok) {
          filledCount += 1;
          el.setAttribute('data-formbandhu-filled', 'true');
          el.style.outline = '2px solid #15803d';
          el.style.outlineOffset = '1px';
        } else {
          missingCount += 1;
          missingFields.push(mapping.targetLabel || mapping.targetSelector);
        }
      }

      const transferInput = document.querySelector('#tp_transfer_id');
      if (transferInput && transferId) {
        setNativeValue(transferInput, transferId);
      }

      window.dispatchEvent(
        new CustomEvent('formbandhu:populated', {
          detail: { filledCount, missingCount, missingFields, transferId },
        })
      );

      sendResponse({
        ok: true,
        filledCount,
        missingCount,
        totalCount: (mappings || []).length,
        missingFields,
      });
      return true;
    }

    return false;
  });
})();
