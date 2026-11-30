const portalIdEl = document.getElementById('portalId');
const originLabelEl = document.getElementById('originLabel');
const codeInput = document.getElementById('transferCode');
const fillBtn = document.getElementById('fillBtn');
const statusBox = document.getElementById('statusBox');

let activeTabId = null;
let activeOrigin = null;
let detectedPortalId = null;

function showStatus(type, message) {
  statusBox.className = `status ${type}`;
  statusBox.textContent = message;
}

async function inspectActiveTab() {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  if (!tab || !tab.id || !tab.url) {
    portalIdEl.textContent = 'Unsupported tab';
    fillBtn.disabled = true;
    return;
  }

  activeTabId = tab.id;
  try {
    const parsed = new URL(tab.url);
    activeOrigin = parsed.origin;
    originLabelEl.textContent = parsed.host;
  } catch {
    portalIdEl.textContent = 'Invalid URL';
    fillBtn.disabled = true;
    return;
  }

  try {
    const response = await chrome.tabs.sendMessage(activeTabId, { type: 'FORMBANDHU_PING' });
    if (response && response.portalId) {
      detectedPortalId = response.portalId;
      portalIdEl.textContent = detectedPortalId;
      fillBtn.disabled = false;
    } else {
      portalIdEl.textContent = 'Not a supported portal';
      fillBtn.disabled = true;
      showStatus('err', 'Open the FormBandhu Test Portal (/test-portal.html) before transferring.');
    }
  } catch {
    portalIdEl.textContent = 'Not detected';
    fillBtn.disabled = true;
    showStatus('err', 'Navigate to the supported FormBandhu Test Portal and reload the page.');
  }
}

fillBtn.addEventListener('click', async () => {
  const transferCode = codeInput.value.trim().toUpperCase();
  if (!transferCode) {
    showStatus('err', 'Enter the single-use transfer code generated in FormBandhu.');
    return;
  }
  if (!activeOrigin || !detectedPortalId || !activeTabId) {
    showStatus('err', 'Active tab is not a recognised FormBandhu destination portal.');
    return;
  }

  fillBtn.disabled = true;
  showStatus('ok', 'Validating single-use transfer code with backend...');

  try {
    const res = await fetch(`${activeOrigin}/api/transfers/redeem`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        transferCode,
        destinationPortalId: detectedPortalId,
      }),
    });

    const data = await res.json();
    if (!res.ok) {
      showStatus('err', data.error || 'Transfer code rejected by backend.');
      fillBtn.disabled = false;
      return;
    }

    const fillResult = await chrome.tabs.sendMessage(activeTabId, {
      type: 'FORMBANDHU_FILL',
      mappings: data.mappings,
      payload: data.payload,
      transferId: data.transferId,
    });

    if (fillResult && fillResult.ok) {
      showStatus(
        'ok',
        `Populated ${fillResult.filledCount} of ${fillResult.totalCount} fields (${fillResult.missingCount} missing). Review all values and submit manually on the portal.`
      );
      codeInput.value = '';
    } else {
      showStatus('err', fillResult?.error || 'Could not populate fields on the destination page.');
    }
  } catch (err) {
    showStatus('err', `Network error contacting ${activeOrigin}: ${err.message}`);
  } finally {
    fillBtn.disabled = false;
  }
});

inspectActiveTab();
