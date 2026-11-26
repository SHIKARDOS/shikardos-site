
    document.querySelectorAll('[data-wallet]').forEach(function (b) {
      b.addEventListener('click', function () { document.getElementById('wallet-' + b.dataset.wallet).showModal(); });
    });
    document.querySelectorAll('[data-close]').forEach(function (b) {
      b.addEventListener('click', function () { b.closest('dialog').close(); });
    });
    document.querySelectorAll('dialog').forEach(function (d) {
      d.addEventListener('click', function (e) { if (e.target === d) d.close(); });
    });
    document.querySelectorAll('[data-copy]').forEach(function (b) {
      b.addEventListener('click', function () {
        var label = b.textContent;
        var dialog = b.closest('dialog');
        var status = dialog.querySelector('[data-copy-status]');
        if (!status) { status = document.createElement('p'); status.dataset.copyStatus = ''; status.setAttribute('role', 'status'); status.className = 'copy-status'; dialog.append(status); }
        function done() {
          b.textContent = "Address copied";
          status.textContent = "Address copied";
          setTimeout(function () { b.textContent = label; }, 2000);
        }
        var code = dialog.querySelector('code');
        var selection = window.getSelection(), range = document.createRange();
        range.selectNodeContents(code); selection.removeAllRanges(); selection.addRange(range);
        var copied = false;
        try { copied = document.execCommand('copy'); } catch (_) {}
        if (copied) { done(); return; }
        status.textContent = "Address selected. Press Ctrl+C or choose “Copy”.";
        if (navigator.clipboard) navigator.clipboard.writeText(b.dataset.copy).then(done).catch(function () {});
      });
    });
  
